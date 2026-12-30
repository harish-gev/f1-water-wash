import type { VehicleGroup, VehicleType } from "@/lib/types";

export interface VehicleMeta {
  type: VehicleType;
  label: string;
  group: VehicleGroup;
  groupLabel: string;
  hint: string;
  shortHint: string;
}

export const VEHICLES: Record<VehicleType, VehicleMeta> = {
  hatchback: {
    type: "hatchback",
    label: "Hatchback",
    group: "car",
    groupLabel: "Car",
    hint: "Mini & compact hatchbacks",
    shortHint: "i10, Swift, Baleno & similar",
  },
  sedan: {
    type: "sedan",
    label: "Sedan",
    group: "car",
    groupLabel: "Car",
    hint: "Sedans & compact sedans",
    shortHint: "City, Verna, Ciaz & similar",
  },
  suv: {
    type: "suv",
    label: "SUV",
    group: "car",
    groupLabel: "Car",
    hint: "SUVs, MUVs & crossovers",
    shortHint: "Creta, Seltos, Innova & similar",
  },
  bike: {
    type: "bike",
    label: "Bike",
    group: "two_wheeler",
    groupLabel: "Two-Wheeler",
    hint: "Motorcycles & sport bikes",
    shortHint: "Splendor, Pulsar, R15 & similar",
  },
  scooter: {
    type: "scooter",
    label: "Scooter",
    group: "two_wheeler",
    groupLabel: "Two-Wheeler",
    hint: "Scooters & electric scooters",
    shortHint: "Activa, Jupiter, iQube & similar",
  },
};

export const VEHICLE_GROUPS: Array<{
  group: VehicleGroup;
  label: string;
  types: VehicleType[];
}> = [
  { group: "car", label: "Cars", types: ["hatchback", "sedan", "suv"] },
  { group: "two_wheeler", label: "Two-Wheelers", types: ["bike", "scooter"] },
];

export function groupForVehicle(type: VehicleType): VehicleGroup {
  return VEHICLES[type].group;
}
