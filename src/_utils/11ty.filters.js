import dayjs from 'dayjs';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore.js';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter.js';
import advancedFormat from 'dayjs/plugin/advancedFormat.js';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import ent from 'ent';
import striptags from 'striptags';

const localTimezone = "Europe/London";

dayjs
.extend(isSameOrBefore)
.extend(isSameOrAfter)
.extend(advancedFormat)
.extend(utc)
.extend(timezone)
.tz.setDefault(localTimezone);

export const filters = {

  // Debugging
  dump: (obj) => JSON.stringify(obj, null, 2),

  formatDate: (dateStr, format = 'YYYY-MM-DD') => {
    if (!dateStr) { return; }

    const parsedDate = dayjs(dateStr);

    if (!parsedDate.isValid()) {
      return;
    }

    return parsedDate.format(format);
  },

  // Globe house style: no ordinals, no commas (Sunday 4 October 2026), in London time
  globeDate: (dateStr, format = 'dddd D MMMM YYYY') => {
    if (!dateStr) { return; }

    const date = dayjs(dateStr).tz(localTimezone);

    if (!date.isValid()) {
      return;
    }

    return date.format(format);
  },

  // All-day events end at midnight after their last day
  previousDay: (dateStr) => {
    if (!dateStr) { return; }
    return dayjs(dateStr).subtract(1, 'day').format();
  },

  // 12-hour clock with a full stop (7.00pm, 10.30am), in London time.
  // The website always shows minutes, unlike the house style's "7pm".
  formatTime: (dateStr) => filters.globeDate(dateStr, 'h.mma'),

  jsDate: (dateStr) => {
    if (!dateStr) { return; }
    return dayjs(dateStr).toDate();
  },

  eventThisWeek: (events) => {
    const today = dayjs();
    return events.filter(event => {
      return dayjs(event.startDate).isSameOrAfter(today, "day") && dayjs(event.endDate).isSameOrBefore(today.add(7, 'day'), "day");
    });
  },

  eventsFuture: (events, offset = 0, offsetUnit = 'day') => {
    if(!events) {
      return [];
    }
    const startDate = dayjs().add(offset, offsetUnit);
    return events.filter(event => {
      return dayjs(event.endDate).isSameOrAfter(startDate, "day");
    })
  },

  eventsFeatured: (events) => {
    return events.filter(event => {
      return event.data.tags && event.data.tags.includes('featured');
    });
  },

  eventsTagged: (events, tagName) => {
    return events.filter(event => {
      return event.data.tags && event.data.tags.includes(tagName);
    });
  },

  eventsSort: (events) => {
    return events.sort((a, b) => {
      if (a.startDate > b.startDate) {
        return 1;
      }
      if (a.startDate < b.startDate) {
        return -1;
      }
      return 0;
    });
  },

  // Group (already sorted) events by month of start date, preserving order
  eventsByMonth: (events) => {
    if (!events) { return []; }
    const months = [];
    events.forEach(event => {
      const key = filters.formatDate(event.startDate, 'YYYY-MM');
      let month = months[months.length - 1];
      if (!month || month.key !== key) {
        month = { key, events: [] };
        months.push(month);
      }
      month.events.push(event);
    });
    return months;
  },

  // Build a Monday-first grid for a month ('YYYY-MM'), flagging days with events
  monthGrid: (monthKey, events = []) => {
    const first = dayjs(`${monthKey}-01`);
    const eventDates = new Set(events.map(event => filters.formatDate(event.startDate)));
    const days = [];
    for (let day = 1; day <= first.daysInMonth(); day++) {
      const date = first.date(day).format('YYYY-MM-DD');
      days.push({ day, date, hasEvents: eventDates.has(date) });
    }
    return { leading: (first.day() + 6) % 7, days };
  },

  // Last http(s) URL in a free-text field, as { href, domain }
  webLink: (text) => {
    const urls = String(text ?? '').match(/https?:\/\/[^\s<>]+/g);
    if (!urls) { return null; }
    try {
      const url = new URL(urls[urls.length - 1]);
      return { href: url.href, domain: url.hostname.replace(/^www\./, '') };
    } catch {
      return null;
    }
  },

  eventsOneOff: (events) => {
    return events.filter(event => {
      return event.recurring === false
    });
  },

  // TODO: When 11ty 2.0 released
  // https://www.11ty.dev/docs/filters/#asynchronous-universal-filters
  authorLookup: (authorId, allAuthors) => {
    if(!allAuthors) { return [] }
    return allAuthors.find((author) => parseInt(author.id) === parseInt(authorId))
  },

  // Posts or sermons by one person (both store the person's id as `author`)
  byAuthor: (items, authorId) => {
    if (!items) { return [] }
    return items.filter((item) => parseInt(item.author) === parseInt(authorId))
  },

  augmentedPageCheck: (pages, slug) => {
    if (!pages || !slug) { return;}
    return pages.find((page) => page.fileSlug === slug)
  },

  limit: (arr, count = 5) => {
    return arr.slice(0, count);
  },

  pageParent: (currentPage, allPages) => {
    if (currentPage.parent === 0) {
      return null;
    }

    return allPages.find((page) => page.id === currentPage.parent);
  },

  pageChildren: (currentPage, allPages) => {
    return allPages.filter((page) => currentPage.id === page.parent)
  },

  // Groups subpages under the sections set in the CMS, in section then page order
  groupBySection: (pages) => {
    const sections = new Map();
    const unsectioned = [];

    const sortedPages = [...pages].sort((a, b) =>
      a.menu_order - b.menu_order || a.title.localeCompare(b.title)
    );

    sortedPages.forEach((page) => {
      if (!page.section) {
        unsectioned.push(page);
        return;
      }

      const { name, slug, description, order } = page.section;

      if (!sections.has(slug)) {
        sections.set(slug, {
          name: ent.decode(name),
          slug,
          description: striptags(ent.decode(description || "")).trim(),
          order: order ?? Number.MAX_SAFE_INTEGER, // No order set, so goes last
          pages: [],
        });
      }

      sections.get(slug).pages.push(page);
    });

    return {
      sections: [...sections.values()]
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
        .map(({ order, ...section }) => section),
      unsectioned,
    };
  },

  sermonsInSeries: (series, allSermons) => {
    return allSermons.filter((sermon) => sermon.sermon_series.includes(series.id))
  },

  seriesLookup: (seriesId, allSeries) => {
    return allSeries.find((series) => series.id === seriesId);
  },

  entEncode: (str) => {
    return ent.encode(str);
  },

  // Back to plain text, e.g. for text that may or may not already be escaped
  entDecode: (str) => {
    if (!str) { return ""; }
    return ent.decode(String(str));
  },

  includes: (arr, key) => {
    return arr.includes(key)
  },

  // Returns true if key:value pair in array of objs
  // Used on servingTeams page
  includesFromKey: (arr, key, value) => {
    return arr.some(item => item[key] === value);
  },

  // Used in the serving teams page
  uniqueFromLists: (arr, key) => {
    // Get all the options
    const mapped= arr.flatMap(item => item[key]);
    // Return a unique set
    return [...new Set(mapped)];
  },

  randomNumber: function (min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },
}
