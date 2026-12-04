export type Experience = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  total_capacity: number;
  available_seats: number;
  price_inr?: number | null;
  starts_at: string;
};

export const presetAdventurePrices: Readonly<Record<string, number>> = {
  "river rafting": 1000,
  "bungee jumping": 3550,
  ziplining: 1600,
  "scuba diving": 3500,
  paragliding: 3000,
  "atv ride": 499,
  "tandem skydiving": 35000,
  "cliff jumping": 1099,
  canyoning: 1099,
  "sea kayaking": 599,
  "ridge trek": 9000
};

const adventureArtwork: Array<[string, string]> = [
  ["river rafting", "/art/river-rafting.jpeg"],
  ["bungee jumping", "/art/bungee-jumping.jpeg"],
  ["ziplining", "/art/ziplining.png"],
  ["scuba diving", "/art/scuba-diving.png"],
  ["paragliding", "/art/paragliding.png"],
  ["atv ride", "/art/atv-ride.png"],
  ["tandem skydiving", "/art/tandem-skydiving.jpg"],
  ["cliff jumping", "/art/cliff-jumping.jpeg"],
  ["canyoning", "/art/cliff-jumping.jpeg"],
  ["sea kayaking", "/art/sea-kayaking.png"],
  ["ridge trek", "/art/ridge-trek.png"]
];

const retiredDemoTitles = new Set([
  "submerged light cathedral",
  "mirror horizon chamber",
  "bioluminescent tide vault",
  "zero-gravity sound pavilion",
  "prismatic fog sanctuary",
  "obsidian sky observatory"
]);

export function artworkFor(title: string): string {
  const normalizedTitle = title.trim().toLowerCase();
  return adventureArtwork.find(([name]) => normalizedTitle.includes(name))?.[1] ??
    "/art/adventure-explore.svg";
}

export function isRetiredDemoExperience(title: string): boolean {
  return retiredDemoTitles.has(title.trim().toLowerCase());
}

export function priceForExperience(
  experience: Pick<Experience, "title" | "category" | "price_inr">
): number | undefined {
  if (experience.price_inr !== null && experience.price_inr !== undefined) {
    return experience.price_inr;
  }

  const normalized = `${experience.title} ${experience.category}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const preset = Object.entries(presetAdventurePrices).find(([name]) =>
    normalized.includes(name)
  );
  return preset?.[1];
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(value));
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short"
  }).format(new Date(value));
}
