import { curatedRestaurants } from "../../../data/curated-restaurants-8plus";
import reservationLinksNyc from "../../../data/reservation-links-nyc.json";

export const dynamic = "force-dynamic";

type ReservationLink = {
  name: string;
  neighborhood: string;
  resyId?: string;
  openTableUrl?: string;
  provider?: string;
  url?: string;
  note?: string;
  status?: string;
};

function normalizedName(name = "") {
  const normalized = name.toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");
  const aliases: Record<string, string> = {
    pranakhon: "pranakorn",
    jiangskitchenjianghuhalalchinesefood: "jiangskitchen",
    kazunori: "kazunori",
  };
  return aliases[normalized] || normalized;
}

function normalizedPlace(value = "") {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function normalizedNeighborhood(value = "") {
  return value
    .toLowerCase()
    .replace(/\b(new york|manhattan|brooklyn|queens|san francisco|philadelphia|california|pennsylvania|ca|pa)\b/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

const verifiedResyLinks = reservationLinksNyc.resy as ReservationLink[];
const verifiedOpenTableLinks = reservationLinksNyc.opentable as ReservationLink[];
const alternateBookingLinks = reservationLinksNyc.alternates as ReservationLink[];
const bookingGuidance = reservationLinksNyc.guidance as ReservationLink[];

function matchingLink(links: ReservationLink[], name: string, neighborhood = "") {
  const candidates = links.filter((link) => normalizedName(link.name) === normalizedName(name));
  const exactNeighborhood = candidates.find((link) =>
    normalizedNeighborhood(link.neighborhood) === normalizedNeighborhood(neighborhood)
  );
  return exactNeighborhood || (candidates.length === 1 ? candidates[0] : undefined);
}

function verifiedReservationData(name: string, city: string, neighborhood = "") {
  if (!normalizedPlace(city).includes("newyork")) return {};
  const resy = matchingLink(verifiedResyLinks, name, neighborhood);
  const openTable = matchingLink(verifiedOpenTableLinks, name, neighborhood);
  const alternate = matchingLink(alternateBookingLinks, name, neighborhood);
  const guidance = matchingLink(bookingGuidance, name, neighborhood);
  return {
    ...(resy?.resyId ? { resyId: resy.resyId } : {}),
    ...(openTable?.openTableUrl ? { openTableUrl: openTable.openTableUrl } : {}),
    ...(alternate?.url ? {
      directBookingUrl: alternate.url,
      directBookingProvider: alternate.provider,
      bookingNote: alternate.note,
    } : guidance?.url ? {
      directBookingUrl: guidance.url,
      bookingNote: guidance.note,
    } : {}),
    bookingStatus: resy || openTable ? "network" as const
      : alternate ? "alternate" as const
        : guidance?.status === "walk_in" ? "walk_in" as const
          : "unlinked" as const,
  };
}

export async function GET() {
  const restaurants = curatedRestaurants.map((restaurant, index) => ({
    ...restaurant,
    rank: index + 1,
    scoreKind: "curated" as const,
    listType: "want" as const,
    sourceDetails: [{ owner: "curator" as const, listType: "want" as const, score: restaurant.score }],
    cuisine: restaurant.cuisine || "",
    ...verifiedReservationData(restaurant.name, restaurant.city, restaurant.neighborhood),
  }));

  return Response.json({
    restaurants,
    syncedAt: new Date().toISOString(),
    source: "bundled-curated-dataset",
    counts: { curated: restaurants.length },
  });
}
