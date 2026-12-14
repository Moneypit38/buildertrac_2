// Per-account storage limit, shared by every function that accepts an upload.
// An account's usage = the size_bytes of every photo and document it owns, including the ones
// guests added through its share links (those carry owner_id). Records saved before size_bytes
// existed count as 0.

export const STORAGE_LIMIT_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB per account

async function sumSizeBytes(entity: any, query: any): Promise<number> {
  try {
    const res = await entity.aggregate({ query, sum: ['size_bytes'] });
    const rows = Array.isArray(res?.rows) ? res.rows : [];
    return rows.reduce((t: number, r: any) => t + (Number(r?.sum_size_bytes) || 0), 0);
  } catch (_e) {
    // Fall back to adding up the records a page at a time.
    let total = 0;
    let cursor: string | undefined;
    for (let i = 0; i < 50; i++) {
      const page = await entity.filter(query, { limit: 500, ...(cursor ? { cursor } : {}) });
      for (const r of page?.items || []) total += Number(r?.size_bytes) || 0;
      if (!page?.has_more || !page?.next_cursor) break;
      cursor = page.next_cursor;
    }
    return total;
  }
}

export async function getStorageUsed(db: any, ownerId: string): Promise<number> {
  const query = { $or: [{ created_by_id: ownerId }, { owner_id: ownerId }] };
  const [photos, docs] = await Promise.all([
    sumSizeBytes(db.SitePhoto, query),
    sumSizeBytes(db.Document, query),
  ]);
  return photos + docs;
}
