import { useId } from "react";

export function GoThrillLogo({
  className = "",
  title = "GoThrill"
}: {
  className?: string;
  title?: string;
}) {
  const id = useId().replace(/:/g, "");
  const skyId = `${id}-sky`;
  const riverId = `${id}-river`;
  const clipId = `${id}-clip`;

  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={skyId} x1="8" y1="4" x2="53" y2="59" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFC66D" />
          <stop offset=".52" stopColor="#F47B49" />
          <stop offset="1" stopColor="#C8473B" />
        </linearGradient>
        <linearGradient id={riverId} x1="19" y1="57" x2="48" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8CF0DC" />
          <stop offset="1" stopColor="#F4F7D8" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect x="3" y="3" width="58" height="58" rx="17" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="3" y="3" width="58" height="58" fill={`url(#${skyId})`} />
        <circle cx="45" cy="21" r="9" fill="#FFE9A7" />
        <path d="M3 38 18 19l7 9 10-14 26 29v18H3V38Z" fill="#713F4B" />
        <path d="m18 19 7 9-5-2-4 5m15-17 8 13-7-3-5 5" fill="#FFF2D6" />
        <path d="m3 42 17-13 9 8 12-13 20 18v19H3V42Z" fill="#1D4656" />
        <path d="m41 24 6 8-7-2-4 5" fill="#D9F3E9" />
        <path d="M20 63c1-8 9-9 10-15 1-5-5-7-3-12 1-3 5-5 9-8" fill="none" stroke="#0C2635" strokeLinecap="round" strokeWidth="6" />
        <path d="M20 63c1-8 9-9 10-15 1-5-5-7-3-12 1-3 5-5 9-8" fill="none" stroke={`url(#${riverId})`} strokeLinecap="round" strokeWidth="2.6" />
        <path d="m32 38 5 1-2 4" fill="none" stroke="#FFF7D6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
      </g>
      <rect x="3.75" y="3.75" width="56.5" height="56.5" rx="16.25" fill="none" stroke="#FFF7E8" strokeOpacity=".78" strokeWidth="1.5" />
    </svg>
  );
}
