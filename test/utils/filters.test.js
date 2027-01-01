import { jest, expect, describe, test } from '@jest/globals';
import { filters } from '../../src/_utils/11ty.filters';
import events from '../data/events.json';

describe('Format date', () => {
  const dateStr = "2024-04-27T10:30:00";
  const dateFormat = "dddd, D MMMM YYYY, h:mma";

  test('Format date defaults to year,month,day', () => {
    const formattedDate = filters.formatDate(dateStr);
    expect(formattedDate).toBe("2024-04-27");
  });

  test('Format date handles no input', () => {
    expect(filters.formatDate()).toBe(undefined);
  });

  test('Format date handles not a date', () => {
    const notDateStr = "Hello world";
    expect(filters.formatDate(notDateStr)).toBe(undefined);
  });

  test('Format date should accept different date formats', () => {
    const expectedStr = "Saturday, 27 April 2024, 10:30am";
    expect(filters.formatDate(dateStr, dateFormat)).toBe(expectedStr);
  });
});

describe('Globe date', () => {
  test('No ordinals or commas', () => {
    expect(filters.globeDate('2026-10-04T10:30:00Z')).toBe('Sunday 4 October 2026');
  });

  test('Accepts a shorter format', () => {
    expect(filters.globeDate('2026-10-04T10:30:00Z', 'dddd D MMMM')).toBe('Sunday 4 October');
  });

  test('Uses London time, so late UTC evenings in summer are the next day', () => {
    expect(filters.globeDate('2026-07-04T23:30:00Z')).toBe('Sunday 5 July 2026');
  });

  test('Handles no input or not a date', () => {
    expect(filters.globeDate()).toBe(undefined);
    expect(filters.globeDate('Hello world')).toBe(undefined);
  });
});

describe('Previous day', () => {
  test('Steps back one day, for the last day of an all-day event', () => {
    expect(filters.globeDate(filters.previousDay('2027-01-21T00:00:00Z'))).toBe('Wednesday 20 January 2027');
  });
});

describe('Format time', () => {
  test('Keeps the minutes on the hour', () => {
    expect(filters.formatTime('2027-01-20T19:00:00Z')).toBe('7.00pm');
  });

  test('Uses a full stop between hours and minutes', () => {
    expect(filters.formatTime('2027-01-20T10:30:00Z')).toBe('10.30am');
  });

  test('Shows London time in summer (BST)', () => {
    expect(filters.formatTime('2027-07-20T18:30:00Z')).toBe('7.30pm');
  });

  test('Handles no input or not a date', () => {
    expect(filters.formatTime()).toBe(undefined);
    expect(filters.formatTime('Hello world')).toBe(undefined);
  });
});

describe('Entity decode', () => {
  test('Turns escaped text back into plain text', () => {
    expect(filters.entDecode('Flood &amp; the next generation')).toBe('Flood & the next generation');
    expect(filters.entDecode('it&#8217;s')).toBe('it’s');
  });

  test('Leaves plain text alone', () => {
    expect(filters.entDecode('Rest & work')).toBe('Rest & work');
  });

  test('Handles no input', () => {
    expect(filters.entDecode()).toBe('');
  });
});

describe('Events this week', () => {
  test('Only return events happening in current week', () => {
    jest
      .useFakeTimers()
      .setSystemTime(new Date('2022-11-01'));

    const thisWeek = filters.eventThisWeek(events);
    expect(Array.isArray(thisWeek)).toBe(true);
    expect(thisWeek.length).toEqual(1);
    expect(thisWeek[0].title).toBe("Sunday Service");

    jest.useRealTimers();
  });
});

describe('Events in the future', () => {
  test('Only events in the future should be returned', () => {
    jest
      .useFakeTimers()
      .setSystemTime(new Date('2022-11-01'));

    const futureEvents = filters.eventsFuture(events);
    expect(Array.isArray(futureEvents)).toBe(true);
    expect(futureEvents.length).toEqual(3);

    jest.useRealTimers();
  });

  test('Only future events can be offset by days', () => {
    jest
      .useFakeTimers()
      .setSystemTime(new Date('2022-11-01'));

    const futureEvents = filters.eventsFuture(events, 7);
    expect(Array.isArray(futureEvents)).toBe(true);
    expect(futureEvents.length).toEqual(2);

    jest.useRealTimers();
  });

  test('Only future events can be offset by months', () => {
    jest
      .useFakeTimers()
      .setSystemTime(new Date('2022-11-01'));

    const futureEvents = filters.eventsFuture(events, 7, 'months');
    expect(Array.isArray(futureEvents)).toBe(true);
    expect(futureEvents.length).toEqual(1);

    jest.useRealTimers();
  });
});

describe('Event sorting', () => {
  test('Events should be sorted by start date', () => {
    const sortedEvents = filters.eventsSort(events);
    expect(Array.isArray(sortedEvents)).toBe(true);
    expect(sortedEvents.length).toEqual(4);
    expect(sortedEvents[0].startDate).toBe("2022-10-30T16:00:00+00:00");
    expect(sortedEvents[1].startDate).toBe("2022-11-06T16:00:00+00:00");
    expect(sortedEvents[2].startDate).toBe("2023-01-06T00:00:00+00:00");
    expect(sortedEvents[3].startDate).toBe("2024-04-27T10:30:00+01:00");
  })
})

