import type {
  AddonAppliesTo,
  AddonDef,
  AddonSnapshot,
  Catalog,
  PackageDef,
  Quote,
  VehicleGroup,
  VehicleType,
} from "@/lib/types";
import { groupForVehicle } from "@/lib/vehicles";

type PackageWithPrice = PackageDef & { price: number; durationMinutes: number };

export function addonApplies(addon: AddonDef, group: VehicleGroup): boolean {
  return addon.appliesTo === "both" || addon.appliesTo === group;
}

export function normalizeAddonSlugs(
  catalog: Catalog,
  group: VehicleGroup,
  slugs: string[],
): string[] {
  const valid = new Map(
    catalog.addons
      .filter((a) => addonApplies(a, group))
      .map((a) => [a.slug, a] as const),
  );
  return Array.from(new Set(slugs)).filter((slug) => valid.has(slug));
}

/** Price + duration preview used by the UI. The server never trusts these numbers. */
export function getQuote(
  catalog: Catalog,
  vehicleType: VehicleType,
  packageSlug: string,
  addonSlugs: string[] = [],
): Quote | null {
  const pkg = catalog.packages.find(
    (p) => p.slug === packageSlug && p.active,
  );
  if (!pkg) return null;
  const priceInfo = pkg.prices[vehicleType];
  if (!priceInfo) return null;

  const group = groupForVehicle(vehicleType);
  const validAddons = new Map<string, AddonDef>();
  for (const addon of catalog.addons) {
    if (addon.active && addonApplies(addon, group)) {
      validAddons.set(addon.slug, addon);
    }
  }

  const chosen: AddonSnapshot[] = [];
  for (const slug of Array.from(new Set(addonSlugs))) {
    const addon = validAddons.get(slug);
    if (!addon) continue;
    chosen.push({
      slug: addon.slug,
      name: addon.name,
      price: addon.price,
      durationMinutes: addon.durationMinutes,
    });
  }
  chosen.sort(
    (a, b) =>
      (catalog.addons.find((x) => x.slug === a.slug)?.sortOrder ?? 0) -
      (catalog.addons.find((x) => x.slug === b.slug)?.sortOrder ?? 0),
  );

  const addonTotal = chosen.reduce((sum, a) => sum + a.price, 0);
  const addonMinutes = chosen.reduce((sum, a) => sum + a.durationMinutes, 0);

  return {
    vehicleType,
    packageSlug: pkg.slug,
    packageName: pkg.name,
    packagePrice: priceInfo.price,
    addons: chosen,
    addonTotal,
    total: priceInfo.price + addonTotal,
    durationMinutes: priceInfo.durationMinutes + addonMinutes,
  };
}

export function addonsForGroup(catalog: Catalog, group: VehicleGroup): AddonDef[] {
  return catalog.addons
    .filter((a) => a.active && addonApplies(a, group))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function packagesWithPrice(
  catalog: Catalog,
  vehicleType: VehicleType,
): PackageWithPrice[] {
  return catalog.packages
    .filter((p) => p.active && p.prices[vehicleType])
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => ({
      ...p,
      price: p.prices[vehicleType]!.price,
      durationMinutes: p.prices[vehicleType]!.durationMinutes,
    }));
}

export function startingPrice(
  catalog: Catalog,
  group?: VehicleGroup,
): number | null {
  let min: number | null = null;
  for (const pkg of catalog.packages) {
    if (!pkg.active) continue;
    for (const [type, info] of Object.entries(pkg.prices)) {
      if (!info) continue;
      if (group && groupForVehicle(type as VehicleType) !== group) continue;
      if (min === null || info.price < min) min = info.price;
    }
  }
  return min;
}

export function appliesToLabel(appliesTo: AddonAppliesTo): string {
  if (appliesTo === "car") return "Cars only";
  if (appliesTo === "two_wheeler") return "Two-wheelers only";
  return "Cars & two-wheelers";
}
