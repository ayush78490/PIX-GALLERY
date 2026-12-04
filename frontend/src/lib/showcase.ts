/**
 * Editorial showcase content.
 *
 * PixGallery's home, discovery and listing pages always show this curated set
 * alongside real member photographers and public galleries from the API, so the
 * platform reads as a finished product even before members publish work.
 * Every entry here has a working profile / gallery page.
 */
import { unsplash } from "@/lib/images";
import type { Category, Collection, Photo, Photographer } from "@/lib/types";

type PoolEntry = { id: string; alt: string };

const POOL = {
  womanRed: { id: "1494790108377-be9c29b29330", alt: "Woman in a red sweater laughing on a city street" },
  manGrey: { id: "1500648767791-00dcc994a43e", alt: "Close portrait of a man in a grey sweater" },
  womanCopper: { id: "1438761681033-6461ffad8d80", alt: "Woman with copper hair against a soft blue lake" },
  manWhite: { id: "1507003211169-0a1dd7228f2d", alt: "Smiling man in a white t-shirt" },
  bouquetDark: { id: "1519741497674-611481863552", alt: "Bride holding a bouquet in low, warm light" },
  balloons: { id: "1511285560929-80b456fea0bc", alt: "Couple releasing white balloons at a waterside ceremony" },
  yellowWall: { id: "1469334031218-e382a71b716b", alt: "Model in sunglasses against a yellow wall" },
  beanie: { id: "1487412720507-e7ab37603c6f", alt: "Woman in a knit beanie and scarf in winter light" },
  towers: { id: "1486406146926-c627a92ad1ab", alt: "Glass towers converging against a pale sky" },
  avenue: { id: "1449824913935-59a10b8d2000", alt: "Long city avenue lined with skyscrapers" },
  bridge: { id: "1501594907352-04cda38ebc29", alt: "Suspension bridge rising over turquoise water" },
  cliffs: { id: "1470071459604-3b5ec3a7fe05", alt: "Mist drifting over green sea cliffs" },
  clouds: { id: "1506905925346-21bda4d32df4", alt: "Mountain peaks above a sea of clouds at dusk" },
  confetti: { id: "1492684223066-81342ee5ff30", alt: "Confetti falling over a concert crowd" },
  audience: { id: "1540575467063-178a50c2df87", alt: "Audience seated in a darkened auditorium" },
  dinner: { id: "1511795409834-ef04bbd61622", alt: "Long dinner table set with flowers and glassware" },
  yellowSet: { id: "1515886657613-9f3515b0c78f", alt: "Model in a yellow tracksuit on a sunlit court" },
  redTeal: { id: "1529139574466-a303027c1d8b", alt: "Model in red sunglasses against a teal sky" },
  rack: { id: "1490481651871-ab68de25d43d", alt: "Neutral garments hanging on a minimalist rail" },
  noirPortrait: { id: "1524504388940-b1c1722653e1", alt: "Woman in a sheer black blouse against a dark backdrop" },
  bluePortrait: { id: "1534528741775-53994a69daeb", alt: "Portrait of a woman lit in violet and blue" },
  pinkPortrait: { id: "1531746020798-e6953c6e8e04", alt: "Woman with freckles against a blush backdrop" },
  denim: { id: "1517841905240-472988babdf9", alt: "Woman in a denim jacket and hood by a blue wall" },
  denimPink: { id: "1488426862026-3ee34a7d66df", alt: "Woman in denim against a pale pink wall" },
  paris: { id: "1502602898657-3e91760cbb34", alt: "Eiffel Tower over the Seine at twilight" },
  lakeBoat: { id: "1476514525535-07fb3b4ae5f1", alt: "Wooden boat bow on an alpine lake" },
  hiker: { id: "1503220317375-aaad61436b1b", alt: "Hiker looking out over a mountain lake" },
  office: { id: "1497366216548-37526070297c", alt: "Long minimalist office corridor" },
  house: { id: "1600585154340-be6161a56a0c", alt: "Modern timber house glowing at dusk" },
  interior: { id: "1600607687939-ce8a6c25118c", alt: "Bright open-plan living room in white and oak" },
  glassHouse: { id: "1513584684374-8bab748fbf90", alt: "Glass-walled house lit from within in snow" },
  rings: { id: "1465495976277-4387d4b0b4c6", alt: "Hands with wedding rings over a bouquet" },
  handsField: { id: "1520854221256-17451cc331bf", alt: "Couple holding hands in a sunlit field" },
  kissMono: { id: "1460978812857-470ed1c77af0", alt: "Black-and-white wedding kiss beneath a veil" },
  ink: { id: "1541701494587-cb58502866ab", alt: "Clouds of red and blue ink suspended in water" },
  paint: { id: "1533158326339-7f3cf2404354", alt: "Soft abstract washes of cyan and magenta paint" },
  blueKnit: { id: "1504703395950-b89145a5425b", alt: "Woman in a pale blue knit by window blinds" },
  floral: { id: "1496747611176-843222e1e57c", alt: "Floral dress caught in a coastal breeze" },
  tealSet: { id: "1509631179647-0177331693ae", alt: "Model posing against a saturated teal wall" },
  redJumper: { id: "1485230895905-ec40ba36b9bc", alt: "Model in an oversized red jumper on white" },
  camera: { id: "1516035069371-29a1b244cc32", alt: "Camera body and lenses on a dark surface" },
  filmCamera: { id: "1452587925148-ce544e77e70d", alt: "Vintage film camera beside instant prints" },
  tableSetting: { id: "1519225421980-715cb0215aed", alt: "Wedding reception table with florals" },
  gazebo: { id: "1523438885200-e635ba2c371e", alt: "Garden ceremony pavilion dressed in flowers" },
  stage: { id: "1505373877841-8d25f7d46678", alt: "Keynote stage before a large audience" },
  lines: { id: "1545987796-200677ee1011", alt: "Geometric web of lines in black on white" },
  whiteFacade: { id: "1487958449943-2429e8be8625", alt: "Angular white facade against an overcast sky" },
  glassTower: { id: "1511818966892-d7d671e672a2", alt: "Glass tower photographed from street level" },
  hall: { id: "1531058020387-3be344556be6", alt: "Crowd gathered in a grand event hall" },
  whiteGallery: { id: "1518998053901-5348d3961a04", alt: "Empty white gallery with framed works" },
  desertRoad: { id: "1500530855697-b586d89ba3ee", alt: "Desert highway between red rock formations" },
  forest: { id: "1441974231531-c6227db76b6e", alt: "Sunlight falling through a pine forest" },
  moraine: { id: "1493246507139-91e8fad9978e", alt: "Turquoise lake beneath pink mountain peaks" },
} satisfies Record<string, PoolEntry>;

