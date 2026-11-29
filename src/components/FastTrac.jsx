// Shared wordmark: one bold slanted word sharing a big amber T, with a tapered amber swoosh that starts under the T.
import { useId } from "react";
import { currentSeason, SWOOSH_COLORS } from "@/lib/holiday";

function Wordmark({ before, after, className = "", swoosh = true, busy = false }) {
  const season = currentSeason();
  const colors = SWOOSH_COLORS[season];
  const gradId = useId().replace(/:/g, "");
  return (
    <span className={`relative inline-block ${swoosh ? "pb-2" : ""} ${className}`} style={{ fontFamily: "'Archivo', Inter, sans-serif" }}>
      <span
        className="inline-flex items-baseline italic font-black tracking-[0.03em] leading-none"
        style={{ transform: "skewX(-12deg)", fontWeight: 900 }}
      >
        <span>{before}</span>
        <span className="relative" style={{ color: "#F5A623", fontSize: "1.4em", margin: "0 -0.02em" }}>
          T
          {season === "christmas" && (
            <svg viewBox="0 0 20 16" aria-hidden="true" className="absolute" style={{ width: "0.8em", height: "0.64em", top: "-0.3em", left: "0.12em", transform: "rotate(12deg)" }}>
              <path d="M2 14 Q4 2 14 2 Q13 8 18 14 Z" fill="#D93A3A" />
              <rect x="1" y="12" width="18" height="4" rx="2" fill="#fff" />
              <circle cx="15" cy="2.5" r="2.2" fill="#fff" />
            </svg>
          )}
        </span>
        <span>{after}</span>
      </span>
      {swoosh && (
        <svg
          viewBox="0 0 130 8"
          aria-hidden="true"
          className={`tt-swoosh absolute right-0 bottom-0 ${busy ? "tt-swoosh-busy" : ""}`}
          style={{ width: "5.6em", height: "0.35em" }}
          preserveAspectRatio="none"
        >
          {colors && (
            <defs>
              <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor={colors[0]} />
                <stop offset="1" stopColor={colors[1]} />
              </linearGradient>
            </defs>
          )}
          <polygon points="0,7.5 128,0.5 128,3.5 0,7.5" fill={colors ? `url(#${gradId})` : "#F5A623"} />
        </svg>
      )}
    </span>
  );
}

// "FASTRAC": quick order to support.
export default function FastTrac({ className = "", busy = false }) {
  return <Wordmark before="FAS" after="RAC" className={className} busy={busy} />;
}

// "AUTOTRAC": AI task generator.
export function AutoTrac({ className = "", busy = false }) {
  return <Wordmark before="AUTO" after="RAC" className={className} busy={busy} />;
}
