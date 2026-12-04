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
