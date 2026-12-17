/**
 * Reads images out of a *publicly shared* Google Drive folder
 * ("Anyone with the link → Viewer") using the Drive API v3 and an API key.
 *
 * No OAuth is involved: an API key can only see files that are already public,
 * which is exactly the contract we offer photographers.
 *
 * Requires GOOGLE_DRIVE_API_KEY (Google Cloud console → enable "Google Drive API"
 * → Credentials → API key, restricted to the Drive API).
 */

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const FOLDER_MIME = "application/vnd.google-apps.folder";

/** Subfolders deeper than this are ignored. 0 = only the folder itself. */
const MAX_DEPTH = 2;
/** Hard cap so one huge Drive can't stall a page render. */
const MAX_IMAGES = 1000;
const CACHE_TTL_MS = 5 * 60 * 1000;
const ERROR_CACHE_TTL_MS = 30 * 1000;

export type DriveImage = {
  id: string;
  name: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  /** Name of the subfolder the image came from; null for the root folder. */
  folder: string | null;
  createdTime: string | null;
};

export type DriveFolderListing = {
  folderId: string;
  images: DriveImage[];
  /** True when MAX_IMAGES was reached and some images were left out. */
  truncated: boolean;
  fetchedAt: string;
};

export type DriveErrorCode = "not_configured" | "invalid_folder" | "not_accessible" | "rate_limited" | "upstream";

export class DriveError extends Error {
  constructor(
    public code: DriveErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DriveError";
  }

  get status() {
    switch (this.code) {
      case "invalid_folder":
        return 400;
      case "not_accessible":
        return 404;
      case "rate_limited":
        return 429;
      case "not_configured":
        return 503;
      default:
        return 502;
    }
  }
}

/** Extracts a Drive folder id from a pasted share link, or validates a raw id. */
export function parseDriveFolderId(input: unknown): string | null {
  if (typeof input !== "string") {
    return null;
  }
  const value = input.trim();
  if (!value) {
    return null;
  }
  const folderMatch = value.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) {
    return folderMatch[1];
  }
  const idMatch = value.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    return idMatch[1];
  }
  return /^[a-zA-Z0-9_-]{10,}$/.test(value) ? value : null;
}

type RawFile = {
  id: string;
  name?: string;
  mimeType?: string;
  createdTime?: string;
  imageMediaMetadata?: { width?: number; height?: number; rotation?: number };
};

type FilesPage = { files?: RawFile[]; nextPageToken?: string };

function apiKey() {
  const key = process.env.GOOGLE_DRIVE_API_KEY;
  if (!key) {
    throw new DriveError("not_configured", "Google Drive is not configured on the server (GOOGLE_DRIVE_API_KEY is missing).");
  }
  return key;
}

async function driveRequest<T>(params: Record<string, string>): Promise<T> {
  const url = new URL(DRIVE_FILES_URL);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set("key", apiKey());

  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new DriveError("upstream", "Couldn't reach Google Drive.");
  }

  if (response.ok) {
    return (await response.json()) as T;
  }
  if (response.status === 404) {
    throw new DriveError("not_accessible", "That Drive folder doesn't exist or isn't shared publicly.");
  }
  if (response.status === 429) {
    throw new DriveError("rate_limited", "Google Drive is rate limiting requests. Try again in a minute.");
  }
  if (response.status === 403) {
    const body = (await response.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null;
    const reason = body?.error?.errors?.[0]?.reason ?? "";
    if (/rateLimit|userRateLimit|quota/i.test(reason)) {
      throw new DriveError("rate_limited", "Google Drive quota exceeded. Try again later.");
    }
    if (/keyInvalid|accessNotConfigured|forbidden|ipRefererBlocked/i.test(reason)) {
      console.error("Google Drive API key problem:", reason);
      throw new DriveError("not_configured", "Google Drive API key is invalid or the Drive API is not enabled.");
    }
    throw new DriveError("not_accessible", "That Drive folder isn't shared publicly.");
  }
  if (response.status === 400) {
    throw new DriveError("invalid_folder", "That doesn't look like a valid Drive folder.");
  }
  throw new DriveError("upstream", `Google Drive returned ${response.status}.`);
}

