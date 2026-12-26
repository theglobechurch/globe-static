import { jest, expect, describe, test, afterEach } from '@jest/globals';
import { parseEvents, dedupeEvents, eventBuilder } from '../../../src/_utils/events/parser';
import { filters } from '../../../src/_utils/11ty.filters';

// Fixed "now" so the recurrence window (-3/+4 months) is deterministic.
// Winter dates keep London time == UTC, so tests don't depend on the
// machine's timezone.
const NOW = new Date('2027-01-15T12:00:00Z');

const ics = (...vevents) => [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Test//EN',
  'X-WR-CALNAME:Globe Website (PUBLIC)',
  ...vevents,
  'END:VCALENDAR',
].join('\r\n');

let uid = 0;
const vevent = ({ summary, start, end, description, location, extra = [] }) => [
  'BEGIN:VEVENT',
  `UID:test-${++uid}@example.com`,
  `SUMMARY:${summary}`,
  // A date with no time (20270120) is an all-day event
  `DTSTART${start.includes('T') ? '' : ';VALUE=DATE'}:${start}`,
  `DTEND${end.includes('T') ? '' : ';VALUE=DATE'}:${end}`,
  ...(description ? [`DESCRIPTION:${description}`] : []),
  ...(location ? [`LOCATION:${location}`] : []),
  ...extra,
  'END:VEVENT',
].join('\r\n');

// Same as the permalink in src/calendar/event.njk
const keyOf = (event) => `${filters.formatDate(event.startDate)}/${event.slug}`;

// Minimal built event, as eventBuilder would return it
const built = (title, startDate, extra = {}) => eventBuilder({
  summary: title,
  start: new Date(startDate),
  end: new Date(new Date(startDate).getTime() + 60 * 60 * 1000),
  ...extra,
});

describe('eventBuilder', () => {
  test('Builds slug and url from the summary and date', () => {
    const event = built('Prayer Meeting', '2027-01-20T10:00:00Z');

    expect(event).toMatchObject({
      title: 'Prayer Meeting',
      slug: 'prayer-meeting',
      url: '/calendar/2027-01-20/prayer-meeting/',
      duration: 'an hour',
      recurring: false,
    });
    expect(event.startDate.substring(0, 19)).toBe('2027-01-20T10:00:00');
  });

  test('Decodes HTML entities in the title', () => {
    expect(built('Tea &amp; Toast', '2027-01-20T10:00:00Z').title).toBe('Tea & Toast');
  });

  test('Front matter in the description becomes data, canonical overrides url', () => {
    const event = built('Carols', '2027-01-20T10:00:00Z', {
      description: '---\ncanonical: https://example.com/carols\ntags: [music]\n---\nCome and sing',
    });

    expect(event.url).toBe('https://example.com/carols');
    expect(event.data.tags).toEqual(['music']);
    expect(event.body.trim()).toBe('Come and sing');
  });

  test('Strips HTML blobs before reading front matter', () => {
    const event = built('Carols', '2027-01-20T10:00:00Z', {
      description: '<html><body>---<br>tags: [music]<br>---<br>Hello</body></html>',
    });

    expect(event.data.tags).toEqual(['music']);
    expect(event.body.trim()).toBe('Hello');
  });

  test('Copes with no description', () => {
    expect(built('Quiet Day', '2027-01-20T10:00:00Z').body).toBe('');
  });
});

