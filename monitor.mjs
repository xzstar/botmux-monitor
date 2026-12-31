import { DatabaseSync } from 'node:sqlite'

// Each machine has independent snapshots. Only rows missing from a successful
// snapshot are retired. Loss of connectivity never closes a session.
export class Store {
  constructor(file) {
    this.db = new DatabaseSync(file)
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS machines (id TEXT PRIMARY KEY, success INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY, machine TEXT NOT NULL, present INTEGER NOT NULL, data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS changes (
        seq INTEGER PRIMARY KEY, id TEXT NOT NULL, seen INTEGER NOT NULL, data TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS changes_session ON changes(id,seq DESC);
      CREATE INDEX IF NOT EXISTS changes_seen ON changes(seen);
    `)
    this.saveRow = this.db.prepare('INSERT OR REPLACE INTO sessions VALUES(?,?,1,?)')
    this.retire = this.db.prepare('UPDATE sessions SET present=0 WHERE id=?')
    this.addChange = this.db.prepare('INSERT INTO changes(id,seen,data) VALUES(?,?,?)')
    this.succeed = this.db.prepare('INSERT OR REPLACE INTO machines VALUES(?,?)')
  }

  load(machine) {
    const rows = new Map(
      this.db
        .prepare('SELECT * FROM sessions WHERE machine=? AND present=1')
        .all(machine)
        .map((r) => [r.id, JSON.parse(r.data)]),
    )
    const success = this.db.prepare('SELECT success FROM machines WHERE id=?').get(machine)?.success || 0
    return { rows, success }
  }

  save(machine, previous, rows, now) {
    const upsert = [],
      remove = []
    this.db.exec('BEGIN IMMEDIATE')
    try {
      for (const [id, s] of rows) {
        const prior = previous.get(id)
        const data = JSON.stringify(s)
        if (JSON.stringify(prior) === data) continue
        this.saveRow.run(id, machine, data)
        const fields = ['kind', 'at', 'summary', 'reason', 'detail', 'remaining', 'background', 'queue']
        if (!prior || fields.some((k) => prior[k] !== s[k])) {
          const change = Object.fromEntries(fields.map((k) => [k, s[k]]))
          this.addChange.run(
            id,
            now,
            JSON.stringify({ ...change, activity: s.activity, lastTurnStart: s.lastTurnStart }),
          )
        }
        upsert.push(s)
      }
      for (const id of previous.keys()) {
        if (rows.has(id)) continue
        this.retire.run(id)
        remove.push(id)
      }
      this.succeed.run(machine, now)
      this.db.exec('COMMIT')
      return { upsert, remove }
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  history(id, before = Number.MAX_SAFE_INTEGER) {
    // Older snapshots also recorded worker heartbeats. Collapse adjacent
    // identical states before paging while retaining the original observation.
    const rows = this.db
      .prepare(
        `WITH events AS (
        SELECT seq,seen,data,json_remove(data,'$.activity','$.lastTurnStart') AS state,
          lag(json_remove(data,'$.activity','$.lastTurnStart')) OVER (ORDER BY seq) AS previous
        FROM changes WHERE id=? AND seq<?
      )
      SELECT seq,seen,data FROM events WHERE state IS NOT previous ORDER BY seq DESC LIMIT 31`,
      )
      .all(id, before)
    return {
      items: rows.slice(0, 30).map((r) => ({ seq: r.seq, seen: r.seen, ...JSON.parse(r.data) })),
      next: rows.length > 30 ? rows[29].seq : null,
    }
  }

  activity(machineIds, from, to) {
    // Count a turn once, even when the summary arrives after the outcome.
    // Initial snapshots must use upstream timestamps, never the time we opened the monitor.
    const args = machineIds.map(() => '?').join(',')
    const rows = this.db
      .prepare(
        `
      WITH changes_in_range AS (
        SELECT c.seq, c.id, c.data, c.seen, json_extract(c.data,'$.kind') AS kind,
          coalesce(nullif(json_extract(c.data,'$.at'),0),json_extract(c.data,'$.activity')) AS stamp
        FROM changes c JOIN sessions s ON c.id=s.id
        WHERE c.seen>=? AND s.machine IN (${args})
          AND NOT EXISTS (SELECT 1 FROM changes p WHERE p.seq=(
            SELECT max(prev.seq) FROM changes prev WHERE prev.id=c.id AND prev.seq<c.seq
          ) AND json_remove(p.data,'$.activity','$.lastTurnStart')=json_remove(c.data,'$.activity','$.lastTurnStart'))
      )
      SELECT * FROM (
        SELECT *, row_number() OVER (PARTITION BY id,kind,stamp ORDER BY seq DESC) AS revision
        FROM changes_in_range WHERE stamp>=? AND stamp<?
      ) WHERE revision=1 ORDER BY stamp DESC, seq DESC LIMIT 2001
    `,
      )
      .all(from, ...machineIds, from, to)
    const sessions = new Map()
    const session = this.db.prepare('SELECT present,data FROM sessions WHERE id=?')
    const items = rows.slice(0, 2000).map(({ id, seq, stamp, data }) => {
      if (!sessions.has(id)) {
        const row = session.get(id)
        sessions.set(id, { ...JSON.parse(row.data), missing: !row.present })
      }
      const current = sessions.get(id)
      const change = JSON.parse(data)
      const sameTurn = change.at && change.at === current.at && change.kind === current.kind
      const start =
        change.kind === 'delivered' && (change.lastTurnStart || (sameTurn && current.lastTurnStart))
      return { id, seq, stamp, ...change, lastTurnStart: start > 0 && start < stamp ? start : 0 }
    })
    return { items, sessions: [...sessions.values()], truncated: rows.length > items.length }
  }

  archived(machineIds) {
    const args = machineIds.map(() => '?').join(',')
    return this.db
      .prepare(
        `SELECT * FROM sessions WHERE machine IN (${args})
      AND (present=0 OR json_extract(data,'$.kind')='closed')`,
      )
      .all(...machineIds)
      .map((r) => ({ ...JSON.parse(r.data), missing: !r.present }))
  }
  close() {
    this.db.close()
  }
}
