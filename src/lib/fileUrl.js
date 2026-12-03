import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Most files are public links. Files uploaded through a share link are stored privately, so
// the app needs a short-lived link before it can show one. Anything that is already a web
// address is handed back unchanged.
export const isWebAddress = (value) => typeof value === "string" && /^https?:\/\//i.test(value);

// Temporary links last an hour; remember each one so a photo isn't signed again on every render.
const cache = new Map();
const CACHE_MS = 50 * 60 * 1000;

export async function resolveFileUrl(value) {
  if (!value) return "";
  if (isWebAddress(value)) return value;
  const key = String(value);
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;
  const res = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: key, expires_in: 3600 });
  const url = res?.signed_url || "";
  if (url) cache.set(key, { url, expires: Date.now() + CACHE_MS });
  return url;
}

export function useFileUrl(value) {
  const [url, setUrl] = useState(() => (isWebAddress(value) ? value : ""));

  useEffect(() => {
    if (!value) { setUrl(""); return; }
    if (isWebAddress(value)) { setUrl(value); return; }
    let alive = true;
    setUrl("");
    resolveFileUrl(value)
      .then((u) => { if (alive) setUrl(u); })
      .catch(() => { if (alive) setUrl(""); });
    return () => { alive = false; };
  }, [value]);

  return url;
}