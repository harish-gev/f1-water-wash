import type { AddonDef, Catalog, PackageDef } from "@/lib/types";

export const DEFAULT_PACKAGES: PackageDef[] = [
  {
    slug: "express-foam",
    name: "Express Foam Wash",
    tagline: "Fast, foamy, flawless.",
    description:
      "A quick exterior reset for dusty daily drivers. Snow-foam pre-soak, gentle contact wash and a streak-free dry — without blocking your whole day.",
    badge: "Most booked",
    features: {
      car: [
        "pH-neutral snow-foam pre-soak",
        "Pressure rinse + two-bucket hand wash",
        "Wheels, tyres and arches cleaned",
        "Streak-free microfiber dry",
      ],
      two_wheeler: [
        "pH-neutral snow-foam pre-soak",
        "Pressure rinse + gentle hand wash",
        "Tank, fairing, wheels and engine fins cleaned",
        "Chain wiped and microfiber dry",
      ],
    },
    prices: {
      hatchback: { price: 349, durationMinutes: 45 },
      sedan: { price: 399, durationMinutes: 45 },
      suv: { price: 449, durationMinutes: 50 },
      bike: { price: 149, durationMinutes: 30 },
      scooter: { price: 149, durationMinutes: 30 },
    },
    active: true,
    sortOrder: 1,
  },
  {
    slug: "deep-clean",
    name: "Deep Clean Wash",
    tagline: "The full inside-out clean.",
    description:
      "Our sweet-spot wash. The exterior foam wash plus wheel, cabin and trim care for a car or bike that feels properly fresh again.",
    badge: "Best value",
    features: {
      car: [
        "Everything in Express Foam Wash",
        "Wheel arch degrease + tyre dressing",
        "Cabin vacuum and dashboard wipe-down",
        "Door jambs, mats and fuel cap cleaned",
      ],
      two_wheeler: [
        "Everything in Express Foam Wash",
        "Chain degrease + chain lube",
        "Seat, console and footpeg detailing",
        "Tyre dressing and microfiber finish",
      ],
    },
    prices: {
      hatchback: { price: 549, durationMinutes: 70 },
      sedan: { price: 649, durationMinutes: 75 },
      suv: { price: 749, durationMinutes: 85 },
      bike: { price: 249, durationMinutes: 45 },
      scooter: { price: 249, durationMinutes: 45 },
    },
    active: true,
    sortOrder: 2,
  },
  {
    slug: "showroom-detail",
    name: "Showroom Detail",
    tagline: "Detail-day shine, at your door.",
    description:
      "A slow, thorough top-to-bottom detail with wax protection. Built for festival-ready finishes, road-trip returns and resale days.",
    badge: null,
    features: {
      car: [
        "Everything in Deep Clean Wash",
        "Interior sanitisation and seat shampoo",
        "High-pressure underbody rinse",
        "Hand wax + trim and tyre dressing",
      ],
      two_wheeler: [
        "Everything in Deep Clean Wash",
        "Engine bay degrease and detail",
        "Underbody and swingarm rinse",
        "Hand wax + metal polish",
      ],
    },
    prices: {
      hatchback: { price: 899, durationMinutes: 75 },
      sedan: { price: 1099, durationMinutes: 80 },
      suv: { price: 1299, durationMinutes: 90 },
      bike: { price: 399, durationMinutes: 60 },
      scooter: { price: 399, durationMinutes: 60 },
    },
    active: true,
    sortOrder: 3,
  },
];

export const DEFAULT_ADDONS: AddonDef[] = [
  {
    slug: "interior-sanitize",
    name: "Interior Sanitization",
    description:
      "Antibacterial wipe-down of the dashboard, console, door pads and seats. Cars only.",
    price: 299,
    durationMinutes: 20,
    appliesTo: "car",
    active: true,
    sortOrder: 1,
  },
  {
    slug: "underbody-rinse",
    name: "Underbody Rinse",
    description:
      "High-pressure flush of wheel arches and underbody to clear mud and road grime. Cars only.",
    price: 149,
    durationMinutes: 10,
    appliesTo: "car",
    active: true,
    sortOrder: 2,
  },
  {
    slug: "waterless-wash",
    name: "Waterless Wash",
    description:
      "Rinseless polymer wash with plush microfibers — the smart pick when there is no water tap at your parking spot.",
    price: 99,
    durationMinutes: 15,
    appliesTo: "both",
    active: true,
    sortOrder: 3,
  },
  {
    slug: "chain-lube",
    name: "Chain Lube & Polish",
    description:
      "Degrease, lubricate and wipe-down of the chain and sprockets for a quieter, smoother ride. Two-wheelers only.",
    price: 99,
    durationMinutes: 10,
    appliesTo: "two_wheeler",
    active: true,
    sortOrder: 4,
  },
];

export function cloneCatalog(catalog?: Catalog): Catalog {
  return structuredClone(
    catalog ?? { packages: DEFAULT_PACKAGES, addons: DEFAULT_ADDONS },
  );
}
