// Holiday decoration for the app: a faint tiled background (illustrations, or
// bold stripes for the sweater-style looks), a thin strip under the header, and
// (see components/HolidayOrnament.jsx) a small illustration next to the logo.
// The drawings live in holidayArt.js and are inline SVG, so there are no image
// files to download.
//
// Decoration is applied through three CSS variables on <html>:
//   --decor-bg       url(...) tiled behind the whole app
//   --decor-strip    gradient shown as a thin strip along the bottom of the header
//   --decor-strip-h  height of that strip
import { buildTile, TILE_PAIRS } from "./holidayArt";

// Month/day windows (MMDD) in which each holiday look switches on by itself.
const WINDOWS = [
  { id: "halloween", from: 1015, to: 1101 },
  { id: "thanksgiving", from: 1114, to: 1130 },
  { id: "christmas", from: 1201, to: 1228 },
  { id: "newyear", from: 1229, to: 1231 },
  { id: "newyear", from: 101, to: 103 },
  { id: "fourth", from: 625, to: 706 },
  { id: "easter", from: 315, to: 420 },
];

export function getActiveHolidayId(date = new Date()) {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const hit = WINDOWS.find((w) => md >= w.from && md <= w.to);
  return hit ? hit.id : null;
}

const STRIPS = {
  thanksgiving: "linear-gradient(90deg,#92400e,#b3590f,#ca8a04,#b3590f,#92400e)",
  christmas: "repeating-linear-gradient(135deg,#c8102e 0 10px,#f8fafc 10px 20px,#0f5132 20px 30px,#f8fafc 30px 40px)",
  halloween: "linear-gradient(90deg,#f97316,#7c3aed,#f97316)",
  newyear: "linear-gradient(90deg,#1e293b,#d4af37,#6366f1,#d4af37,#1e293b)",
  fourth: "linear-gradient(90deg,#b22234 0 33%,#f8fafc 33% 66%,#3c3b6e 66% 100%)",
  sweater: "repeating-linear-gradient(135deg,#c8102e 0 8px,#fdf3d8 8px 16px,#0f5132 16px 24px,#ec4899 24px 32px)",
  peppermint: "repeating-linear-gradient(45deg,#e11d48 0 10px,#fdf2f8 10px 20px)",
  grinch: "repeating-linear-gradient(135deg,#84cc16 0 10px,#ec4899 10px 20px)",
  easter: "linear-gradient(90deg,#f9a8d4,#c4b5fd,#6ee7b7,#fde68a,#f9a8d4)",
};

// Each holiday look tiles a knitted pattern image (stored publicly in the app's
// files). A light dim keeps cards and text easy to read over the pattern.
const KNITS = {
  halloween: "https://media.base44.com/images/public/6a1c6a3340e642df44a0130d/e4c6af777a64b088fc4ec0d0a70c7eef_generated_image.png",
  thanksgiving: "https://media.base44.com/images/public/6a1c6a3340e642df44a0130d/30caa7013232e233315cc7f37c27ec9a_generated_image.png",
  christmas: "https://media.base44.com/images/public/6a1c6a3340e642df44a0130d/e1895ca95e6e79db92e35dbcbae395ef_generated_image.png",
  newyear: "https://media.base44.com/images/public/6a1c6a3340e642df44a0130d/de6d336950c4c8609dc694123bfee6e1_generated_image.png",
  fourth: "https://media.base44.com/images/public/6a1c6a3340e642df44a0130d/a284dc610f2d9f0e1d8f9e443c595d49_generated_image.png",
  easter: "https://media.base44.com/images/public/6a1c6a3340e642df44a0130d/5b264ee5a233e85110fb81cdcac0e77f_generated_image.png",
  sweater: "https://base44.app/api/apps/6a1c6a3340e642df44a0130d/files/mp/public/6a1c6a3340e642df44a0130d/0e1e500d5f51baf896ce70e9fc1beecf_ugly-sweater-knit.jpg",
};

const knit = (url) => `linear-gradient(rgba(0,0,0,.34),rgba(0,0,0,.34)), url("${url}")`;

// Bolder looks paint their background with the knit tile or stripes instead of
// the faint drawings, so the whole app picks up the pattern while cards stay readable.
const PATTERNS = {
  ...Object.fromEntries(Object.entries(KNITS).map(([id, url]) => [id, knit(url)])),
  peppermint:
    "repeating-linear-gradient(45deg, rgba(225,29,72,.15) 0 11px, rgba(255,255,255,.07) 11px 22px)",
  grinch:
    "repeating-linear-gradient(45deg, rgba(132,204,22,.15) 0 15px, rgba(0,0,0,0) 15px 30px)," +
    "repeating-linear-gradient(-45deg, rgba(236,72,153,.13) 0 15px, rgba(0,0,0,0) 15px 30px)",
};

// Tile size per look; the knit patterns need a bigger repeat to read as fabric.
const SIZES = {
  halloween: "240px 240px",
  thanksgiving: "240px 240px",
  christmas: "240px 240px",
  newyear: "240px 240px",
  fourth: "240px 240px",
  easter: "240px 240px",
  sweater: "210px 210px",
};

const VARS = ["--decor-bg", "--decor-strip", "--decor-strip-h", "--decor-bg-size"];

export function applyDecor(root, holidayId) {
  const strip = holidayId ? STRIPS[holidayId] : null;
  const pattern = holidayId ? PATTERNS[holidayId] : null;
  if (!strip && !pattern) {
    VARS.forEach((k) => root.style.removeProperty(k));
    return;
  }
  const bg = PATTERNS[holidayId] || (TILE_PAIRS[holidayId] ? `url("data:image/svg+xml,${encodeURIComponent(buildTile(holidayId))}")` : null);
  if (bg) root.style.setProperty("--decor-bg", bg);
  else root.style.removeProperty("--decor-bg");
  if (SIZES[holidayId]) root.style.setProperty("--decor-bg-size", SIZES[holidayId]);
  else root.style.removeProperty("--decor-bg-size");
  if (strip) {
    root.style.setProperty("--decor-strip", strip);
    root.style.setProperty("--decor-strip-h", "5px");
  } else {
    root.style.removeProperty("--decor-strip");
    root.style.removeProperty("--decor-strip-h");
  }
}