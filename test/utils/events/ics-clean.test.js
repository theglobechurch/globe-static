import { expect, describe, test } from '@jest/globals';
import { cleanCalendarText } from '../../../src/_utils/events/ics-clean';

const cal = (...lines) => ['BEGIN:VCALENDAR', ...lines, 'END:VCALENDAR'].join('\r\n');

describe('cleanCalendarText', () => {
  test('Renames the calendar', () => {
    expect(cleanCalendarText(cal('X-WR-CALNAME:Globe Website (PUBLIC)')))
      .toBe(cal('X-WR-CALNAME:The Globe Church Events'));
  });

  test('Strips front matter from descriptions', () => {
    const input = cal('DESCRIPTION:---\\ntags: [music]\\n---\\nCome and sing\\, all welcome');
    expect(cleanCalendarText(input)).toBe(cal('DESCRIPTION:Come and sing\\, all welcome'));
  });

  test('Strips HTML blobs from descriptions', () => {
    const input = cal('DESCRIPTION:<html><body>Hello<br>World</body></html>');
    expect(cleanCalendarText(input)).toBe(cal('DESCRIPTION:Hello\\nWorld'));
  });

  test('Unfolds long lines before cleaning', () => {
    const input = cal('DESCRIPTION:---\\ntags: [mu', ' sic]\\n---\\nBody');
    expect(cleanCalendarText(input)).toBe(cal('DESCRIPTION:Body'));
  });

  test('Keeps description parameters', () => {
    const input = cal('DESCRIPTION;LANGUAGE=en-GB:Plain text\\; nothing to strip');
    expect(cleanCalendarText(input)).toBe(input);
  });

  test('Leaves other properties alone', () => {
    const input = cal('SUMMARY:Tea\\, Toast', 'LOCATION:The Globe\\, London');
    expect(cleanCalendarText(input)).toBe(input);
  });
});
