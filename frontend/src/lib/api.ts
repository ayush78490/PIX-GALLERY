/**
 * Typed access to the PixGallery backend, normalised into the view models the
 * UI renders. Safe to call from server components and the browser. Every
 * reader fails soft (returns empty / null) so pages still render if the
 * backend is offline.
 */
import { backendUrl } from "@/lib/auth-client";
import { toSlug } from "@/lib/format";
import { driveDownload, driveImage } from "@/lib/images";
import { showcaseCollections, showcasePhotographers } from "@/lib/showcase";
import { CATEGORIES, type Category, type Collection, type Photo, type Photographer } from "@/lib/types";

// ───────────────────────── Raw API shapes ─────────────────────────

export type ApiProfile = {
  userId?: string;
  displayName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  bio?: string | null;
  servicesOffered?: string | null;
  pricingInfo?: string | null;
  portfolioVisibility?: string | null;
  portfolioDriveFolderId?: string | null;
  coverDriveFileId?: string | null;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    organization?: { website?: string | null; address?: string | null } | null;
  } | null;
};

export type ApiPhoto = {
  id: string;
  driveFileId: string;
  mimeType?: string;
  width?: number | null;
  height?: number | null;
  tags?: string | null;
  status?: string;
};

export type ApiEvent = {
  id: string;
  ownerUserId: string;
  title: string;
  description?: string | null;
  eventDate?: string | null;
  location?: string | null;
  visibility?: string;
  shareCode?: string | null;
  driveFolderId?: string | null;
  coverDriveFileId?: string | null;
  createdAt?: string;
  owner?: { id: string; name?: string | null; email?: string | null } | null;
  albums?: { id: string; title: string; photos?: ApiPhoto[] }[];
  gallery?: ApiGallery | null;
  bookings?: unknown[];
  _count?: { albums: number };
};

export type ApiGallery = {
  id: string;
  eventId: string;
  title?: string | null;
  isPublic?: boolean;
  driveFolderId?: string | null;
  createdAt?: string;
  event?: { id: string; title: string; owner?: { id: string; name?: string | null } | null } | null;
};

export type ApiDriveImage = {
  id: string;
  name: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  folder: string | null;
  createdTime: string | null;
};

export type ApiDriveListing = {
  folderId: string;
  images: ApiDriveImage[];
  truncated: boolean;
  fetchedAt: string;
};

// ───────────────────────── Fetch helper ─────────────────────────

