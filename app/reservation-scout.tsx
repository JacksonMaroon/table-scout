"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Restaurant = {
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

type Slot = { time: string; label: string; url: string; type?: string };
type Source = {
  provider: "resy" | "opentable";
  matched: boolean;
  slots: Slot[];
  bookingUrl?: string;
  warning?: string;
};

type SearchResult = Restaurant & {
  image?: string;
  neighborhood?: string;
  cuisine?: string;
  sources: Source[];
  available: boolean;
};

type WatchConfig = {
  city: string;
  date: string;
  partySize: number;
  startTime: string;
  endTime: string;
  maxPrice: number;
  providers: Array<"resy" | "opentable">;
  listFilter: "all" | "ranked" | "want";
  minScore: number;
  expiresAt: number;
};

const SAMPLE: Restaurant[] = [
  { name: "Lilia", rank: 1, score: 9.6, city: "New York", cuisine: "Italian" },
  { name: "Via Carota", rank: 2, score: 9.5, city: "New York", cuisine: "Italian" },
  { name: "Semma", rank: 3, score: 9.4, city: "New York", cuisine: "South Indian" },
  { name: "Jeju Noodle Bar", rank: 4, score: 9.3, city: "New York", cuisine: "Korean" },
  { name: "Tatiana by Kwame Onwuachi", rank: 5, score: 9.2, city: "New York", cuisine: "Caribbean" },
  { name: "Crown Shy", rank: 6, score: 9.1, city: "New York", cuisine: "New American" },
  { name: "Shukette", rank: 7, score: 9.0, city: "New York", cuisine: "Middle Eastern" },
  { name: "Laser Wolf", rank: 8, score: 8.9, city: "Brooklyn", cuisine: "Israeli" },
];

const timeOptions = Array.from({ length: 19 }, (_, index) => {
  const totalMinutes = 15 * 60 + index * 30;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const value = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const displayHour = hours % 24;
  const hour12 = displayHour % 12 || 12;
  return { value, label: `${hour12}:${String(minutes).padStart(2, "0")} ${displayHour >= 12 ? "PM" : "AM"}` };
});

function nycToday() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function splitCsvLine(line: string) {
  const cells: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) {
      value += '"';
      i += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) {
      cells.push(value.trim());
      value = "";
    } else value += char;
  }
  cells.push(value.trim());
  return cells;
}

function parseRestaurants(text: string): Restaurant[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];
  const first = splitCsvLine(lines[0]);
  const normalized = first.map((cell) => cell.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const hasHeader = normalized.some((cell) => ["restaurant", "restaurantname", "name", "rank", "belirank", "score", "beliscore"].includes(cell));
  const headers = hasHeader ? normalized : ["rank", "name", "score", "city", "cuisine", "reservationurl"];
  const rows = hasHeader ? lines.slice(1) : lines;
  const get = (cells: string[], aliases: string[]) => {
    const index = headers.findIndex((header) => aliases.includes(header));
    return index >= 0 ? cells[index]?.trim() : undefined;
  };

  return rows.map((line, index) => {
    const cells = splitCsvLine(line);
    const name = get(cells, ["restaurant", "restaurantname", "name", "place", "venuename"]);
    if (!name) return null;
    const rawUrl = get(cells, ["reservationurl", "bookingurl", "url", "providerurl"]);
    const rawRank = Number(get(cells, ["rank", "belirank", "ranking", "position"]));
    const rawScore = Number(get(cells, ["score", "beliscore", "rating", "belirating"]));
    return {
      name,
      rank: Number.isFinite(rawRank) && rawRank > 0 ? rawRank : index + 1,
      ...(Number.isFinite(rawScore) && rawScore > 0 ? { score: rawScore } : {}),
      city: get(cells, ["city", "location", "locality"]),
      cuisine: get(cells, ["cuisine", "category", "type"]),
      listType: "ranked",
      sourceDetails: [{ owner: "curator", listType: "ranked", ...(Number.isFinite(rawScore) && rawScore > 0 ? { score: rawScore } : {}), sourceRank: Number.isFinite(rawRank) && rawRank > 0 ? rawRank : index + 1 }],
      reservationUrl: rawUrl,
      resyId: get(cells, ["resyid", "resyvenueid"]),
      openTableId: get(cells, ["opentableid", "restaurantid", "rid"]),
    } satisfies Restaurant;
  }).filter((row): row is Restaurant => Boolean(row)).sort((a, b) => a.rank - b.rank);
}