describe('parseEvents', () => {
  test('Parses a single event and ignores the calendar wrapper', () => {
    const events = parseEvents(ics(vevent({
      summary: 'Prayer Meeting',
      start: '20270120T100000Z',
      end: '20270120T110000Z',
      location: 'The Globe Church',
    })), NOW);

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      title: 'Prayer Meeting',
      location: 'The Globe Church',
      recurring: false,
    });
  });

  test('Marks all-day events, and only those', () => {
    const events = parseEvents(ics(
      vevent({ summary: 'Away Day', start: '20270120', end: '20270121' }),
      vevent({ summary: 'Prayer Meeting', start: '20270120T100000Z', end: '20270120T110000Z' }),
    ), NOW);

    const allDay = Object.fromEntries(events.map((event) => [event.title, event.allDay]));
    expect(allDay).toEqual({ 'Away Day': true, 'Prayer Meeting': false });
  });

  test('Recurring all-day events stay all-day', () => {
    const events = parseEvents(ics(vevent({
      summary: 'Fast Day',
      start: '20270104',
      end: '20270105',
      extra: ['RRULE:FREQ=WEEKLY;COUNT=4'],
    })), NOW);

    expect(events).toHaveLength(4);
    expect(events.every((event) => event.allDay)).toBe(true);
  });

  test('Expands a weekly event only within the -3/+4 month window', () => {
    const events = parseEvents(ics(vevent({
      summary: 'Weekly',
      start: '20260101T100000Z',
      end: '20260101T110000Z',
      extra: ['RRULE:FREQ=WEEKLY;COUNT=200'],
    })), NOW);

    const dates = events.map((event) => event.startDate.substring(0, 10));

    expect(events.every((event) => event.recurring)).toBe(true);
    expect(dates[0] >= '2026-10-15').toBe(true);
    expect(dates.at(-1) <= '2027-05-15').toBe(true);
    // ~7 months of weeks
    expect(events.length).toBeGreaterThanOrEqual(29);
    expect(events.length).toBeLessThanOrEqual(31);
    expect(events.every((event) => event.duration === 'an hour')).toBe(true);
  });

  test('Skips excluded dates', () => {
    const events = parseEvents(ics(vevent({
      summary: 'Weekly',
      start: '20270106T100000Z',
      end: '20270106T110000Z',
      extra: ['RRULE:FREQ=WEEKLY;COUNT=3', 'EXDATE:20270113T100000Z'],
    })), NOW);

    expect(events.map((event) => event.startDate.substring(0, 10))).toEqual(['2027-01-06', '2027-01-20']);
  });

  test('Uses the start and end of an overridden occurrence', () => {
    const master = vevent({
      summary: 'Weekly',
      start: '20270106T100000Z',
      end: '20270106T110000Z',
      extra: ['RRULE:FREQ=WEEKLY;COUNT=3'],
    });
    const masterUid = master.match(/UID:(.*)/)[1];
    const override = [
      'BEGIN:VEVENT',
      `UID:${masterUid}`,
      'RECURRENCE-ID:20270113T100000Z',
      'SUMMARY:Weekly (moved)',
      'DTSTART:20270113T140000Z',
      'DTEND:20270113T170000Z',
      'END:VEVENT',
    ].join('\r\n');

    const events = parseEvents(ics(master, override), NOW);
    const moved = events.find((event) => event.title === 'Weekly (moved)');

    expect(events).toHaveLength(3);
    expect(moved.startDate.substring(0, 19)).toBe('2027-01-13T14:00:00');
    expect(moved.endDate.substring(0, 19)).toBe('2027-01-13T17:00:00');
    expect(moved.duration).toBe('3 hours');

    // Occurrences after the override are unaffected
    const last = events.find((event) => event.startDate.startsWith('2027-01-20'));
    expect(last.title).toBe('Weekly');
    expect(last.startDate.substring(11, 19)).toBe('10:00:00');
    expect(last.duration).toBe('an hour');
  });
});