/** Confirms the id is a folder the public can read (single-file lookups use /files/{id}). */
async function getFileMeta(folderId: string) {
  const url = new URL(`${DRIVE_FILES_URL}/${encodeURIComponent(folderId)}`);
  url.searchParams.set("fields", "id,mimeType");
  url.searchParams.set("supportsAllDrives", "true");
  url.searchParams.set("key", apiKey());
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new DriveError("upstream", "Couldn't reach Google Drive.");
  }
  if (response.status === 404 || response.status === 403) {
    if (response.status === 403) {
      const body = (await response.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null;
      const reason = body?.error?.errors?.[0]?.reason ?? "";
      if (/keyInvalid|accessNotConfigured|ipRefererBlocked/i.test(reason)) {
        console.error("Google Drive API key problem:", reason);
        throw new DriveError("not_configured", "Google Drive API key is invalid or the Drive API is not enabled.");
      }
      if (/rateLimit|quota/i.test(reason)) {
        throw new DriveError("rate_limited", "Google Drive quota exceeded. Try again later.");
      }
    }
    throw new DriveError("not_accessible", "That Drive folder doesn't exist or isn't shared publicly.");
  }
  if (!response.ok) {
    throw new DriveError("upstream", `Google Drive returned ${response.status}.`);
  }
  const meta = (await response.json()) as { mimeType?: string };
  if (meta.mimeType !== FOLDER_MIME) {
    throw new DriveError("invalid_folder", "That link points to a file, not a folder.");
  }
}

async function listChildren(folderId: string): Promise<RawFile[]> {
  const files: RawFile[] = [];
  let pageToken: string | undefined;
  do {
    const page = await driveRequest<FilesPage>({
      q: `'${folderId}' in parents and trashed = false and (mimeType contains 'image/' or mimeType = '${FOLDER_MIME}')`,
      fields: "nextPageToken,files(id,name,mimeType,createdTime,imageMediaMetadata(width,height,rotation))",
      orderBy: "name_natural",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      ...(pageToken ? { pageToken } : {}),
    });
    files.push(...(page.files ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken && files.length < MAX_IMAGES * 2);
  return files;
}

function toImage(file: RawFile, folder: string | null): DriveImage {
  const meta = file.imageMediaMetadata;
  // Rotation 1 / 3 = 90° / 270°: the displayed image has width and height swapped.
  const rotated = meta?.rotation === 1 || meta?.rotation === 3;
  const width = meta?.width ?? null;
  const height = meta?.height ?? null;
  return {
    id: file.id,
    name: file.name ?? "",
    mimeType: file.mimeType ?? "image/jpeg",
    width: rotated ? height : width,
    height: rotated ? width : height,
    folder,
    createdTime: file.createdTime ?? null,
  };
}

async function fetchListing(folderId: string): Promise<DriveFolderListing> {
  await getFileMeta(folderId);

  const images: DriveImage[] = [];
  let truncated = false;

  // Breadth-first: root images first, then each subfolder in name order.
  const queue: { id: string; name: string | null; depth: number }[] = [{ id: folderId, name: null, depth: 0 }];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = await listChildren(current.id);
    for (const child of children) {
      if (child.mimeType === FOLDER_MIME) {
        if (current.depth < MAX_DEPTH) {
          const label = current.name ? `${current.name} / ${child.name ?? ""}` : (child.name ?? null);
          queue.push({ id: child.id, name: label, depth: current.depth + 1 });
        }
        continue;
      }
      if (images.length >= MAX_IMAGES) {
        truncated = true;
        break;
      }
      images.push(toImage(child, current.name));
    }
    if (truncated) {
      break;
    }
  }

  return { folderId, images, truncated, fetchedAt: new Date().toISOString() };
}

type CacheEntry = { expires: number; value?: DriveFolderListing; error?: DriveError; pending?: Promise<DriveFolderListing> };

const globalForDrive = globalThis as unknown as { driveCache?: Map<string, CacheEntry> };
const cache = (globalForDrive.driveCache ??= new Map<string, CacheEntry>());

/**
 * Lists every image in a public Drive folder (and its subfolders, up to MAX_DEPTH).
 * Results are cached in memory for a few minutes; concurrent callers share one fetch.
 */
export async function listDriveFolderImages(folderId: string, { fresh = false } = {}): Promise<DriveFolderListing> {
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(folderId)) {
    throw new DriveError("invalid_folder", "That doesn't look like a valid Drive folder.");
  }

  const now = Date.now();
  const hit = cache.get(folderId);
  if (hit && !fresh) {
    if (hit.pending) return hit.pending;
    if (hit.expires > now) {
      if (hit.error) throw hit.error;
      if (hit.value) return hit.value;
    }
  }

  const pending = fetchListing(folderId);
  cache.set(folderId, { expires: now + CACHE_TTL_MS, pending });
  try {
    const value = await pending;
    cache.set(folderId, { expires: Date.now() + CACHE_TTL_MS, value });
    return value;
  } catch (error) {
    const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
    // Don't cache config problems: they're fixed by restarting with a key.
    if (driveError.code === "not_configured") {
      cache.delete(folderId);
    } else {
      cache.set(folderId, { expires: Date.now() + ERROR_CACHE_TTL_MS, error: driveError });
    }
    throw driveError;
  }
}
