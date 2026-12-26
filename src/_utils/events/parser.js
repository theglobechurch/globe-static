import slugify from "@sindresorhus/slugify";
import ical from "node-ical";
import frontMatter from "front-matter";
import ent from "ent";

import { stripEventHtml } from "./description.js";

import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import duration from "dayjs/plugin/duration.js";
import relativeTime from "dayjs/plugin/relativeTime.js";

// Pure parsing for src/_data/events.js, kept here because Eleventy treats
// a data file with named exports as an object of all its exports.

const localTimezone = "Europe/London";

dayjs
  .extend(utc)
  .extend(timezone)
  .extend(duration)
  .extend(relativeTime)
  .tz.setDefault(localTimezone);

export function parseEvents(icalRaw, now = dayjs()) {
  const rangeStart = dayjs(now).subtract(3, "months");
  const rangeEnd = dayjs(now).add(4, "months");

  const events = ical.parseICS(icalRaw);
  const returnEvents = [];

  for (let k in events) {
    if (!Object.prototype.hasOwnProperty.call(events, k)) continue;

    const event = events[k];
    if (event.type !== "VEVENT") continue;

    if (!event.rrule) {
      returnEvents.push(eventBuilder(event));
      continue;
    }

    const dates = event.rrule.between(rangeStart.toDate(), rangeEnd.toDate());

    // Loop through each date in the recurrence
    dates.forEach((date) => {
      const dateLookupKey = date.toISOString().substring(0, 10);

      // Sometimes dates are excluded
      if (event.exdate?.[dateLookupKey] !== undefined) return;

      // Check to see if there is a recurrence override
      const override = event.recurrences?.[dateLookupKey];

      let start, end;

      if (override) {
        start = dayjs(override.start);
        end = dayjs(override.end);
      } else {
        const startDate = dayjs(date).format("YYYY-MM-DD");
        const startTime = dayjs(event.start).format("HH:mm:ss");
        const duration = dayjs(event.end).valueOf() - dayjs(event.start).valueOf();

        start = dayjs(`${startDate} ${startTime}`);
        end = start.add(duration, "milliseconds");
      }

      // Copy rather than mutate, so the master event stays intact for
      // the rest of the recurrence
      const occurrence = { ...(override || event), start: start.toDate(), end: end.toDate() };

      returnEvents.push(eventBuilder(occurrence, true));
    });
  }

  return returnEvents;
}

// Two events with the same name on the same date would share a permalink
// (calendar/yyyy-mm-dd/slug/), which fails the build. Exact duplicates
// (same start time too) are dropped; the rest get the start time (London)
// added to the slug, e.g. prayer-meeting-14-00.
export function dedupeEvents(events) {
  const sorted = [...events].sort((a, b) => dayjs(a.startDate).valueOf() - dayjs(b.startDate).valueOf());

  const used = new Set(sorted.map((event) => permalinkKey(event)));
  const seen = new Map();
  const result = [];

  for (const event of sorted) {
    const key = permalinkKey(event);
    const kept = seen.get(key);

    if (!kept) {
      seen.set(key, [event]);
      result.push(event);
      continue;
    }

    if (kept.some((other) => dayjs(other.startDate).isSame(event.startDate))) {
      console.warn(`[ 📅 ] Skipping duplicate event "${event.title}" at ${event.startDate}`);
      continue;
    }

    kept.push(event);

    const date = permalinkDate(event);
    const timed = `${event.slug}-${dayjs(event.startDate).tz(localTimezone).format("HH-mm")}`;

    // Belt and braces: if that's somehow taken too, count up
    let slug = timed;
    for (let n = 1; used.has(`${date}/${slug}`); n++) slug = `${timed}-${n}`;
    used.add(`${date}/${slug}`);

    result.push({
      ...event,
      slug,
      url: event.data?.canonical || `/calendar/${date}/${slug}/`,
    });
  }

  return result;
}

// Must match the permalink in src/calendar/event.njk (formatDate filter)
function permalinkDate(event) {
  return dayjs(event.startDate).format("YYYY-MM-DD");
}

function permalinkKey(event) {
  return `${permalinkDate(event)}/${event.slug}`;
}

export function eventBuilder(event, recurring = false) {
  const start = dayjs(event.start).tz("Etc/UTC");
  const end = dayjs(event.end).tz("Etc/UTC");

  const eventDesc = frontMatter(stripEventHtml(event.description));

  const slug = slugify(event.summary, {
    lower: true,
    strict: true,
  });

  let url = `/calendar/${start.format("YYYY-MM-DD")}/${slug}/`;

  if (eventDesc.attributes.canonical) {
    url = eventDesc.attributes.canonical;
  }

  const duration = dayjs.duration(end.diff(start)).humanize();

  return {
    title: ent.decode(event.summary),
    slug,
    url,
    location: event.location,
    startDate: start.format(),
    endDate: end.format(),
    duration,
    // DTSTART;VALUE=DATE (no time); recurring copies keep datetype from the master event
    allDay: event.datetype === "date" || event.start?.dateOnly === true,
    body: eventDesc.body,
    data: eventDesc.attributes,
    recurring,
  };
}