describe('dedupeEvents', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  afterEach(() => warn.mockClear());

  test('Drops an exact duplicate (same name, same start)', () => {
    const a = built('Prayer Meeting', '2027-01-20T10:00:00Z');
    const b = built('Prayer Meeting', '2027-01-20T10:00:00Z');

    expect(dedupeEvents([a, b])).toEqual([a]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test('Adds the start time to the slug for the same name at a different time', () => {
    const morning = built('Prayer Meeting', '2027-01-20T10:00:00Z');
    const afternoon = built('Prayer Meeting', '2027-01-20T14:00:00Z');

    const result = dedupeEvents([morning, afternoon]);

    expect(result.map((event) => [event.slug, event.url])).toEqual([
      ['prayer-meeting', '/calendar/2027-01-20/prayer-meeting/'],
      ['prayer-meeting-14-00', '/calendar/2027-01-20/prayer-meeting-14-00/'],
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  test('Works for three or more', () => {
    const result = dedupeEvents([
      built('Talk', '2027-01-20T10:00:00Z'),
      built('Talk', '2027-01-20T12:00:00Z'),
      built('Talk', '2027-01-20T14:00:00Z'),
    ]);

    expect(result.map((event) => event.slug)).toEqual(['talk', 'talk-12-00', 'talk-14-00']);
  });

  test('The earliest event keeps the plain slug whatever the feed order', () => {
    const result = dedupeEvents([
      built('Talk', '2027-01-20T14:00:00Z'),
      built('Talk', '2027-01-20T10:00:00Z'),
    ]);

    expect(result.map((event) => [event.startDate.substring(11, 16), event.slug])).toEqual([
      ['10:00', 'talk'],
      ['14:00', 'talk-14-00'],
    ]);
  });

  test('Leaves the same name on different dates alone', () => {
    const events = [
      built('Talk', '2027-01-20T10:00:00Z'),
      built('Talk', '2027-01-21T10:00:00Z'),
    ];

    expect(dedupeEvents(events).map((event) => event.slug)).toEqual(['talk', 'talk']);
  });

  test('Keeps a canonical url when re-slugging', () => {
    const description = '---\ncanonical: https://example.com/talk\n---\n';
    const result = dedupeEvents([
      built('Talk', '2027-01-20T10:00:00Z', { description }),
      built('Talk', '2027-01-20T14:00:00Z', { description }),
    ]);

    expect(result[1]).toMatchObject({ slug: 'talk-14-00', url: 'https://example.com/talk' });
  });

  test('Uses London time, including in summer (BST)', () => {
    const result = dedupeEvents([
      built('Talk', '2027-07-20T09:00:00Z'),
      built('Talk', '2027-07-20T13:00:00Z'),
    ]);

    expect(result[1].slug).toBe('talk-14-00');
  });

  test('Same hour and minute but different seconds still get unique slugs', () => {
    const result = dedupeEvents([
      built('Talk', '2027-01-20T10:00:00Z'),
      built('Talk', '2027-01-20T14:00:00Z'),
      built('Talk', '2027-01-20T14:00:30Z'),
    ]);

    expect(result.map((event) => event.slug)).toEqual(['talk', 'talk-14-00', 'talk-14-00-1']);
  });

  test("Doesn't collide with an event that is really called 'Talk 14:00'", () => {
    const result = dedupeEvents([
      built('Talk', '2027-01-20T10:00:00Z'),
      built('Talk 14:00', '2027-01-20T12:30:00Z'),
      built('Talk', '2027-01-20T14:00:00Z'),
    ]);

    const keys = result.map(keyOf);
    expect(new Set(keys).size).toBe(3);
    expect(result.map((event) => event.slug)).toEqual(['talk', 'talk-14-00', 'talk-14-00-1']);
  });

  test("Doesn't mutate its input", () => {
    const events = [
      built('Talk', '2027-01-20T14:00:00Z'),
      built('Talk', '2027-01-20T10:00:00Z'),
    ];
    const before = structuredClone(events);

    dedupeEvents(events);

    expect(events).toEqual(before);
  });
});

describe('parseEvents + dedupeEvents', () => {
  test('Same-named events on one day get unique permalinks', () => {
    const events = dedupeEvents(parseEvents(ics(
      vevent({ summary: 'Prayer Meeting', start: '20270120T100000Z', end: '20270120T110000Z' }),
      vevent({ summary: 'Prayer Meeting', start: '20270120T140000Z', end: '20270120T150000Z' }),
      vevent({ summary: 'Prayer Meeting', start: '20270120T140000Z', end: '20270120T150000Z' }),
    ), NOW));

    const keys = events.map(keyOf);
    expect(keys).toEqual(['2027-01-20/prayer-meeting', '2027-01-20/prayer-meeting-14-00']);
  });
});