function formatDate(date: string) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function cityMatches(value: string | undefined, query: string) {
  const city = String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const target = query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (!target) return true;
  if (!city) return false;
  if (["nyc", "new york", "new york ny"].includes(target)) return city.includes("new york");
  return city.includes(target) || target.includes(city);
}

export default function ReservationScout() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>(SAMPLE);
  const [isSample, setIsSample] = useState(true);
  const [date, setDate] = useState(nycToday);
  const [partySize, setPartySize] = useState(2);
  const [city, setCity] = useState("New York");
  const [startTime, setStartTime] = useState("17:00");
  const [endTime, setEndTime] = useState("24:00");
  const [maxPrice, setMaxPrice] = useState(0);
  const [providers, setProviders] = useState<Array<"resy" | "opentable">>(["resy", "opentable"]);
  const [listFilter, setListFilter] = useState<"all" | "ranked" | "want">("all");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [paste, setPaste] = useState("");
  const [lastChecked, setLastChecked] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [lastSynced, setLastSynced] = useState("");
  const [minWatchScore, setMinWatchScore] = useState(8);
  const [watchHours, setWatchHours] = useState(6);
  const [watchConfig, setWatchConfig] = useState<WatchConfig | null>(null);
  const [watchStatus, setWatchStatus] = useState("");

  const loadCuratedList = async (quiet = false) => {
    setLoadingList(true);
    if (!quiet) setError("");
    try {
      const response = await fetch("/api/restaurants", { cache: "no-store" });
      const data = await response.json() as { restaurants?: Restaurant[]; syncedAt?: string; error?: string };
      if (!response.ok || !data.restaurants?.length) throw new Error(data.error || "The curated list could not be loaded.");
      setRestaurants(data.restaurants);
      setIsSample(false);
      setLastSynced(data.syncedAt || new Date().toISOString());
      setResults([]);
      try { window.localStorage.setItem("table-scout-list", JSON.stringify(data.restaurants)); } catch { /* optional */ }
    } catch (syncError) {
      if (!quiet) setError(syncError instanceof Error ? syncError.message : "The curated list could not be loaded.");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    const storageTimer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem("table-scout-list");
        if (saved) {
          const parsed = JSON.parse(saved) as Restaurant[];
          if (Array.isArray(parsed) && parsed.length) {
            setRestaurants(parsed);
            setIsSample(false);
          }
        }
        const savedWatch = window.localStorage.getItem("table-scout-watch");
        if (savedWatch) {
          const parsedWatch = JSON.parse(savedWatch) as WatchConfig;
          if (parsedWatch.expiresAt > Date.now()) {
            setWatchConfig(parsedWatch);
            setMinWatchScore(parsedWatch.minScore);
            setWatchStatus("Temporary watch restored. The next check will run shortly.");
          } else {
            window.localStorage.removeItem("table-scout-watch");
            window.localStorage.removeItem("table-scout-watch-seen");
          }
        }
      } catch { /* device storage is optional */ }
      void loadCuratedList(true);
    }, 0);
    return () => window.clearTimeout(storageTimer);
  }, []);

  const visibleResults = useMemo(
    () => results.filter((result) => showUnavailable || result.available),
    [results, showUnavailable],
  );

  const hasListSource = (restaurant: Restaurant, listType: "ranked" | "want") => restaurant.sourceDetails?.some((source) => source.listType === listType) ?? (listType === "want" ? restaurant.listType === "want" : restaurant.listType !== "want");
  const curatedRankedCount = restaurants.filter((restaurant) => restaurant.listType !== "want").length;
  const curatedWantCount = restaurants.filter((restaurant) => restaurant.listType === "want").length;
  const nycResearchScope = restaurants.filter((restaurant) =>
    cityMatches(restaurant.city, "New York")
    && Number(restaurant.score || 0) >= 8
    && hasListSource(restaurant, "want")
  );
  const resyLinkedCount = nycResearchScope.filter((restaurant) => restaurant.resyId).length;
  const openTableLinkedCount = nycResearchScope.filter((restaurant) => restaurant.openTableUrl || restaurant.openTableId).length;
  const alternateLinkedCount = nycResearchScope.filter((restaurant) => restaurant.bookingStatus === "alternate").length;
  const walkInCount = nycResearchScope.filter((restaurant) => restaurant.bookingStatus === "walk_in").length;
  const unlinkedCount = nycResearchScope.filter((restaurant) => restaurant.bookingStatus === "unlinked").length;
  const selectedRestaurants = useMemo(
    () => restaurants
      .filter((restaurant) => listFilter === "all" || hasListSource(restaurant, listFilter))
      .filter((restaurant) => !maxPrice || (Number(restaurant.price) > 0 && Number(restaurant.price) <= maxPrice)),
    [restaurants, listFilter, maxPrice],
  );

  const previewRestaurants = useMemo(() => {
    const inCity = selectedRestaurants.filter((restaurant) => cityMatches(restaurant.city, city));
    return (inCity.length ? inCity : selectedRestaurants).slice(0, 8);
  }, [selectedRestaurants, city]);
  const scanCandidateCount = useMemo(
    () => selectedRestaurants.filter((restaurant) => cityMatches(restaurant.city, city)).length,
    [selectedRestaurants, city],
  );

  const importList = (text: string) => {
    const parsed = parseRestaurants(text);
    if (!parsed.length) {
      setError("I could not find restaurant names in that file. Try columns named Rank, Restaurant, Score, City.");
      return;
    }
    setRestaurants(parsed);
    setIsSample(false);
    setResults([]);
    setPaste("");
    setModalOpen(false);
    setError("");
    try { window.localStorage.setItem("table-scout-list", JSON.stringify(parsed)); } catch { /* optional */ }
  };

  const scanAvailability = useCallback(async (activeWatch?: WatchConfig) => {
    const scanDate = activeWatch?.date || date;
    const scanProviders = activeWatch?.providers || providers;
    const scanCity = activeWatch?.city ?? city;
    const scanStartTime = activeWatch?.startTime || startTime;
    const scanEndTime = activeWatch?.endTime || endTime;
    const scanPartySize = activeWatch?.partySize || partySize;
    const scanMaxPrice = activeWatch?.maxPrice ?? maxPrice;
    const scanListFilter = activeWatch?.listFilter || listFilter;
    const candidates = restaurants
      .filter((restaurant) => scanListFilter === "all" || hasListSource(restaurant, scanListFilter))
      .filter((restaurant) => !scanMaxPrice || (Number(restaurant.price) > 0 && Number(restaurant.price) <= scanMaxPrice))
      .filter((restaurant) => !activeWatch || cityMatches(restaurant.city, scanCity))
      .filter((restaurant) => !activeWatch || Number(restaurant.score || 0) >= activeWatch.minScore);
    if (!scanDate || !scanProviders.length || !candidates.length) {
      if (activeWatch) setWatchStatus("No saved restaurants match this temporary watch.");
      return;
    }
    if (!activeWatch) {
      setLoading(true);
      setError("");
    }
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurants: candidates,
          date: scanDate,
          partySize: scanPartySize,
          city: scanCity,
          startTime: scanStartTime,
          endTime: scanEndTime,
          maxPrice: scanMaxPrice,
          providers: scanProviders,
        }),
      });
      const data = await response.json() as { results?: SearchResult[]; error?: string };
      if (!response.ok) throw new Error(data.error || "The availability scan failed.");
      const nextResults = data.results || [];
      setResults(nextResults);
      const checkedAt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date());
      setLastChecked(checkedAt);
      if (activeWatch) {
        const openings = nextResults.flatMap((restaurant) => restaurant.sources.flatMap((source) => source.slots.map((slot) => ({ restaurant, source, slot }))));
        let seen = new Set<string>();
        try { seen = new Set(JSON.parse(window.localStorage.getItem("table-scout-watch-seen") || "[]") as string[]); } catch { /* optional */ }
        const unseen = openings.filter(({ restaurant, source, slot }) => !seen.has(`${restaurant.name}|${source.provider}|${slot.time}|${slot.type || ""}`));
        openings.forEach(({ restaurant, source, slot }) => seen.add(`${restaurant.name}|${source.provider}|${slot.time}|${slot.type || ""}`));
        try { window.localStorage.setItem("table-scout-watch-seen", JSON.stringify([...seen])); } catch { /* optional */ }
        if (unseen.length && "Notification" in window && Notification.permission === "granted") {
          const first = unseen[0];
          const notification = new Notification(`${unseen.length} Table Scout opening${unseen.length === 1 ? "" : "s"}`, {
            body: unseen.slice(0, 3).map(({ restaurant, source, slot }) => `${restaurant.name} · ${slot.label} · ${source.provider === "resy" ? "Resy" : "OpenTable"}`).join("\n"),
            tag: "table-scout-openings",
          });
          notification.onclick = () => window.open(first.slot.url, "_blank", "noopener,noreferrer");
          setWatchStatus(`Found ${unseen.length} new opening${unseen.length === 1 ? "" : "s"} at ${checkedAt}.`);
        } else {
          setWatchStatus(`Checked ${checkedAt}. No new matching openings.`);
        }
      }
    } catch (scanError) {
      const message = scanError instanceof Error ? scanError.message : "The availability scan failed.";
      if (activeWatch) setWatchStatus(`Last watch check failed: ${message}`);
      else setError(message);
    } finally {
      if (!activeWatch) setLoading(false);
    }
  }, [city, date, endTime, listFilter, maxPrice, partySize, providers, restaurants, startTime]);

  const scan = () => void scanAvailability();

  const stopWatch = useCallback((expired = false) => {
    setWatchConfig(null);
    setWatchStatus(expired ? "Temporary watch expired." : "Temporary watch stopped.");
    try {
      window.localStorage.removeItem("table-scout-watch");
      window.localStorage.removeItem("table-scout-watch-seen");
    } catch { /* optional */ }
  }, []);

  const startWatch = async () => {
    setError("");
    if (!("Notification" in window)) {
      setError("This browser does not support desktop notifications.");
      return;
    }
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") {
      setError("Allow notifications in your browser to start a temporary watch.");
      return;
    }
    const nextWatch: WatchConfig = { city, date, partySize, startTime, endTime, maxPrice, providers, listFilter, minScore: minWatchScore, expiresAt: Date.now() + watchHours * 60 * 60 * 1000 };
    const matchingCount = restaurants.filter((restaurant) => cityMatches(restaurant.city, city) && Number(restaurant.score || 0) >= minWatchScore).length;
    if (!matchingCount) {
      setError(`No saved ${city || "city"} restaurants have a score of ${minWatchScore.toFixed(1)} or higher.`);
      return;
    }
    setWatchConfig(nextWatch);
    setWatchStatus(`Watching ${matchingCount} places. First check is running now.`);
    try {
      window.localStorage.setItem("table-scout-watch", JSON.stringify(nextWatch));
      window.localStorage.removeItem("table-scout-watch-seen");
    } catch { /* optional */ }
    await scanAvailability(nextWatch);
  };

  useEffect(() => {
    if (!watchConfig || isSample) return;
    const checkExpiry = () => {
      if (Date.now() >= watchConfig.expiresAt) {
        stopWatch(true);
        return true;
      }
      return false;
    };
    if (checkExpiry()) return;
    const interval = window.setInterval(() => {
      if (!checkExpiry()) void scanAvailability(watchConfig);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [isSample, scanAvailability, stopWatch, watchConfig]);

  const toggleProvider = (provider: "resy" | "opentable") => {
    setProviders((current) => current.includes(provider) ? current.filter((item) => item !== provider) : [...current, provider]);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><span className="brand-name">Table Scout</span><span className="brand-tagline">Curated taste, live tables</span></span>
        </div>
        <div className="top-actions">
          <span className="privacy-note">Public demo dataset</span>
          <button className="ghost-button" onClick={() => loadCuratedList(false)} disabled={loadingList}>{loadingList ? "Loading…" : "Reload list"}</button>
          <button className="primary-button header-primary" onClick={() => setModalOpen(true)}>Import list</button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-grid">
          <div>
            <div className="eyebrow"><span className="eyebrow-dot" />Reservation intelligence</div>
            <h1>Your taste.<br /><span className="accent">An open table.</span></h1>
          </div>
          <div className="hero-copy">
            <p>Turn a ranked restaurant list into the best table you can actually reserve, without bouncing between apps.</p>
            <div className="hero-promise"><span>01</span><strong>Rank by taste</strong><span>02</span><strong>Scan every match</strong><span>03</span><strong>Book at the source</strong></div>
            <div className="status-line">
              <span className="status-chip"><strong>{curatedRankedCount}</strong> ranked · <strong>{curatedWantCount}</strong> want</span>
              <span className="status-chip"><strong>{resyLinkedCount}</strong> Resy · <strong>{openTableLinkedCount}</strong> OpenTable</span>
              <span className="status-chip"><strong>{alternateLinkedCount}</strong> alternate links · <strong>{walkInCount}</strong> walk-in</span>
              <span className="status-chip"><strong>{unlinkedCount}</strong> no online link found</span>
              <span className="status-chip">Sorted by <strong>curated score</strong></span>
              {isSample && <span className="status-chip">Sample list</span>}
            </div>
          </div>
        </div>
      </section>

      <section className="search-panel" aria-label="Reservation search filters">
        <div className="panel-heading">
          <div><span className="panel-kicker">Build your search</span><strong>Find the best table in one pass</strong></div>
          <span className="panel-scope"><i />{scanCandidateCount} places in scope</span>
        </div>
        <div className="search-grid">
          <div className="field location"><label htmlFor="city">Where</label><input id="city" value={city} onChange={(event) => setCity(event.target.value)} placeholder="New York" /></div>
          <div className="field"><label htmlFor="date">Date</label><input id="date" type="date" value={date} min={nycToday()} onChange={(event) => setDate(event.target.value)} /></div>
          <div className="field"><label htmlFor="party">Party</label><select id="party" value={partySize} onChange={(event) => setPartySize(Number(event.target.value))}>{[1,2,3,4,5,6,7,8].map((size) => <option key={size} value={size}>{size} {size === 1 ? "guest" : "guests"}</option>)}</select></div>
          <div className="field"><label htmlFor="start">Earliest</label><select id="start" value={startTime} onChange={(event) => setStartTime(event.target.value)}>{timeOptions.map((time) => <option key={time.value} value={time.value}>{time.label}</option>)}</select></div>
          <div className="field"><label htmlFor="end">Latest</label><select id="end" value={endTime} onChange={(event) => setEndTime(event.target.value)}>{timeOptions.map((time) => <option key={time.value} value={time.value}>{time.label}</option>)}</select></div>
          <div className="field"><label htmlFor="price">Max price</label><select id="price" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))}><option value={0}>Any</option><option value={1}>$</option><option value={2}>$$</option><option value={3}>$$$</option><option value={4}>$$$$</option></select></div>
          <button className="scan-button" onClick={scan} disabled={loading || !providers.length}>{loading ? `Scanning all ${scanCandidateCount}…` : "Find tables"}</button>
        </div>
        <div className="provider-row">
          <div className="toggle-group"><span className="group-label">Platforms</span><button className={`provider-toggle ${providers.includes("resy") ? "active" : ""}`} onClick={() => toggleProvider("resy")}>Resy</button><button className={`provider-toggle ${providers.includes("opentable") ? "active" : ""}`} onClick={() => toggleProvider("opentable")}>OpenTable</button></div>
          <div className="toggle-group list-group"><span className="group-label">List</span><button className={`provider-toggle ${listFilter === "all" ? "active" : ""}`} onClick={() => setListFilter("all")}>All</button><button className={`provider-toggle ${listFilter === "ranked" ? "active" : ""}`} onClick={() => setListFilter("ranked")}>Ranked</button><button className={`provider-toggle ${listFilter === "want" ? "active" : ""}`} onClick={() => setListFilter("want")}>Want to try</button></div>
          <span className="read-only">Read-only search. Booking opens on the provider.</span>
        </div>
        <div className="watch-row">
          <div className="watch-copy"><span className="watch-label">Opening watch</span><span>Keep this tab open for temporary alerts</span></div>
          <label>Minimum score <select value={minWatchScore} onChange={(event) => setMinWatchScore(Number(event.target.value))} disabled={Boolean(watchConfig)}><option value={7}>7.0+</option><option value={7.5}>7.5+</option><option value={8}>8.0+</option><option value={8.5}>8.5+</option><option value={9}>9.0+</option></select></label>
          <label>For <select value={watchHours} onChange={(event) => setWatchHours(Number(event.target.value))} disabled={Boolean(watchConfig)}><option value={1}>1 hour</option><option value={2}>2 hours</option><option value={4}>4 hours</option><option value={6}>6 hours</option></select></label>
          {watchConfig ? <button className="watch-button active" onClick={() => stopWatch(false)}>Stop watching</button> : <button className="watch-button" onClick={startWatch} disabled={!providers.length}>Watch for openings</button>}
          <span className="watch-note">{watchConfig ? `${watchStatus} Expires ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(watchConfig.expiresAt))}. Keep this tab open.` : "Checks every 5 minutes and notifies only for newly opened times."}</span>
        </div>
      </section>

      <section className="content">
        <div className="section-heading">
          <div><div className="section-kicker">{results.length ? "Live matches" : "Taste-first ranking"}</div><h2>{results.length ? "Best available" : "Ranked shortlist"}</h2></div>
          <div className="section-meta">
            {lastChecked ? <>Checked all <strong>{results.length}</strong> matching places at {lastChecked} for {formatDate(date)}<br /></> : <>All <strong>{scanCandidateCount}</strong> matching {listFilter === "all" ? "saved" : listFilter === "want" ? "want-to-try" : "ranked"} places in {city || "your city"} will be scanned<br /></>}
            {!lastChecked && lastSynced && <>List loaded {new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(lastSynced))}<br /></>}
            {results.length > 0 && <button className="ghost-button" onClick={() => setShowUnavailable((value) => !value)}>{showUnavailable ? "Hide unavailable" : "Show unavailable"}</button>}
          </div>
        </div>
        {error && <div className="error-banner" role="alert">{error}</div>}

        {loading ? (
          <div className="results-list" aria-label="Loading reservation results">{Array.from({ length: 5 }, (_, index) => <div className="skeleton-card" key={index} />)}</div>
        ) : results.length ? (
          visibleResults.length ? <div className="results-list">{visibleResults.map((result) => <RestaurantCard key={`${result.rank}-${result.name}`} result={result} />)}</div> :
            <div className="empty-state"><strong>No tables in that window</strong>Try a wider time range, a smaller party, or show unavailable places to inspect the matches.</div>
        ) : (
          <div className="results-list">{previewRestaurants.map((restaurant) => <PreviewCard key={`${restaurant.rank}-${restaurant.name}`} restaurant={restaurant} />)}</div>
        )}

        <div className="how-it-works">
          <div className="step"><span className="step-num">01</span><h3>Bring the taste signal</h3><p>Start with the bundled curated dataset or import a CSV or pasted list. Imports stay in your browser.</p></div>
          <div className="step"><span className="step-num">02</span><h3>Scan live inventory</h3><p>Resy and OpenTable are checked for the chosen day and party size. Only times inside your window are surfaced.</p></div>
          <div className="step"><span className="step-num">03</span><h3>Book with the source</h3><p>Choose a time and finish on Resy or OpenTable. Table Scout never holds, books, or submits a reservation for you.</p></div>
        </div>
      </section>

      {modalOpen && <ImportModal paste={paste} setPaste={setPaste} onImport={importList} onClose={() => setModalOpen(false)} />}
    </main>
  );
}

