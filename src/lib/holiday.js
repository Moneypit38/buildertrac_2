import { useColorTheme } from "@/lib/ThemeContext";

// Which holiday look is on right now, or null. This follows the app's existing holiday themes
// (automatic by date, or picked by hand, and off when the person turns holiday looks off),
// so the FASTRAC and AUTOTRAC wordmarks always match the rest of the app.
export function useSeason() {
  const { theme } = useColorTheme();
  return theme?.holiday ? theme.id : null;
}

// Swoosh colors by holiday, [start, end]. Outside a holiday the swoosh stays solid amber.
export const SWOOSH_COLORS = {
  christmas: ["#D93A3A", "#2E8B57"],
  halloween: ["#F5A623", "#7B3FA0"],
  fourth: ["#D93A3A", "#2F5DA8"],
  thanksgiving: ["#F5A623", "#92400E"],
  newyear: ["#D4AF37", "#6366F1"],
  easter: ["#F9A8D4", "#6EE7B7"],
  sweater: ["#C8102E", "#0F5132"],
  peppermint: ["#E11D48", "#FB7185"],
  grinch: ["#84CC16", "#EC4899"],
};