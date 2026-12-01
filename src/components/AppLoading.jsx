// Branded full-screen loading state shown while the app signs in and loads.
export default function AppLoading({ label = "Loading your jobs…" }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-background"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-2">
        <span className="font-display text-4xl font-extrabold tracking-tight text-foreground">
          Builder<span style={{ color: "#F5A623" }}>T</span>rac
        </span>
        <span
          className="tt-swoosh tt-swoosh-busy block h-[5px] w-40 rounded-full"
          style={{ background: "linear-gradient(90deg, rgba(245,166,35,0.15) 0%, #F5A623 55%, #FFC55C 100%)" }}
          aria-hidden="true"
        />
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </p>
    </div>
  );
}