function RestaurantCard({ result }: { result: SearchResult }) {
  const slots = result.sources.flatMap((source) => source.slots.map((slot) => ({ ...slot, provider: source.provider })));
  const warnings = result.sources.map((source) => source.warning).filter(Boolean);
  return (
    <article className={`restaurant-card result-card ${result.available ? "has-availability" : ""}`}>
      <div className={`rank ${result.listType === "want" ? "want" : ""}`} title={result.listType === "want" ? "Want to try" : `Combined rank ${result.rank}`}>{result.listType === "want" ? "♡" : result.rank}</div>
      <div className="restaurant-main">
        {result.image ? <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="thumb" src={result.image} alt="" />
        </> : <div className="thumb thumb-fallback">{result.name.slice(0, 1)}</div>}
        <div><h3 className="restaurant-name">{result.name}</h3><div className="restaurant-detail">{[result.cuisine, result.neighborhood || result.city, result.price ? "$".repeat(result.price) : ""].filter(Boolean).join(" · ") || "Saved restaurant"}</div><SourceLabels restaurant={result} /></div>
      </div>
      <div className="score-block">
        <div className="score-line"><span className="taste-score">{result.score?.toFixed(1) || "Saved"}</span><span className="score-label">{result.scoreKind === "curated" ? "Curated score" : "Want to try"}</span></div>
        <div className="source-line">{result.sources.map((source) => <span key={source.provider} className={`source-badge ${source.provider}`}>{source.provider === "resy" ? "Resy" : "OpenTable"}{source.slots.length ? ` · ${source.slots.length}` : ""}</span>)}</div>
      </div>
      <div>
        <div className="slots">
          {slots.length ? slots.slice(0, 8).map((slot, index) => <a className="slot" href={slot.url} target="_blank" rel="noreferrer" key={`${slot.provider}-${slot.time}-${index}`} title={`Continue on ${slot.provider}`}>{slot.label}</a>) : <span className="no-slots">No matching times found</span>}
          {!slots.length && result.sources.find((source) => source.bookingUrl) && <a className="slot secondary" href={result.sources.find((source) => source.bookingUrl)?.bookingUrl} target="_blank" rel="noreferrer">Check provider</a>}
          {result.directBookingUrl && <a className="slot secondary" href={result.directBookingUrl} target="_blank" rel="noreferrer">Check {result.directBookingProvider || "direct"}</a>}
        </div>
        {(result.bookingNote || warnings.length > 0) && <div className="provider-warning">{result.bookingNote || warnings[0]}</div>}
      </div>
    </article>
  );
}

