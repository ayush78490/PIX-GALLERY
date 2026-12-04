/** Responsive URL helpers for the two image sources the app uses. */

const UNSPLASH = "https://images.unsplash.com/photo-";

export function isUnsplash(src: string) {
  return src.startsWith(UNSPLASH);
}

/** Build an Unsplash URL at a given width (and optional height for a crop). */
export function unsplash(id: string, width = 1600, height?: number) {
  const crop = height ? `&h=${height}&fit=crop&crop=faces,entropy` : "";
  return `${UNSPLASH}${id}?auto=format&q=78&w=${width}${crop}`;
}

/** Rewrites the width of an Unsplash URL; leaves other URLs untouched. */
export function withWidth(src: string, width: number) {
  if (!isUnsplash(src)) {
    return src;
  }
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  url.searchParams.delete("h");
  return url.toString();
}

/** srcSet for responsive loading. Only Unsplash supports on-the-fly widths. */
export function srcSetFor(src: string, widths = [480, 800, 1200, 1800]) {
  if (!isUnsplash(src)) {
    return undefined;
  }
  return widths.map((w) => `${withWidth(src, w)} ${w}w`).join(", ");
}

/** Google Drive thumbnail endpoint for a file synced from Drive. */
export function driveImage(fileId: string, width = 1600) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`;
}

/** Direct Drive download link for an authorized viewer. */
export function driveDownload(fileId: string) {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

/** Extracts a Drive folder id from a pasted URL or returns the raw id. */
export function parseDriveFolderId(input: string) {
  const value = input.trim();
  if (!value) {
    return "";
  }
  const folderMatch = value.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) {
    return folderMatch[1];
  }
  const idMatch = value.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    return idMatch[1];
  }
  return /^[a-zA-Z0-9_-]{10,}$/.test(value) ? value : "";
}
