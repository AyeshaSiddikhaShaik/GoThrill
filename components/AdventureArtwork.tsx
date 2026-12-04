import { useEffect, useState } from "react";
import { presetAdventurePrices } from "@/lib/experience";

export type AdventureActivity = {
  id: string;
  title: string;
  location: string;
  region: "Water" | "Air" | "Trail";
  description: string;
  artwork: string;
  duration: string;
  pricePerPerson: number;
  aliases: string[];
};

export const adventureActivities: AdventureActivity[] = [
  {
    id: "river-rafting",
    title: "River Rafting",
    location: "Rishikesh, Uttarakhand",
    region: "Water",
    description: "Ride the whitewater through the Himalayan foothills.",
    artwork: "/art/river-rafting.jpeg",
    duration: "2–3 hours",
    pricePerPerson: presetAdventurePrices["river rafting"],
    aliases: ["river rafting", "rafting", "river raft"]
  },
  {
    id: "bungee-jumping",
    title: "Bungee Jumping",
    location: "Shivpuri / Mohan Chatti, Rishikesh",
    region: "Air",
    description: "Step off the platform into a deep mountain valley.",
    artwork: "/art/bungee-jumping.jpeg",
    duration: "2–3 hours",
    pricePerPerson: presetAdventurePrices["bungee jumping"],
    aliases: ["bungee"]
  },
  {
    id: "ziplining",
    title: "Ziplining",
    location: "Neemrana / Jodhpur, Rajasthan",
    region: "Air",
    description: "Glide above rugged ridgelines and open desert country.",
    artwork: "/art/ziplining.png",
    duration: "1–2 hours",
    pricePerPerson: presetAdventurePrices.ziplining,
    aliases: ["ziplining", "zip line", "zipline"]
  },
  {
    id: "scuba-diving",
    title: "Scuba Diving",
    location: "Havelock Island (Swaraj Dweep), Andaman",
    region: "Water",
    description: "Explore the color and quiet beneath the island shallows.",
    artwork: "/art/scuba-diving.png",
    duration: "2–3 hours",
    pricePerPerson: presetAdventurePrices["scuba diving"],
    aliases: ["scuba diving", "scuba"]
  },
  {
    id: "paragliding",
    title: "Paragliding",
    location: "Bir Billing, Himachal Pradesh",
    region: "Air",
    description: "Catch the thermals above pine forests and green valleys.",
    artwork: "/art/paragliding.png",
    duration: "2–3 hours",
    pricePerPerson: presetAdventurePrices.paragliding,
    aliases: ["paragliding"]
  },
  {
    id: "atv-ride",
    title: "ATV Ride",
    location: "Coorg (Kodagu), Karnataka",
    region: "Trail",
    description: "Take the forest track on four wheels.",
    artwork: "/art/atv-ride.png",
    duration: "About 1 hour",
    pricePerPerson: presetAdventurePrices["atv ride"],
    aliases: ["atv", "all terrain"]
  },
  {
    id: "tandem-skydiving",
    title: "Tandem Skydiving",
    location: "Mysuru, Karnataka",
    region: "Air",
    description: "Share a freefall view over the Deccan plateau.",
    artwork: "/art/tandem-skydiving.jpg",
    duration: "3–4 hours",
    pricePerPerson: presetAdventurePrices["tandem skydiving"],
    aliases: ["tandem skydiving", "skydiving"]
  },
  {
    id: "cliff-canyoning",
    title: "Cliff Jumping & Canyoning",
    location: "Kolad, Maharashtra",
    region: "Water",
    description: "Follow the water through a dramatic rocky gorge.",
    artwork: "/art/cliff-jumping.jpeg",
    duration: "4–6 hours",
    pricePerPerson: presetAdventurePrices["cliff jumping"],
    aliases: ["cliff jumping", "cliff jump", "canyoning"]
  },
  {
    id: "sea-kayaking",
    title: "Sea Kayaking",
    location: "Gokarna, Karnataka",
    region: "Water",
    description: "Paddle the coast between sea stacks and quiet coves.",
    artwork: "/art/sea-kayaking.png",
    duration: "2–3 hours",
    pricePerPerson: presetAdventurePrices["sea kayaking"],
    aliases: ["sea kayaking", "kayaking"]
  },
  {
    id: "ridge-trek",
    title: "High-Altitude Ridge Trek",
    location: "Manali, Himachal Pradesh",
    region: "Trail",
    description: "Walk a high trail beneath the snowline and open sky.",
    artwork: "/art/ridge-trek.png",
    duration: "1–2 days",
    pricePerPerson: presetAdventurePrices["ridge trek"],
    aliases: ["ridge trek", "high-altitude", "trek"]
  }
];

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function findAdventure(
  title: string,
  category = ""
): AdventureActivity | undefined {
  const value = ` ${normalize(`${title} ${category}`)} `;
  return adventureActivities.find((activity) =>
    activity.aliases.some((alias) => value.includes(` ${normalize(alias)} `))
  );
}

export function matchesAdventureLocation(
  activity: AdventureActivity,
  city: string,
  venue = ""
): boolean {
  const expectedLocations = normalize(activity.location).split(" ").filter(
    (part) => part.length > 3
  );
  const eventLocation = normalize(`${city} ${venue}`);
  return expectedLocations.some((part) => eventLocation.includes(part));
}

export function artworkForAdventure(title: string, category = ""): string {
  const match = findAdventure(title, category);
  if (match) return match.artwork;
  return "/art/adventure-explore.svg";
}

export function formatRupees(amount: number): string {
  return `₹${new Intl.NumberFormat("en-IN").format(amount)}`;
}

export function displayAdventureVenue(venue: string): string {
  return venue.trim().toLowerCase() === "veil studio"
    ? "Venue details not listed"
    : venue;
}

export function AdventureArtwork({
  title,
  category = "",
  className = ""
}: {
  title: string;
  category?: string;
  className?: string;
}) {
  const src = artworkForAdventure(title, category);
  const [imageSrc, setImageSrc] = useState<string | null>(src);

  useEffect(() => {
    setImageSrc(src);
  }, [src]);

  return (
    <div
      className={["adventure-art", className].filter(Boolean).join(" ")}
      role="img"
      aria-label={`${title} adventure artwork`}
    >
      {imageSrc && (
        <img
          src={imageSrc}
          alt=""
          className="object-cover"
          draggable={false}
          onError={() =>
            setImageSrc((current) =>
              current === "/art/adventure-explore.svg" ? null : "/art/adventure-explore.svg"
            )
          }
        />
      )}
      <span className="adventure-art-shade" aria-hidden="true" />
    </div>
  );
}
