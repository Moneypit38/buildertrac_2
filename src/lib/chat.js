import { base44 } from "@/api/base44Client";

// token = null for a signed-in user's own account; a guest-link token for a shared job.
export async function callChat(token, action, extra = {}) {
  const res = await base44.functions.invoke("chat", { ...(token ? { token } : {}), action, ...extra });
  return res.data;
}

// Read state lives on the account (see the chat function's inbox), so a conversation stays
// read after the app is closed and reopened, and on the person's other devices.

// ---- New-message chime (only while the app is open) ----
// Phones only allow sound after the person has touched the screen once, so we unlock on the first tap.
let ctx = null;
let lastChime = 0;

function getCtx() {
  if (!ctx && typeof window !== "undefined") {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  return ctx;
}

function unlockAudio() {
  const c = getCtx();
  if (c && c.state === "suspended") c.resume().catch(() => {});
}

if (typeof window !== "undefined") {
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, unlockAudio, { passive: true }));
}

export function playChime() {
  const now = Date.now();
  if (now - lastChime < 3000) return;
  const c = getCtx();
  if (!c || c.state !== "running") return;
  lastChime = now;
  const note = (freq, start, dur) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(c.currentTime + start);
    o.stop(c.currentTime + start + dur + 0.05);
  };
  note(880, 0, 0.18);
  note(1320, 0.16, 0.28);
}