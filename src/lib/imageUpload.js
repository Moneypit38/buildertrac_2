// Shared upload rules. Phone photos land at 3-6 MB each; shrinking them before they leave the
// device keeps storage and upload time down, and nothing on a job site needs full resolution.

export const MAX_DOC_MB = 10; // the share-link server ceiling for PDFs and plans
export const MAX_OWNER_DOC_MB = 25; // documents the account owner uploads in the app
export const MAX_PHOTO_MB = 10; // photos, checked before they are shrunk

export const tooBig = (file, mb) => !!file && file.size > mb * 1024 * 1024;

export const sizeLabel = (bytes) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// Redraw an image at a smaller size and re-encode it. Returns a File, so callers can upload it
// directly or read it as base64. A file the browser can't decode (some HEIC) comes back untouched.
export async function shrinkImage(file, { maxSide = 1600, quality = 0.82, type = "image/jpeg" } = {}) {
  if (!file || !file.type?.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    // Already small enough: leave it alone rather than re-encoding it for nothing.
    if (scale === 1 && file.size <= 400 * 1024) {
      bitmap.close?.();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((res) => canvas.toBlob(res, type, quality));
    if (!blob) return file;
    const name = file.name.replace(/\.\w+$/, "") + (type === "image/png" ? ".png" : ".jpg");
    return new File([blob], name, { type });
  } catch {
    return file;
  }
}