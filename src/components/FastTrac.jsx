// Shared wordmark: one bold slanted word sharing a big amber T, with a tapered amber swoosh that starts under the T.
import { useId } from "react";
import { useSeason, SWOOSH_COLORS } from "@/lib/holiday";
import SantaHat from "@/components/SantaHat";

function Wordmark({ before, after, className = "", swoosh = true, busy = false }) {
  const season = useSeason();
  const colors = SWOOSH_COLORS[season];
  const gradId = useId().replace(/:/g, "");
  return (
    <span className={`relative inline-block ${swoosh ? "pb-2" : ""} ${season === "christmas" ? "pt-[0.2em]" : ""} ${className}`} style={{ fontFamily: "'Archivo', Inter, sans-serif" }}>
      <span
        className="inline-flex items-baseline italic font-black tracking-[0.03em] leading-none"
        style={{ transform: "skewX(-12deg)", fontWeight: 900 }}
      >
        <span>{before}</span>
        <span className="relative" style={{ color: "#F5A623", fontSize: "1.4em", margin: "0 -0.02em" }}>
          T
          {season === "christmas" && <SantaHat />}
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

// "TASKTRAC": AI task generator. (Was "AUTOTRAC": change `before` back to "AUTO" to undo.)
export function AutoTrac({ className = "", busy = false }) {
  return <Wordmark before="TASK" after="RAC" className={className} busy={busy} />;
}
