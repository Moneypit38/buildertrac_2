// Seasonal look for the FASTRAC and AUTOTRAC wordmarks. Picked by today's date, no setting to manage.
// Returns null outside a season, so the normal amber look shows the rest of the year.
const SEASONS = [
  // [start month, start day, end month, end day, season]
  [10, 15, 11, 1, "halloween"],
  [11, 28, 12, 26, "christmas"],
  [6, 28, 7, 5, "july4"],
];

export function currentSeason(date = new Date()) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const n = m * 100 + d;
  for (const [sm, sd, em, ed, name] of SEASONS) {
    if (n >= sm * 100 + sd && n <= em * 100 + ed) return name;
  }
  return null;
}

// Swoosh colors by season. Each is [start, end]; the default is solid amber.
export const SWOOSH_COLORS = {
  halloween: ["#F5A623", "#7B3FA0"],
  christmas: ["#D93A3A", "#2E8B57"],
  july4: ["#D93A3A", "#2F5DA8"],
};
