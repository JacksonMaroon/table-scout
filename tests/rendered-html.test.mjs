import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

process.env.RESY_API_KEY = "test-key";

async function render(pathname = "/", init) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request(`http://localhost${pathname}`, init || { headers: { accept: "text/html" } }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
}

test("server-renders the Table Scout product", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>Table Scout<\/title>/i);
  assert.match(html, /Your taste/);
  assert.match(html, /Import list/);
  assert.match(html, /Find tables/);
  assert.match(html, /Watch for openings/);
  assert.match(html, /Read-only search/);
  assert.match(html, /<input[^>]+id="city"[^>]+value="New York"/i);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("keeps booking read-only in source", async () => {
  const [page, client, providers, reservationRoute] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/reservation-scout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/providers.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/reservations/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(page, /ReservationScout/);
  assert.match(client, /never holds, books, or submits/i);
  assert.match(client, /Notification\.requestPermission/);
  assert.match(client, /5 \* 60 \* 1000/);
  assert.match(client, /table-scout-watch-seen/);
  assert.doesNotMatch(client, /setCity\(parsed\[0\]/);
  assert.match(client, /timeZone: "America\/New_York"/);
  assert.match(client, /useState\(nycToday\)/);
  assert.match(client, /useState\("17:00"\)/);
  assert.match(client, /useState\("24:00"\)/);
  assert.match(client, /Scanning all/);
  assert.doesNotMatch(client, /Up to 20/);
  assert.match(reservationRoute, /body\.endTime \|\| "24:00"/);
  assert.doesNotMatch(reservationRoute, /\.slice\(0, 20\)/);
  assert.match(providers, /\/4\/find/);
  assert.doesNotMatch(providers, /time_filter/);
  assert.match(providers, /inWindow\(slot\.time, query\.startTime, query\.endTime\)/);
  assert.match(providers, /APIFY_API_TOKEN/);
  assert.match(providers, /clearpath~opentable-availability-api/);
  assert.match(providers, /run-sync-get-dataset-items/);
  assert.match(providers, /maxTotalChargeUsd/);
  assert.match(providers, /paid pass cannot be activated automatically/i);
  assert.doesNotMatch(providers, /business-res-availability|beliAuthedFetch/);
  assert.doesNotMatch(providers, /\/dapi\/fe\/gql|RestaurantMultiDayAvailability/);
  assert.doesNotMatch(providers, /\/book|slot_locks|confirm.*reservation/i);
});

test("serves the extracted 8.0+ want-to-try list without collapsing distinct restaurants", async () => {
  const response = await render("/api/restaurants");
  assert.equal(response.status, 200);
  const data = await response.json();
  const scoredWant = data.restaurants.filter((restaurant) =>
    restaurant.sourceDetails?.some((source) => source.owner === "curator" && source.listType === "want" && Number(source.score) >= 8),
  );
  assert.equal(scoredWant.length, 364);
  assert.equal(data.restaurants.filter((restaurant) => restaurant.name === "Thai Diner").length, 1);
  assert.deepEqual(data.restaurants.filter((restaurant) => restaurant.name === "Raku").map((restaurant) => restaurant.score), [10, 9.6]);
  assert.equal(data.restaurants.find((restaurant) => restaurant.name === "Jus")?.score, 8);
  assert.equal(data.restaurants.filter((restaurant) => ["골목길포차", "한국회관", "다북정"].includes(restaurant.name)).length, 3);
  const nycWant = data.restaurants.filter((restaurant) =>
    restaurant.city?.toLowerCase().includes("new york")
    && Number(restaurant.score || 0) >= 8
    && restaurant.sourceDetails?.some((source) => source.owner === "curator" && source.listType === "want")
  );
  assert.equal(nycWant.length, 217);
  assert.equal(nycWant.filter((restaurant) => restaurant.resyId).length, 108);
  assert.equal(nycWant.filter((restaurant) => restaurant.openTableUrl).length, 26);
  assert.equal(nycWant.filter((restaurant) => restaurant.bookingStatus === "alternate").length, 19);
  assert.equal(nycWant.filter((restaurant) => restaurant.bookingStatus === "walk_in").length, 3);
  assert.equal(nycWant.filter((restaurant) => restaurant.bookingStatus === "unlinked").length, 67);
  assert.equal(data.restaurants.find((restaurant) => restaurant.name === "Don Angie")?.openTableUrl, "https://www.opentable.com/r/don-angie-new-york");
  assert.equal(data.restaurants.find((restaurant) => restaurant.name === "Junoon")?.openTableUrl, undefined);
  assert.equal(data.restaurants.find((restaurant) => restaurant.name === "Junoon")?.resyId, "73231");
  assert.equal(data.restaurants.find((restaurant) => restaurant.name === "The Corner Store")?.directBookingProvider, "DoorDash Reservations");
  assert.equal(data.restaurants.find((restaurant) => restaurant.name === "SUGARFISH")?.bookingStatus, "walk_in");

  const scanResponse = await render("/api/reservations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      restaurants: nycWant,
      date: "2026-07-25",
      partySize: 2,
      city: "New York",
      startTime: "17:00",
      endTime: "24:00",
      providers: [],
    }),
  });
  assert.equal(scanResponse.status, 200);
  const scanData = await scanResponse.json();
  assert.equal(scanData.searchedCount, 217);
  assert.equal(scanData.results.length, 217);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes("/3/venue")) {
      return Response.json({
        name: "Window Test",
        url_slug: "window-test",
        location: { url_slug: "new-york-ny", neighborhood: "Test Village" },
      });
    }
    if (url.includes("/4/find")) {
      const requestBody = JSON.parse(String(init?.body || "{}"));
      assert.equal("time_filter" in requestBody, false);
      return Response.json({
        results: {
          venues: [{
            venue: { url_slug: "window-test", location: { url_slug: "new-york-ny", neighborhood: "Test Village" } },
            slots: [
              { date: { start: "2026-07-25 18:00:00" }, config: { type: "Dining Room" } },
              { date: { start: "2026-07-25 23:00:00" }, config: { type: "Dining Room" } },
            ],
          }],
        },
      });
    }
    return originalFetch(input, init);
  };
  try {
    const windowResponse = await render("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurants: [{ name: "Window Test", rank: 1, city: "New York", resyId: "123", bookingStatus: "network" }],
        date: "2026-07-25",
        partySize: 2,
        city: "New York",
        startTime: "18:00",
        endTime: "24:00",
        providers: ["resy"],
      }),
    });
    assert.equal(windowResponse.status, 200);
    const windowData = await windowResponse.json();
    assert.deepEqual(windowData.results[0].sources[0].slots.map((slot) => slot.time), ["18:00", "23:00"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
