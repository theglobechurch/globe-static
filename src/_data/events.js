import { AssetCache } from "@11ty/eleventy-fetch";

import globeCal from "./calendarFeed.js";
import { parseEvents, dedupeEvents } from "../_utils/events/parser.js";
import { parseLocation } from "../_utils/events/location.js";
import { venueMap } from "../_utils/events/venue-map.js";

const WP_CACHE_LENGTH = process.env.WP_CACHE_LENGTH || "1d";

export default async () => {

  if (!process.env.EVENTS_ICAL_FEED) {
    console.error("🚨 Oh no! No iCal in the env…");
    return false;
  }

  let asset = new AssetCache("events");

  if (asset.isCacheValid(WP_CACHE_LENGTH)) {
    console.log("[ 📅 ] Serving events from the cache…");
    return asset.getCachedValue();
  }

  console.log("[ 📅 ] Fetching fresh events…");

  const cal = await globeCal();

  const allEvents = await withVenues(dedupeEvents(parseEvents(cal)));

  asset.save(allEvents, "json");
  console.log(`[ 📅 ] Imported ${allEvents.length} events`);

  return allEvents;
}

async function withVenues(events) {
  const maps = new Map();

  return Promise.all(events.map(async (event) => {
    const venue = parseLocation(event.location);

    if (venue?.postcode) {
      if (!maps.has(venue.postcode)) maps.set(venue.postcode, venueMap(venue.postcode));
      venue.map = await maps.get(venue.postcode);
    }

    return { ...event, venue };
  }));
}