async function getJson<T>(path: string, timeoutMs = 6000): Promise<T | null> {
  try {
    const response = await fetch(`${backendUrl}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as { ok?: boolean; data?: T };
    return payload.data ?? null;
  } catch {
    return null;
  }
}

export const fetchProfiles = async () => (await getJson<ApiProfile[]>("/api/profiles")) ?? [];
export const fetchEvents = async () => (await getJson<ApiEvent[]>("/api/events")) ?? [];
export const fetchGalleries = async () => (await getJson<ApiGallery[]>("/api/galleries")) ?? [];
export const fetchEvent = (id: string) => getJson<ApiEvent>(`/api/events/${encodeURIComponent(id)}`);
export const fetchGallery = (id: string) => getJson<ApiGallery>(`/api/galleries/${encodeURIComponent(id)}`);

/** Images in a linked public Google Drive folder. A cold listing of a big folder can take a few seconds. */
export const fetchDriveListing = (folderId: string) =>
  getJson<ApiDriveListing>(`/api/drive/folders/${encodeURIComponent(folderId)}/photos`, 20000);

// ───────────────────────── Normalisers ─────────────────────────

const HIDDEN_PHOTO_STATUSES = new Set(["deleted", "rejected", "hidden", "error"]);

export function guessCategory(...values: (string | null | undefined)[]): Category {
  const text = values.filter(Boolean).join(" ").toLowerCase();
  const rules: [Category, RegExp][] = [
    ["Wedding", /wedding|bride|vows|engagement/],
    ["Fashion", /fashion|runway|couture|model/],
    ["Architecture", /architect|interior|building|real estate/],
    ["Portraits", /portrait|headshot|family/],
    ["Travel", /travel|landscape|wildlife|nature/],
    ["Fine Art", /fine art|art|abstract|gallery/],
    ["Editorial", /editorial|magazine|product|commercial/],
  ];
  for (const [category, pattern] of rules) {
    if (pattern.test(text)) {
      return category;
    }
  }
  return "Events";
}

function categoriesFor(services?: string | null): Category[] {
  if (!services) {
    return [];
  }
  const direct = CATEGORIES.filter((c) => services.toLowerCase().includes(c.toLowerCase().replace(/s$/, "")));
  return direct.length > 0 ? direct : [guessCategory(services)];
}

export function photosFromEvent(event: ApiEvent): Photo[] {
  const photos: Photo[] = [];
  for (const album of event.albums ?? []) {
    for (const item of album.photos ?? []) {
      if (!item.driveFileId || HIDDEN_PHOTO_STATUSES.has(item.status ?? "")) {
        continue;
      }
      if (item.mimeType && !item.mimeType.startsWith("image/")) {
        continue;
      }
      photos.push({
        id: item.id,
        src: driveImage(item.driveFileId, 1200),
        full: driveImage(item.driveFileId, 2400),
        downloadUrl: driveDownload(item.driveFileId),
        alt: `${event.title}${album.title ? ` — ${album.title}` : ""}`,
        width: item.width,
        height: item.height,
      });
    }
  }
  return photos;
}

/** Turns a Drive folder listing into gallery photos. File names become readable alt text. */
export function photosFromDrive(listing: ApiDriveListing, context: string): Photo[] {
  return listing.images.map((image) => {
    const label = image.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
    const readable = label && !/^(img|dsc|dscf|dsc_|pxl|mvimg|photo)?\s*\d+$/i.test(label);
    return {
      id: image.id,
      src: driveImage(image.id, 1200),
      full: driveImage(image.id, 2400),
      downloadUrl: driveDownload(image.id),
      alt: [context, image.folder, readable ? label : null].filter(Boolean).join(" — "),
      width: image.width,
      height: image.height,
    };
  });
}

export async function getDrivePhotos(folderId: string | null | undefined, context: string): Promise<Photo[]> {
  if (!folderId) {
    return [];
  }
  const listing = await fetchDriveListing(folderId);
  return listing ? photosFromDrive(listing, context) : [];
}

/** Galleries whose photos live only in Drive get them filled in from the folder. */
export async function withDrivePhotos(collection: Collection): Promise<Collection> {
  if (collection.photos.length > 0 || !collection.driveFolderId) {
    return collection;
  }
  const photos = await getDrivePhotos(collection.driveFolderId, collection.title);
  return photos.length > 0 ? { ...collection, photos, imageCount: photos.length, cover: collection.cover ?? photos[0].src } : collection;
}

export function profileToPhotographer(profile: ApiProfile, collections = 0): Photographer {
  const name = profile.displayName?.trim() || profile.user?.name?.trim() || "PixGallery photographer";
  const services = profile.servicesOffered?.trim() || "";
  return {
    id: profile.userId ?? toSlug(name),
    slug: toSlug(name),
    userId: profile.userId,
    name,
    specialty: services ? `${services} photography` : "Photographer",
    categories: categoriesFor(services),
    location: profile.user?.organization?.address?.trim() || "",
    bio: profile.bio?.trim() || "",
    portrait: profile.user?.image || null,
    cover: profile.coverDriveFileId ? driveImage(profile.coverDriveFileId, 2400) : null,
    collections,
    website: profile.user?.organization?.website || null,
    email: profile.contactEmail || profile.user?.email || null,
    phone: profile.contactPhone || null,
    pricing: profile.pricingInfo || null,
    instagram: null,
    available: true,
    source: "member",
    portfolioDriveFolderId: profile.portfolioDriveFolderId ?? null,
    coverDriveFileId: profile.coverDriveFileId ?? null,
  };
}

export function eventToCollection(event: ApiEvent, gallery?: ApiGallery | null): Collection {
  const photos = photosFromEvent(event);
  const ownerName = event.owner?.name?.trim() || "PixGallery photographer";
  const galleryId = gallery?.id ?? event.gallery?.id;
  return {
    id: galleryId ?? event.id,
    href: galleryId ? `/galleries/${galleryId}` : `/events/${event.id}/gallery`,
    title: gallery?.title?.trim() || event.title,
    description: event.description?.trim() || "",
    photographerName: ownerName,
    photographerSlug: toSlug(ownerName),
    photographerUserId: event.ownerUserId,
    category: guessCategory(event.title, event.description),
    date: event.eventDate ?? event.createdAt ?? null,
    location: event.location ?? null,
    imageCount: photos.length,
    // The photographer's chosen cover wins; otherwise the first photo.
    cover: event.coverDriveFileId ? driveImage(event.coverDriveFileId, 1600) : (photos[0]?.src ?? null),
    photos,
    source: "member",
    eventId: event.id,
    visibility: event.visibility,
    driveFolderId: gallery?.driveFolderId ?? event.driveFolderId ?? null,
  };
}

// ───────────────────────── Aggregates used by pages ─────────────────────────

export async function getMemberPhotographers(): Promise<Photographer[]> {
  const [profiles, events] = await Promise.all([fetchProfiles(), fetchEvents()]);
  return profiles
    .filter((profile) => (profile.portfolioVisibility ?? "public") !== "private")
    .map((profile) =>
      profileToPhotographer(profile, events.filter((event) => event.ownerUserId === profile.userId).length),
    );
}

/** Public member galleries (gallery marked public AND event visibility public). */
export async function getMemberCollections(limit = 24): Promise<Collection[]> {
  const galleries = (await fetchGalleries()).filter((gallery) => gallery.isPublic !== false).slice(0, limit);
  const events = await Promise.all(galleries.map((gallery) => fetchEvent(gallery.eventId)));
  const collections = galleries
    .map((gallery, index) => {
      const event = events[index];
      return event && event.visibility === "public" ? eventToCollection(event, gallery) : null;
    })
    .filter((collection): collection is Collection => collection !== null);
  return Promise.all(collections.map(withDrivePhotos));
}

export async function getAllPhotographers(): Promise<Photographer[]> {
  const members = await getMemberPhotographers();
  const memberSlugs = new Set(members.map((member) => member.slug));
  return [...members, ...showcasePhotographers.filter((p) => !memberSlugs.has(p.slug))];
}

export async function getAllCollections(): Promise<Collection[]> {
  const members = await getMemberCollections();
  return [...members, ...showcaseCollections];
}

export async function findPhotographer(param: string): Promise<Photographer | null> {
  const decoded = decodeURIComponent(param);
  const slug = toSlug(decoded);
  const members = await getMemberPhotographers();
  const member = members.find((p) => p.slug === slug || p.userId === decoded);
  if (member) {
    return member;
  }
  return showcasePhotographers.find((p) => p.slug === slug) ?? null;
}

export async function findCollection(param: string): Promise<Collection | null> {
  const showcase = showcaseCollections.find((c) => c.id === param);
  if (showcase) {
    return showcase;
  }
  const gallery = await fetchGallery(param);
  if (!gallery) {
    return null;
  }
  const event = await fetchEvent(gallery.eventId);
  return event ? withDrivePhotos(eventToCollection(event, gallery)) : null;
}
