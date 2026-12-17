export const CATEGORIES = [
  "Wedding",
  "Fashion",
  "Architecture",
  "Portraits",
  "Travel",
  "Events",
  "Editorial",
  "Fine Art",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** "member" = real PixGallery account from the API; "showcase" = editorial showcase content. */
export type Source = "member" | "showcase";

export type Photo = {
  id: string;
  src: string;
  full: string;
  alt: string;
  downloadUrl?: string;
  width?: number | null;
  height?: number | null;
  /** Per-photo credit, for galleries with several photographers (overrides the gallery's). */
  credit?: PhotoCredit | null;
};

/** Who took the photos in a gallery: shown on hover and in the full-size viewer. */
export type PhotoCredit = {
  name: string;
  userId?: string | null;
  portrait?: string | null;
  /** Link to the photographer's profile ("View more works"). Omit when already on it. */
  profileHref?: string | null;
  bookingHref?: string | null;
};

export type Photographer = {
  id: string;
  slug: string;
  userId?: string;
  name: string;
  specialty: string;
  categories: Category[];
  location: string;
  bio: string;
  portrait: string | null;
  cover: string | null;
  collections: number;
  instagram?: string | null;
  website?: string | null;
  email?: string | null;
  phone?: string | null;
  pricing?: string | null;
  available: boolean;
  source: Source;
  /** Public Google Drive folder that holds the photographer's portfolio. */
  portfolioDriveFolderId?: string | null;
  /** Drive file chosen from the portfolio as the hero background. */
  coverDriveFileId?: string | null;
};

export type Collection = {
  id: string;
  href: string;
  title: string;
  description: string;
  photographerName: string;
  photographerSlug: string;
  photographerUserId?: string;
  category: Category;
  date?: string | null;
  location?: string | null;
  imageCount: number;
  cover: string | null;
  photos: Photo[];
  source: Source;
  eventId?: string;
  visibility?: string;
  driveFolderId?: string | null;
};
