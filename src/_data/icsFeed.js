import calendarFeed from "./calendarFeed.js";
import { cleanCalendarText } from "../_utils/events/ics-clean.js";

// Cleaned-up iCal feed for public subscribers (ical.njk). calendarFeed.js
// stays untouched raw text, since events.js also parses it to pull out
// per-event front matter (canonical/tags) for the website's own pages.

export default async () => {
  const raw = await calendarFeed();

  if (!raw) {
    return false;
  }

  return cleanCalendarText(raw);
};
