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
  starts_at: string;
};

const demoArtwork = [
  "Submerged Light Cathedral",
  "Mirror Horizon Chamber",
  "Bioluminescent Tide Vault",
  "Zero-Gravity Sound Pavilion",
  "Prismatic Fog Sanctuary",
  "Obsidian Sky Observatory"
];

export function artworkFor(title: string): string {
  const index = demoArtwork.indexOf(title);
  if (index >= 0) return `/art/veil-${index + 1}.svg`;

  const hash = Array.from(title).reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    7
  );
  return `/art/veil-${(hash % 6) + 1}.svg`;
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
