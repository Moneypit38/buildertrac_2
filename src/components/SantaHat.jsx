// Small Santa hat that sits on the amber T of the wordmarks. Put it inside a `relative` element.
export default function SantaHat() {
  return (
    <svg
      viewBox="0 0 20 16"
      aria-hidden="true"
      className="absolute pointer-events-none"
      style={{ width: "0.72em", height: "0.58em", top: "-0.2em", left: "0.14em", transform: "rotate(12deg)" }}
    >
      <path d="M2 14 Q4 2 14 2 Q13 8 18 14 Z" fill="#D93A3A" />
      <rect x="1" y="12" width="18" height="4" rx="2" fill="#fff" />
      <circle cx="15" cy="2.5" r="2.2" fill="#fff" />
    </svg>
  );
}
