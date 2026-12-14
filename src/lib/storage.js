import { base44 } from "@/api/base44Client";

// Per-account storage limit. Keep in step with base44/shared/storageUsage.ts (the server copy).
export const STORAGE_LIMIT_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const STORAGE_LIMIT_LABEL = "2 GB";
export const STORAGE_WARN_AT = 0.8;
export const STORAGE_FULL_MESSAGE = "Storage full. Delete old photos or documents to free up space.";

const sumOf = (res) => (res?.rows || []).reduce((t, r) => t + (Number(r?.sum_size_bytes) || 0), 0);

// Everything this account owns: the signed-in user's own uploads plus guest uploads on their links.
// The row-level rules on both entities already limit the query to those records.
export async function getStorageUsed() {
  const [photos, docs] = await Promise.all([
    base44.entities.SitePhoto.aggregate({ query: {}, sum: ["size_bytes"] }),
    base44.entities.Document.aggregate({ query: {}, sum: ["size_bytes"] }),
  ]);
  return sumOf(photos) + sumOf(docs);
}

// Call before an upload. ok=false means it would go over the limit. If usage can't be read,
// the upload is allowed rather than blocked.
export async function checkStorage(addBytes = 0) {
  try {
    const used = await getStorageUsed();
    return {
      used,
      ok: used + addBytes <= STORAGE_LIMIT_BYTES,
      pct: Math.min(100, Math.round((used / STORAGE_LIMIT_BYTES) * 100)),
      nearFull: used / STORAGE_LIMIT_BYTES >= STORAGE_WARN_AT,
    };
  } catch {
    return { used: 0, ok: true, pct: 0, nearFull: false };
  }
}

export const formatStorage = (bytes) =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(2)} GB` : `${(bytes / 1024 ** 2).toFixed(0)} MB`;
