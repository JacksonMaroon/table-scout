import { checkOpenTableBatch, checkResy, type ProviderResult, type RestaurantInput } from "../../../lib/providers";

export const dynamic = "force-dynamic";

type SearchBody = {
  restaurants?: RestaurantInput[];
  date?: string;
  partySize?: number;
  city?: string;
  startTime?: string;
  endTime?: string;
  maxPrice?: number;
  providers?: Array<"resy" | "opentable">;
};

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
}

function cityMatches(value: string | undefined, query: string) {
  const city = String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const target = query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (!target) return true;
  if (!city) return false;
  if (["nyc", "new york", "new york ny"].includes(target)) return city.includes("new york");
  return city.includes(target) || target.includes(city);
}

async function mapWithConcurrency<T, U>(items: T[], concurrency: number, mapper: (item: T) => Promise<U>) {
  const results = new Array<U>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await mapper(items[index]);
    }
  }));
  return results;
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as SearchBody;
    const rankedRestaurants = (body.restaurants || []).filter((restaurant) => restaurant?.name && Number.isFinite(Number(restaurant.rank)));
    const date = body.date || "";
    const partySize = Number(body.partySize || 2);
    const startTime = body.startTime || "17:00";
    const endTime = body.endTime || "24:00";
    const maxPrice = Number(body.maxPrice || 0);
    const providers = (body.providers || ["resy", "opentable"]).filter((provider) => provider === "resy" || provider === "opentable");

    if (!rankedRestaurants.length) return Response.json({ error: "Add at least one saved restaurant." }, { status: 400 });
    if (!validDate(date)) return Response.json({ error: "Choose a valid reservation date." }, { status: 400 });
    if (partySize < 1 || partySize > 20) return Response.json({ error: "Party size must be between 1 and 20." }, { status: 400 });
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime) || startTime > endTime) return Response.json({ error: "Choose a valid time window." }, { status: 400 });

    const query = { date, partySize, city: String(body.city || ""), startTime, endTime };
    const restaurants = rankedRestaurants
      .filter((restaurant) => cityMatches(restaurant.city, query.city))
      .filter((restaurant) => !maxPrice || (Number(restaurant.price) > 0 && Number(restaurant.price) <= maxPrice));
    if (!restaurants.length) return Response.json({ error: `No saved restaurants match ${query.city || "that city"}.` }, { status: 400 });
    const [resyResults, openTableResults] = await Promise.all([
      providers.includes("resy")
        ? mapWithConcurrency(restaurants, 8, async (restaurant): Promise<ProviderResult> => {
          const hasKnownBookingStatus = Boolean(restaurant.bookingStatus);
          const hasResyTarget = Boolean(restaurant.resyId || restaurant.reservationUrl?.includes("resy.com/"));
          if (hasKnownBookingStatus && !hasResyTarget) return { provider: "resy", matched: false, slots: [] };
          return checkResy(restaurant, query).catch(() => ({ provider: "resy", matched: false, slots: [], warning: "Resy could not be checked right now." }));
        })
        : Promise.resolve([]),
      providers.includes("opentable") ? checkOpenTableBatch(restaurants, query) : Promise.resolve([]),
    ]);
    const results = restaurants.map((restaurant, restaurantIndex) => {
      const sources = providers.map((provider): ProviderResult => provider === "resy" ? resyResults[restaurantIndex] : openTableResults[restaurantIndex]);
      const matched = sources.filter((source) => source.matched || source.bookingUrl);
      const primary = matched.find((source) => source.image) || matched[0];
      return {
        ...restaurant,
        image: primary?.image,
        neighborhood: primary?.neighborhood,
        cuisine: restaurant.cuisine || primary?.cuisine,
        sources: matched,
        available: matched.some((source) => source.slots.length > 0),
      };
    });

    return Response.json({
      results: results.sort((a, b) => a.rank - b.rank),
      searchedCount: restaurants.length,
      checkedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The availability scan failed." }, { status: 500 });
  }
}
