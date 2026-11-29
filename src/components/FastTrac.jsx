// Three horizontal speed lines, like motion trails behind the wordmark.
export function SpeedLines({ className = "" }) {
  return (
    <svg viewBox="0 0 22 14" width="22" height="14" aria-hidden="true" className={className} fill="none" stroke="#F5A623" strokeWidth="2.4" strokeLinecap="round">
      <line x1="7" y1="2" x2="21" y2="2" />
      <line x1="2" y1="7" x2="21" y2="7" />
      <line x1="10" y1="12" x2="21" y2="12" />
    </svg>
  );
}

// "FAST Trac" wordmark: FAST is bold, all caps and slanted for speed; Trac matches the BuilderTrac logo (amber T).
export default function FastTrac({ className = "" }) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 font-display font-extrabold ${className}`}>
      <span className="inline-block italic font-black tracking-wider" style={{ transform: "skewX(-10deg)" }}>FAST</span>
      <span><span style={{ color: "#F5A623" }}>T</span>rac</span>
    </span>
  );
}