type PoolKey = keyof typeof POOL;

export function poolImage(key: PoolKey, width = 1600, height?: number) {
  return unsplash(POOL[key].id, width, height);
}

function photo(key: PoolKey, prefix: string): Photo {
  const entry = POOL[key];
  return {
    id: `${prefix}-${key}`,
    src: unsplash(entry.id, 1200),
    full: unsplash(entry.id, 2400),
    alt: entry.alt,
    downloadUrl: unsplash(entry.id, 3000),
  };
}

type ShowcasePhotographer = Omit<Photographer, "collections" | "source" | "id"> & { portfolio: PoolKey[] };

const PHOTOGRAPHERS: ShowcasePhotographer[] = [
  {
    slug: "elena-vance",
    name: "Elena Vance",
    specialty: "Editorial & High Fashion",
    categories: ["Fashion", "Editorial", "Portraits"],
    location: "Paris, France",
    bio: "Elena builds images the way a stylist builds a look — layer by layer, with restraint. Her work for independent fashion houses favours natural light, saturated grounds and a stillness that lets garments speak.",
    portrait: poolImage("bluePortrait", 1200),
    cover: poolImage("noirPortrait", 2000),
    instagram: null,
    website: null,
    available: true,
    portfolio: ["noirPortrait", "tealSet", "redTeal", "floral", "rack", "yellowSet", "redJumper"],
  },
  {
    slug: "marcus-thorne",
    name: "Marcus Thorne",
    specialty: "Architecture & Interiors",
    categories: ["Architecture", "Editorial"],
    location: "Copenhagen, Denmark",
    bio: "Trained as an architect before turning to the lens, Marcus photographs buildings as quiet characters — measured lines, honest materials and light that changes by the hour.",
    portrait: poolImage("manGrey", 1200),
    cover: poolImage("whiteFacade", 2000),
    instagram: null,
    website: null,
    available: true,
    portfolio: ["whiteFacade", "glassTower", "house", "interior", "glassHouse", "towers", "office"],
  },
  {
    slug: "sienna-aris",
    name: "Sienna Aris",
    specialty: "Luxury Events & Weddings",
    categories: ["Wedding", "Events"],
    location: "Milan, Italy",
    bio: "Sienna documents celebrations with a reporter's patience and a portraitist's eye. From lakeside vows to black-tie galas, her coverage is candid, unhurried and quietly cinematic.",
    portrait: poolImage("womanCopper", 1200),
    cover: poolImage("kissMono", 2000),
    instagram: null,
    website: null,
    available: false,
    portfolio: ["kissMono", "rings", "bouquetDark", "gazebo", "dinner", "hall", "balloons"],
  },
  {
    slug: "julian-okafor",
    name: "Julian Okafor",
    specialty: "Portraiture",
    categories: ["Portraits", "Editorial"],
    location: "London, United Kingdom",
    bio: "Julian's portraits are conversations. Working with a single light and plenty of time, he photographs artists, founders and families with directness and warmth.",
    portrait: poolImage("manWhite", 1200),
    cover: poolImage("pinkPortrait", 2000),
    instagram: null,
    website: null,
    available: true,
    portfolio: ["pinkPortrait", "womanRed", "denimPink", "blueKnit", "denim", "manGrey", "beanie"],
  },
  {
    slug: "mira-castell",
    name: "Mira Castell",
    specialty: "Travel & Landscape",
    categories: ["Travel", "Fine Art"],
    location: "Reykjavík, Iceland",
    bio: "Mira follows weather. Her landscapes are made at the edges of the day — fog lifting from cliffs, light breaking over high ground — for travel titles and outdoor brands.",
    portrait: poolImage("beanie", 1200),
    cover: poolImage("clouds", 2000),
    instagram: null,
    website: null,
    available: true,
    portfolio: ["clouds", "moraine", "cliffs", "lakeBoat", "forest", "desertRoad", "hiker"],
  },
  {
    slug: "noor-halabi",
    name: "Noor Halabi",
    specialty: "Fine Art & Abstraction",
    categories: ["Fine Art", "Editorial"],
    location: "Lisbon, Portugal",
    bio: "Noor works between photography and painting, studying colour in motion — ink in water, pigment on glass — for gallery editions and limited prints.",
    portrait: poolImage("denimPink", 1200),
    cover: poolImage("ink", 2000),
    instagram: null,
    website: null,
    available: true,
    portfolio: ["ink", "paint", "lines", "whiteGallery", "filmCamera", "camera"],
  },
];