function PreviewCard({ restaurant }: { restaurant: Restaurant }) {
  return (
    <article className="restaurant-card preview-card">
      <div className={`rank ${restaurant.listType === "want" ? "want" : ""}`} title={restaurant.listType === "want" ? "Want to try" : `Combined rank ${restaurant.rank}`}>{restaurant.listType === "want" ? "♡" : restaurant.rank}</div>
      <div className="restaurant-main"><div className="thumb thumb-fallback">{restaurant.name.slice(0, 1)}</div><div><h3 className="restaurant-name">{restaurant.name}</h3><div className="restaurant-detail">{[restaurant.cuisine, restaurant.neighborhood || restaurant.city, restaurant.price ? "$".repeat(restaurant.price) : ""].filter(Boolean).join(" · ")}</div><SourceLabels restaurant={restaurant} /></div></div>
      <div className="score-block"><div className="score-line"><span className="taste-score">{restaurant.score?.toFixed(1) || "Saved"}</span><span className="score-label">{restaurant.scoreKind === "curated" ? "Curated score" : "Want to try"}</span></div><div className="source-line">{restaurant.resyId && <span className="source-badge resy">Resy</span>}{restaurant.openTableUrl && <span className="source-badge opentable">OpenTable</span>}{restaurant.directBookingProvider && <span className="source-badge pending">{restaurant.directBookingProvider}</span>}{restaurant.bookingStatus === "walk_in" && <span className="source-badge pending">Walk-in</span>}{restaurant.bookingStatus === "unlinked" && <span className="source-badge pending">Unlinked</span>}</div></div>
      <div>{restaurant.directBookingUrl ? <><a className="slot secondary" href={restaurant.directBookingUrl} target="_blank" rel="noreferrer">Check {restaurant.directBookingProvider || "details"}</a>{restaurant.bookingNote && <div className="provider-warning">{restaurant.bookingNote}</div>}</> : <div className="no-slots">{restaurant.bookingNote || "Choose a date and scan live availability"}</div>}</div>
    </article>
  );
}

