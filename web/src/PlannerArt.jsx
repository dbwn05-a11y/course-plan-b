export default function PlannerArt() {
  return (
    <svg className="planner-art" viewBox="0 0 430 270" fill="none" aria-hidden="true">
      <ellipse cx="212" cy="239" rx="168" ry="12" fill="#d4e4d7" />
      <path fill="#d6ebd9" d="M66 187Q25 96 126 61T321 68Q400 110 359 182T191 233Q89 235 66 187" />
      <g stroke="#204d3f" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round">
        <g fill="#ffd36c">
          <path d="M56 71q0 19-16 21 15 1 16 19 2-18 16-19-15-3-16-21Z" />
          <path d="M339 33q1 14-12 16 12 2 12 16 2-14 13-16-11-3-13-16Z" />
        </g>
        <path d="M171 28l-8-14m22 12 3-15m-30 28-15-6M362 107l17-6m-12 18 12 3" />
        <g transform="rotate(-6 206 141)">
          <rect x="97" y="56" width="221" height="173" rx="17" fill="#22664f" />
          <rect x="90" y="48" width="221" height="173" rx="17" fill="#fffdf3" />
          <path d="M90 88V65q0-17 17-17h187q17 0 17 17v23Z" fill="#428c6b" />
          {[119, 160, 201, 242, 283].map(x => (
            <g key={x}>
              <circle cx={x} cy="65" r="6" fill="#204d3f" />
              <rect x={x - 4} y="37" width="8" height="28" rx="4" fill="#fffbea" />
            </g>
          ))}
          <path d="M108 104h185v99H108zM145 104v99m37-99v99m37-99v99m37-99v99M108 137h185m-185 33h185" stroke="#c0d7c9" strokeWidth="1.7" />
          <g stroke="none">
            <rect x="113" y="109" width="27" height="55" rx="5" fill="#ffcc63" />
            <rect x="150" y="143" width="27" height="22" rx="5" fill="#f29770" />
            <rect x="187" y="109" width="27" height="22" rx="5" fill="#8dcbb0" />
            <rect x="187" y="175" width="27" height="22" rx="5" fill="#ffcc63" />
            <rect x="261" y="109" width="27" height="55" rx="5" fill="#8dcbb0" />
          </g>
          <path d="m115 183 7 7 14-12" strokeWidth="4" />
        </g>
        <g transform="rotate(10 88 194)">
          <path d="M86 197Q47 167 54 142q33 5 32 55" fill="#499471" />
          <path d="M88 196q-10-52 26-70 10 30-26 70Z" fill="#84c494" />
          <path d="M88 198q14-33 41-29-6 25-41 29Z" fill="#408567" />
          <path d="M56 191h59l-9 47H67Z" fill="#f6ae7a" />
          <rect x="52" y="187" width="67" height="13" rx="4" fill="#ffcc91" />
          <path d="M79 213q6 8 13 0" />
        </g>
        <g transform="rotate(29 321 166)">
          <rect x="311" y="83" width="21" height="135" rx="6" fill="#ffcf58" />
          <path d="M311 104V87q0-5 6-5h9q6 0 6 5v17Z" fill="#f39a73" />
          <path d="M311 105h21v10h-21Z" fill="#fffdf3" />
          <path d="M311 215h21l-11 27Z" fill="#ffe1ac" />
          <path d="m317 232 4 10 4-10Z" fill="#204d3f" />
          <path d="M318 123v82" stroke="#fff1b3" />
        </g>
        <circle cx="342" cy="204" r="32" fill="#23684e" />
        <path d="m327 205 10 10 20-23" stroke="#fbfbe9" strokeWidth="6" />
      </g>
    </svg>
  )
}
