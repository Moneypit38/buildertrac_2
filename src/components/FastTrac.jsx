// Shared wordmark: one bold slanted word sharing a big amber T, with a tapered amber swoosh that starts under the T.
function Wordmark({ before, after, className = "", swoosh = true }) {
  return (
    <span className={`relative inline-block ${swoosh ? "pb-2" : ""} ${className}`} style={{ fontFamily: "'Archivo', Inter, sans-serif" }}>
      <span
        className="inline-flex items-baseline italic font-black tracking-[0.03em] leading-none"
        style={{ transform: "skewX(-12deg)", fontWeight: 900 }}
      >
        <span>{before}</span>
        <span style={{ color: "#F5A623", fontSize: "1.4em", margin: "0 -0.02em" }}>T</span>
        <span>{after}</span>
      </span>
      {swoosh && (
        <svg
          viewBox="0 0 130 8"
          aria-hidden="true"
          className="absolute right-0 bottom-0"
          style={{ width: "5.6em", height: "0.35em" }}
          preserveAspectRatio="none"
        >
          <polygon points="0,7.5 128,0.5 128,3.5 0,7.5" fill="#F5A623" />
        </svg>
      )}
    </span>
  );
}

// "FASTRAC": quick order to support.
export default function FastTrac({ className = "" }) {
  return <Wordmark before="FAS" after="RAC" className={className} />;
}

// "AUTOTRAC": AI task generator.
export function AutoTrac({ className = "" }) {
  return <Wordmark before="AUTO" after="RAC" className={className} />;
}
