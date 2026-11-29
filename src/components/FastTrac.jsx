// "FAST Trac" wordmark: FAST is bold, all caps and slanted for speed; Trac matches the BuilderTrac logo (amber T).
export default function FastTrac({ className = "" }) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 font-display font-extrabold ${className}`}>
      <span className="inline-block italic font-black tracking-wider" style={{ transform: "skewX(-10deg)" }}>FAST</span>
      <span><span style={{ color: "#F5A623" }}>T</span>rac</span>
    </span>
  );
}
