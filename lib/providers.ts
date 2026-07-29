export type RestaurantInput = {
  name: string;
  rank: number;
  score?: number;
  scoreKind?: "curated";
  listType?: "ranked" | "want";
  sourceDetails?: Array<{ owner: "curator"; listType: "ranked" | "want"; score?: number; sourceRank?: number }>;
  city?: string;
  neighborhood?: string;
  price?: number;
  cuisine?: string;
  reservationUrl?: string;
  openTableUrl?: string;
  directBookingUrl?: string;
  directBookingProvider?: string;
  bookingNote?: string;
  bookingStatus?: "network" | "alternate" | "walk_in" | "unlinked";
  resyId?: string;
  openTableId?: string;
};

export type ProviderSlot = { time: string; label: string; url: string; type?: string };
export type ProviderResult = {
  provider: "resy" | "opentable";
  matched: boolean;
  slots: ProviderSlot[];
  bookingUrl?: string;
  image?: string;
  neighborhood?: string;
  cuisine?: string;
  warning?: string;
};

const RESY_API_KEY = process.env.RESY_API_KEY;
const RESY_API = "https://api.resy.com";
const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const REQUEST_TIMEOUT_MS = 8_000;
type ResyVenue = {
  id?: { resy?: number };
  name?: string;
  url_slug?: string;
  locality?: string;
  location?: { url_slug?: string; neighborhood?: string };
  neighborhood?: string;
  type?: string;
  cuisine?: string[];
  images?: string[];
};
type ResySlot = { date?: { start?: string }; config?: { type?: string } };
type ResyFoundVenue = {
  slots?: ResySlot[];
  venue?: { url_slug?: string; type?: string; location?: { url_slug?: string; neighborhood?: string } };
};
type OpenTableAvailability = {
  url?: string;
  restaurantId?: string;
  name?: string;
  neighborhood?: string;
  slots?: Array<{
    time?: string;
    startTime?: string;
    type?: string;
  }>;
  error?: string;
};
const OPENTABLE_AVAILABILITY_ACTOR = "https://api.apify.com/v2/acts/clearpath~opentable-availability-api/run-sync-get-dataset-items";
const OPENTABLE_ACTOR_TIMEOUT_MS = 70_000;
const KNOWN_OPENTABLE_TARGETS: Record<string, string> = {
  soothr: "https://www.opentable.com/restaurant/profile/1084915",
  sappeisan: "https://www.opentable.com/r/sappeisan-new-york",
};
function normalize(value = "") {
  return value.toLowerCase().normalize("NFKD").replace(/[’']/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
}

function similarity(left: string, right: string) {
  const a = normalize(left);
  const b = normalize(right);
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.88;
  const aWords = new Set(a.split(" "));
  const bWords = new Set(b.split(" "));
  const shared = [...aWords].filter((word) => bWords.has(word)).length;
  return shared / Math.max(aWords.size, bWords.size, 1);
}

function timeLabel(value: string) {
  const [hourText, minute = "00"] = value.slice(0, 5).split(":");
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
}

function inWindow(time: string, start: string, end: string) {
  const current = time.slice(0, 5);
  return current >= start && current <= end;
}

function parseIdFromUrl(url: string | undefined, provider: "resy" | "opentable") {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (provider === "opentable") {
      return parsed.searchParams.get("rid")
        || parsed.searchParams.get("restref")
        || parsed.pathname.match(/\/(?:restaurant\/)?profile\/(\d+)/)?.[1]
        || undefined;
    }
    return parsed.searchParams.get("venue_id") || undefined;
  } catch { return undefined; }
}

function resyHeaders(json = false) {
  return {
    Authorization: `ResyAPI api_key="${RESY_API_KEY}"`,
    "X-Origin": "https://resy.com",
    Origin: "https://resy.com",
    Referer: "https://resy.com/",
    "User-Agent": USER_AGENT,
    Accept: "application/json",
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

export async function checkResy(restaurant: RestaurantInput, query: { date: string; partySize: number; city: string; startTime: string; endTime: string }): Promise<ProviderResult> {
  if (!RESY_API_KEY) {
    return {
      provider: "resy",
      matched: false,
      slots: [],
      warning: "Resy live checks are not configured.",
    };
  }
  let venue: ResyVenue | null = null;
  const givenId = restaurant.resyId || parseIdFromUrl(restaurant.reservationUrl, "resy");
  if (givenId) {
    const detailResponse = await fetch(`${RESY_API}/3/venue?id=${encodeURIComponent(givenId)}`, { headers: resyHeaders(), cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (detailResponse.ok) {
      const detail = await detailResponse.json() as ResyVenue;
      venue = {
        id: { resy: Number(givenId) },
        name: detail.name || restaurant.name,
        url_slug: detail.url_slug,
        location: detail.location,
        neighborhood: detail.location?.neighborhood,
        cuisine: detail.type ? [detail.type] : [],
        images: detail.images,
      };
    }
  }

  if (!venue) {
    const response = await fetch(`${RESY_API}/3/venuesearch/search`, {
      method: "POST",
      headers: resyHeaders(true),
      body: JSON.stringify({ query: `${restaurant.name} ${restaurant.city || query.city}`.trim(), per_page: 8, geo: { latitude: 40.7128, longitude: -74.006 } }),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Resy search returned ${response.status}`);
    const data = await response.json() as { search?: { hits?: ResyVenue[] } };
    const hits = data?.search?.hits || [];
    const requestedNeighborhood = normalize(restaurant.neighborhood);
    const match = hits
      .map((hit) => {
        const nameScore = similarity(restaurant.name, hit.name || "");
        const hitNeighborhood = normalize(hit.location?.neighborhood || hit.neighborhood);
        const neighborhoodMatches = !requestedNeighborhood || !hitNeighborhood
          || requestedNeighborhood.includes(hitNeighborhood)
          || hitNeighborhood.includes(requestedNeighborhood);
        return {
          hit,
          nameScore,
          neighborhoodMatches,
          score: nameScore
            + (normalize(hit.locality).includes(normalize(restaurant.city || query.city)) ? 0.08 : 0)
            + (neighborhoodMatches ? 0.08 : -0.2),
        };
      })
      .sort((a, b) => b.score - a.score)[0];
    if (!match || match.nameScore < 0.86 || !match.neighborhoodMatches) return { provider: "resy", matched: false, slots: [] };
    venue = match.hit;
  }

  const id = venue?.id?.resy || givenId;
  if (!id) return { provider: "resy", matched: false, slots: [] };
  const findResponse = await fetch(`${RESY_API}/4/find`, {
    method: "POST",
    headers: resyHeaders(true),
    // Omitting the start-time anchor returns the venue's full-day inventory.
    // Resy otherwise narrows results to a short window around that time.
    body: JSON.stringify({ lat: 0, long: 0, day: query.date, party_size: query.partySize, venue_id: Number(id) }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!findResponse.ok) throw new Error(`Resy availability returned ${findResponse.status}`);
  const data = await findResponse.json() as { results?: { venues?: ResyFoundVenue[] } };
  const foundVenue = data?.results?.venues?.[0];
  const citySlug = venue.location?.url_slug || foundVenue?.venue?.location?.url_slug || "new-york-ny";
  const venueSlug = venue.url_slug || foundVenue?.venue?.url_slug || normalize(restaurant.name).replace(/ /g, "-");
  const bookingUrl = `https://resy.com/cities/${citySlug}/venues/${venueSlug}?date=${query.date}&seats=${query.partySize}`;
  const slots: ProviderSlot[] = (foundVenue?.slots || [])
    .map((slot) => ({ time: String(slot?.date?.start || "").slice(11, 16), type: slot?.config?.type }))
    .filter((slot) => slot.time && inWindow(slot.time, query.startTime, query.endTime))
    .filter((slot, index, all) => all.findIndex((other) => other.time === slot.time && other.type === slot.type) === index)
    .map((slot) => ({ ...slot, label: timeLabel(slot.time), url: bookingUrl }));

  return {
    provider: "resy",
    matched: true,
    slots,
    bookingUrl,
    image: venue.images?.[0],
    neighborhood: venue.neighborhood || foundVenue?.venue?.location?.neighborhood,
    cuisine: venue.cuisine?.[0] || foundVenue?.venue?.type,
  };
}

function openTableFallbackUrl(restaurant: RestaurantInput, query: { date: string; partySize: number; startTime: string }) {
  return `https://www.opentable.com/s?${new URLSearchParams({ term: restaurant.name, covers: String(query.partySize), dateTime: `${query.date}T${query.startTime}:00` }).toString()}`;
}

function openTableTarget(restaurant: RestaurantInput) {
  const givenId = restaurant.openTableId || parseIdFromUrl(restaurant.reservationUrl, "opentable");
  if (givenId) return `https://www.opentable.com/restaurant/profile/${encodeURIComponent(givenId)}`;
  if (restaurant.openTableUrl?.includes("opentable.com/")) return restaurant.openTableUrl;
  if (restaurant.reservationUrl?.includes("opentable.com/")) return restaurant.reservationUrl;
  return KNOWN_OPENTABLE_TARGETS[normalize(restaurant.name)];
}

function openTableBookingUrl(target: string, restaurant: RestaurantInput, query: { date: string; partySize: number }, time: string) {
  const venueId = restaurant.openTableId || parseIdFromUrl(target, "opentable");
  if (venueId) {
    return `https://www.opentable.com/restref/client/?${new URLSearchParams({ rid: venueId, restref: venueId, partySize: String(query.partySize), dateTime: `${query.date}T${time}:00` }).toString()}`;
  }
  const bookingUrl = new URL(target);
  bookingUrl.searchParams.set("dateTime", `${query.date}T${time}:00`);
  bookingUrl.searchParams.set("covers", String(query.partySize));
  return bookingUrl.toString();
}

function chunk<T>(items: T[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
}

export async function checkOpenTableBatch(restaurants: RestaurantInput[], query: { date: string; partySize: number; city: string; startTime: string; endTime: string }): Promise<ProviderResult[]> {
  const apiToken = process.env.APIFY_API_TOKEN;
  const targets = restaurants.map((restaurant) => openTableTarget(restaurant));
  const results = restaurants.map((restaurant): ProviderResult => ({
    provider: "opentable",
    matched: false,
    slots: [],
    bookingUrl: openTableFallbackUrl(restaurant, query),
    warning: apiToken ? "This restaurant is not linked to an OpenTable listing yet." : "OpenTable live checks are not configured.",
  }));

  if (!apiToken) return results;
  const linked = restaurants
    .map((restaurant, index) => ({ restaurant, index, target: targets[index] }))
    .filter((entry): entry is { restaurant: RestaurantInput; index: number; target: string } => Boolean(entry.target));
  if (!linked.length) return results;

  const batches = chunk(linked, 10);
  await Promise.all(batches.map(async (batch) => {
    try {
      const endpoint = new URL(OPENTABLE_AVAILABILITY_ACTOR);
      endpoint.searchParams.set("timeout", "60");
      // The actor's 30-day pass costs $29. A $1 ceiling lets the free trial run
      // while guaranteeing that a paid pass cannot be activated automatically.
      endpoint.searchParams.set("maxTotalChargeUsd", "1");
      endpoint.searchParams.set("clean", "true");
      endpoint.searchParams.set("format", "json");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ startUrls: batch.map((entry) => ({ url: entry.target })), date: query.date, partySize: query.partySize }),
        cache: "no-store",
        signal: AbortSignal.timeout(OPENTABLE_ACTOR_TIMEOUT_MS),
      });
      if (!response.ok) {
        const warning = response.status === 402 || response.status === 403
          ? "OpenTable paid access is paused; no pass was purchased."
          : `OpenTable availability returned ${response.status}.`;
        batch.forEach((entry) => { results[entry.index] = { ...results[entry.index], warning }; });
        return;
      }
      const availability = await response.json() as OpenTableAvailability[];
      batch.forEach((entry, batchIndex) => {
        const item = availability[batchIndex];
        if (!item || item.error) {
          results[entry.index] = { ...results[entry.index], warning: item?.error || "OpenTable did not return this restaurant." };
          return;
        }
        const slots: ProviderSlot[] = (item.slots || [])
          .map((slot) => {
            const value = slot.startTime || slot.time || "";
            const time = value.includes("T") ? value.slice(11, 16) : value.slice(0, 5);
            return { time, label: timeLabel(time), url: openTableBookingUrl(entry.target, entry.restaurant, query, time), type: slot.type };
          })
          .filter((slot) => /^\d{2}:\d{2}$/.test(slot.time) && inWindow(slot.time, query.startTime, query.endTime))
          .filter((slot, index, all) => all.findIndex((other) => other.time === slot.time && other.type === slot.type) === index);
        results[entry.index] = {
          provider: "opentable",
          matched: true,
          slots,
          bookingUrl: slots[0]?.url || openTableBookingUrl(entry.target, entry.restaurant, query, query.startTime),
          neighborhood: item.neighborhood || entry.restaurant.neighborhood,
        };
      });
    } catch (error) {
      const warning = error instanceof Error ? error.message : "OpenTable could not be checked right now.";
      batch.forEach((entry) => { results[entry.index] = { ...results[entry.index], warning }; });
    }
  }));
  return results;
}
