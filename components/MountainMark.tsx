export function MountainMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 52 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 35 19 8l9 15 6-10 15 22H3Z"
        fill="#F97316"
        stroke="#111827"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="m19 8 6 10-5-2-4 5m12 2 6-10 5 9-5-2-3 5"
        stroke="#F1EDE4"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path d="M3 35h46" stroke="#84CC16" strokeLinecap="round" strokeWidth="3" />
    </svg>
  );
}
