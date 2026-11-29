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

// "FAST Trac" wordmark: one bold, slanted style throughout. FAST is all caps; Trac keeps the amber T from the BuilderTrac logo.
export default function FastTrac({ className = "" }) {
  return (
    <span
      className={`inline-block italic font-black tracking-wider font-display ${className}`}
      style={{ transform: "skewX(-10deg)" }}
    >
      FAST <span style={{ color: "#F5A623" }}>T</span>rac
    </span>
  );
}
