import { useRef, useState } from "react";

const THRESHOLD = 72; // pixels to pull down
const HOLD_MS = 1000; // and keep the finger down at least this long, so normal scrolling never triggers it

let lastFired = 0; // several screens can listen at once; refresh only once per pull

// True when the page, and everything under the finger, is scrolled all the way to the top.
function atTop(target) {
  if ((window.scrollY || document.scrollingElement?.scrollTop || 0) > 0) return false;
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
  }
  return true;
}

export function usePullToRefresh(onRefresh) {
  const start = useRef(null); // { y, t } only when the touch began at the very top
  const [refreshing, setRefreshing] = useState(false);
  const [ready, setReady] = useState(false); // pulled far enough and held long enough: release to refresh

  const onTouchStart = (e) => {
    start.current = atTop(e.target) ? { y: e.touches[0].clientY, t: Date.now() } : null;
  };

  const onTouchMove = (e) => {
    const s = start.current;
    if (!s) return;
    const ok = e.touches[0].clientY - s.y > THRESHOLD && Date.now() - s.t >= HOLD_MS;
    setReady((prev) => (prev === ok ? prev : ok));
  };

  const onTouchCancel = () => { start.current = null; setReady(false); };

  const onTouchEnd = async (e) => {
    const s = start.current;
    start.current = null;
    setReady(false);
    if (!s || refreshing) return;
    const delta = e.changedTouches[0].clientY - s.y;
    if (delta < THRESHOLD || Date.now() - s.t < HOLD_MS) return;
    if (!atTop(e.target)) return;
    if (Date.now() - lastFired < 1500) return;
    lastFired = Date.now();
    setRefreshing(true);
    try { await onRefresh(); } finally { setRefreshing(false); }
  };

  return { refreshing, ready, touchHandlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel } };
}