type ShowcaseCollection = {
  slug: string;
  title: string;
  description: string;
  photographer: string;
  category: Category;
  date: string;
  location: string;
  imageCount: number;
  cover: PoolKey;
  photos: PoolKey[];
};

const COLLECTIONS: ShowcaseCollection[] = [
  {
    slug: "the-metropolitan-gala",
    title: "The Metropolitan Gala",
    description: "An evening of couture, candlelight and a thousand conversations — documented from first arrival to the final toast.",
    photographer: "sienna-aris",
    category: "Events",
    date: "2026-05-04",
    location: "New York, USA",
    imageCount: 482,
    cover: "hall",
    photos: ["hall", "dinner", "confetti", "tableSetting", "stage", "audience", "bouquetDark", "rings"],
  },
  {
    slug: "aurelius-and-claire",
    title: "Aurelius & Claire",
    description: "A lakeside ceremony in late summer: linen, wildflowers and an unhurried afternoon among family.",
    photographer: "sienna-aris",
    category: "Wedding",
    date: "2026-08-22",
    location: "Lake Como, Italy",
    imageCount: 316,
    cover: "kissMono",
    photos: ["kissMono", "rings", "handsField", "bouquetDark", "gazebo", "tableSetting", "balloons", "dinner"],
  },
  {
    slug: "fashion-week-aw24",
    title: "Fashion Week AW24",
    description: "Backstage and street-side through a week of autumn/winter collections — colour, texture and nerve.",
    photographer: "elena-vance",
    category: "Fashion",
    date: "2024-02-28",
    location: "Paris, France",
    imageCount: 228,
    cover: "redTeal",
    photos: ["redTeal", "tealSet", "yellowSet", "floral", "redJumper", "rack", "yellowWall", "noirPortrait"],
  },
  {
    slug: "quiet-structures",
    title: "Quiet Structures",
    description: "A study of Nordic residential architecture: timber, glass and the long blue hour.",
    photographer: "marcus-thorne",
    category: "Architecture",
    date: "2026-02-11",
    location: "Copenhagen, Denmark",
    imageCount: 96,
    cover: "house",
    photos: ["house", "whiteFacade", "glassHouse", "interior", "glassTower", "towers", "office", "avenue"],
  },
  {
    slug: "northern-light",
    title: "Northern Light",
    description: "Six weeks chasing weather across high plateaus, sea cliffs and glacial lakes.",
    photographer: "mira-castell",
    category: "Travel",
    date: "2026-09-30",
    location: "Iceland & the Canadian Rockies",
    imageCount: 144,
    cover: "clouds",
    photos: ["clouds", "moraine", "cliffs", "lakeBoat", "hiker", "forest", "desertRoad", "bridge", "paris"],
  },
  {
    slug: "faces-of-the-studio",
    title: "Faces of the Studio",
    description: "One light, one backdrop, forty sitters. A portrait series made over a single winter in East London.",
    photographer: "julian-okafor",
    category: "Portraits",
    date: "2026-01-18",
    location: "London, United Kingdom",
    imageCount: 40,
    cover: "pinkPortrait",
    photos: ["pinkPortrait", "noirPortrait", "womanRed", "manGrey", "womanCopper", "manWhite", "bluePortrait", "blueKnit", "denim"],
  },
  {
    slug: "maison-editorial",
    title: "Maison Editorial",
    description: "A spring editorial for an independent atelier, shot across three days of shifting light.",
    photographer: "elena-vance",
    category: "Editorial",
    date: "2026-04-09",
    location: "Milan, Italy",
    imageCount: 64,
    cover: "noirPortrait",
    photos: ["noirPortrait", "floral", "tealSet", "redJumper", "denimPink", "rack", "redTeal"],
  },
  {
    slug: "chromatic-studies",
    title: "Chromatic Studies",
    description: "Pigment, water and time. A limited edition series exploring colour as movement.",
    photographer: "noor-halabi",
    category: "Fine Art",
    date: "2026-06-15",
    location: "Lisbon, Portugal",
    imageCount: 24,
    cover: "ink",
    photos: ["ink", "paint", "lines", "whiteGallery", "filmCamera", "camera"],
  },
];