function SourceLabels({ restaurant }: { restaurant: Restaurant }) {
  if (!restaurant.sourceDetails?.length) return null;
  return <div className="list-sources">{restaurant.sourceDetails.map((source) => <span className={`list-source ${source.owner}`} key={`${source.owner}-${source.listType}`}>Curated · {source.listType === "ranked" ? "Ranked" : "Want"}</span>)}</div>;
}

function ImportModal({ paste, setPaste, onImport, onClose }: { paste: string; setPaste: (value: string) => void; onImport: (value: string) => void; onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <div className="modal-head"><div><div className="eyebrow">Browser-only import</div><h2 id="import-title">Bring your restaurant ranking</h2></div><button className="close-button" aria-label="Close" onClick={onClose}>×</button></div>
        <p>Drop a CSV or paste a simple ranked list. The order is preserved and the data stays in this browser.</p>
        <div className="drop-zone"><strong>Drop or choose a CSV file</strong><br /><span className="format-note">The file is parsed in your browser</span><input type="file" accept=".csv,text/csv,text/plain" aria-label="Choose restaurant CSV" onChange={async (event) => { const file = event.target.files?.[0]; if (file) onImport(await file.text()); }} /></div>
        <div className="divider">or paste</div>
        <textarea className="paste-area" value={paste} onChange={(event) => setPaste(event.target.value)} placeholder={'Rank, Restaurant, Score, City\n1, Lilia, 9.6, New York\n2, Via Carota, 9.5, New York'} />
        <div className="modal-actions"><span className="format-note">Optional: Cuisine, Reservation URL, Resy ID, OpenTable ID</span><button className="primary-button" onClick={() => onImport(paste)} disabled={!paste.trim()}>Import list</button></div>
      </div>
    </div>
  );
}