describe('One off events', () => {
  test('Should fish out one off events', () => {
    const oneOffEvents = filters.eventsOneOff(events);
    expect(Array.isArray(oneOffEvents)).toBe(true);
    expect(oneOffEvents.length).toEqual(2);
    expect(oneOffEvents[0].recurring).toBeFalsy();
  });
});


describe('Limit filter', () => {
  test('Should limit the input array', () => {
    const inArr = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const outArr = filters.limit(inArr, 2);
    expect(outArr.length).toEqual(2);
    expect(outArr).toEqual([1, 2]);
  })
});

describe('Events by month', () => {
  const sorted = filters.eventsSort([...events]);

  test('Groups events by year and month, preserving order', () => {
    const months = filters.eventsByMonth(sorted);
    expect(months.map(m => m.key)).toEqual(['2022-10', '2022-11', '2023-01', '2024-04']);
    expect(months[0].events[0].startDate).toBe("2022-10-30T16:00:00+00:00");
    expect(months.every(m => m.events.length === 1)).toBe(true);
  });

  test('Same month in different years is grouped separately', () => {
    const months = filters.eventsByMonth([
      { startDate: '2026-12-20T16:00:00+00:00' },
      { startDate: '2027-12-19T16:00:00+00:00' },
    ]);
    expect(months.map(m => m.key)).toEqual(['2026-12', '2027-12']);
  });

  test('Handles no input', () => {
    expect(filters.eventsByMonth()).toEqual([]);
  });
});

describe('Month grid', () => {
  test('Builds a Monday-first grid for the month', () => {
    const grid = filters.monthGrid('2026-12');
    // 1 December 2026 is a Tuesday
    expect(grid.leading).toBe(1);
    expect(grid.days.length).toBe(31);
    expect(grid.days[0]).toEqual({ day: 1, date: '2026-12-01', hasEvents: false });
  });

  test('Month starting on a Monday has no leading blanks', () => {
    expect(filters.monthGrid('2026-06').leading).toBe(0);
  });

  test('Month starting on a Sunday has six leading blanks', () => {
    expect(filters.monthGrid('2026-11').leading).toBe(6);
  });

  test('Flags days with events', () => {
    const grid = filters.monthGrid('2022-11', events);
    const flagged = grid.days.filter(d => d.hasEvents).map(d => d.date);
    expect(flagged).toEqual(['2022-11-06']);
  });
});

describe('Web link', () => {
  test('Returns the href and domain without www', () => {
    expect(filters.webLink('https://www.meetup.com/free-english-conversation-cafe-london-bridge'))
      .toEqual({ href: 'https://www.meetup.com/free-english-conversation-cafe-london-bridge', domain: 'meetup.com' });
  });

  test('Uses the last URL when Outlook adds a bracketed link', () => {
    expect(filters.webLink('<https://co-mission.org/revive> https://forms.office.com/e/ZSBpk0BbkC'))
      .toEqual({ href: 'https://forms.office.com/e/ZSBpk0BbkC', domain: 'forms.office.com' });
  });

  test('Handles missing or non-URL input', () => {
    expect(filters.webLink()).toBe(null);
    expect(filters.webLink('see the website')).toBe(null);
  });
});

describe('Group by section', () => {
  const life = { name: 'Life together', slug: 'life-together', description: '', order: 1 };
  const following = { name: 'Following Jesus', slug: 'following-jesus', description: '', order: 2 };
  const noOrder = { name: 'Another', slug: 'another', description: '', order: null };
  const page = (title, section, menu_order = 0) => ({ title, section, menu_order });
  const titles = (pages) => pages.map((p) => p.title);

  test('Sections go in order, with unordered sections last', () => {
    const { sections } = filters.groupBySection([
      page('A', noOrder), page('B', following), page('C', life),
    ]);
    expect(sections.map((s) => s.name)).toEqual(['Life together', 'Following Jesus', 'Another']);
  });

  test('Sections with the same order go by name', () => {
    const { sections } = filters.groupBySection([
      page('A', life), page('B', { ...following, order: 1 }),
    ]);
    expect(sections.map((s) => s.name)).toEqual(['Following Jesus', 'Life together']);
  });

  test('Pages go by menu order, then title', () => {
    const { sections, unsectioned } = filters.groupBySection([
      page('Zebra', life, 1), page('Beta', life, 2), page('Alpha', life, 2),
      page('Two', null), page('One', null),
    ]);
    expect(titles(sections[0].pages)).toEqual(['Zebra', 'Alpha', 'Beta']);
    expect(titles(unsectioned)).toEqual(['One', 'Two']);
  });

  test('No sections when no page has one, or the CMS does not send the field', () => {
    const pages = [page('A', null), { title: 'B', menu_order: 0 }];
    const { sections, unsectioned } = filters.groupBySection(pages);
    expect(sections).toEqual([]);
    expect(titles(unsectioned)).toEqual(['A', 'B']);
  });

  test('Names and descriptions are plain text', () => {
    const { sections } = filters.groupBySection([
      page('A', { ...life, name: 'Life &amp; more', description: '<p>Meet &amp; eat</p>' }),
      page('B', following),
    ]);
    expect(sections[0].name).toBe('Life & more');
    expect(sections[0].description).toBe('Meet & eat');
    expect(sections[1].description).toBe('');
  });

  test('Leaves the original list alone', () => {
    const pages = [page('B', life), page('A', life)];
    filters.groupBySection(pages);
    expect(titles(pages)).toEqual(['B', 'A']);
  });
});
