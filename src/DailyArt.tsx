export function DailyArt() {
  return (
    <svg viewBox="0 0 340 160" className="dailyArt" aria-hidden>
      <defs>
        <clipPath id="ridge">
          <path d="M0 142Q94 89 159 96T340 9V160H0Z" />
        </clipPath>
      </defs>
      <circle cx="212" cy="61" r="48" fill="#ffce77" />
      {Array.from({ length: 11 }, (_, i) => (
        <path
          d={
            'M0 ' + (142 + i * 5) + 'Q103 ' + (100 + i * 3) + ' 148 ' + (115 + i * 5) + 'T341 ' + (40 + i * 6)
          }
          fill="none"
          stroke="#7fa7e0"
          strokeWidth="1.1"
          key={i}
        />
      ))}
      <path d="M-1 147Q97 109 177 133T340 120V160H0Z" fill="#7d9ddd" />
      {Array.from({ length: 9 }, (_, i) => (
        <path
          d={'M199 144 Q267 ' + (121 - i * 5) + ' 349 ' + (103 - i * 11) + 'V165H199Z'}
          opacity=".38"
          fill="#4977c3"
          key={i}
        />
      ))}
      <path
        d="M96 47q7-2 12 4q2-9 12-10M120 60q9-1 11 4q3-7 10-8M63 63q7-2 9 3q4-7 8-7"
        fill="none"
        stroke="#4965a9"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}