function toCollection(entry: ShowcaseCollection): Collection {
  const author = PHOTOGRAPHERS.find((p) => p.slug === entry.photographer)!;
  return {
    id: entry.slug,
    href: `/galleries/${entry.slug}`,
    title: entry.title,
    description: entry.description,
    photographerName: author.name,
    photographerSlug: author.slug,
    category: entry.category,
    date: entry.date,
    location: entry.location,
    imageCount: entry.imageCount,
    cover: poolImage(entry.cover, 2000),
    photos: entry.photos.map((key) => photo(key, entry.slug)),
    source: "showcase",
    visibility: "public",
  };
}

export const showcaseCollections: Collection[] = COLLECTIONS.map(toCollection);

export const showcasePhotographers: Photographer[] = PHOTOGRAPHERS.map((p) => ({
  ...p,
  id: p.slug,
  collections: COLLECTIONS.filter((c) => c.photographer === p.slug).length,
  source: "showcase" as const,
}));

export function showcasePortfolio(slug: string): Photo[] {
  const entry = PHOTOGRAPHERS.find((p) => p.slug === slug);
  return entry ? entry.portfolio.map((key) => photo(key, slug)) : [];
}

export const categoryCovers: Record<Category, string> = {
  Wedding: poolImage("rings", 1200),
  Fashion: poolImage("tealSet", 1200),
  Architecture: poolImage("glassTower", 1200),
  Portraits: poolImage("pinkPortrait", 1200),
  Travel: poolImage("moraine", 1200),
  Events: poolImage("confetti", 1200),
  Editorial: poolImage("noirPortrait", 1200),
  "Fine Art": poolImage("ink", 1200),
};

export const heroImages = {
  main: poolImage("noirPortrait", 2400),
  secondary: poolImage("whiteFacade", 900),
  tertiary: poolImage("kissMono", 900),
};

export const editorialPicks: { photo: Photo; credit: string; creditSlug: string; note: string }[] = [
  { photo: photo("clouds", "pick"), credit: "Mira Castell", creditSlug: "mira-castell", note: "Above the weather, Dolomites" },
  { photo: photo("pinkPortrait", "pick"), credit: "Julian Okafor", creditSlug: "julian-okafor", note: "Sitter no. 14" },
  { photo: photo("glassHouse", "pick"), credit: "Marcus Thorne", creditSlug: "marcus-thorne", note: "Winter residence" },
  { photo: photo("ink", "pick"), credit: "Noor Halabi", creditSlug: "noor-halabi", note: "Study in vermilion" },
  { photo: photo("tealSet", "pick"), credit: "Elena Vance", creditSlug: "elena-vance", note: "Maison, look 07" },
];
