import { expect, describe, test } from '@jest/globals';
import { parseLocation } from '../../../src/_utils/events/location';

describe('Parse event location', () => {
  test('Handles no location', () => {
    expect(parseLocation(undefined)).toBe(null);
    expect(parseLocation('  ')).toBe(null);
  });

  test('Outlook format: drops region, country and London', () => {
    expect(parseLocation('Webber Street Day Centre (6-8 Webber Street Waterloo, London, Greater London, SE1 8QA, United Kingdom)')).toEqual({
      name: 'Webber Street Day Centre',
      address: '6-8 Webber Street Waterloo, SE1 8QA',
      postcode: 'SE1 8QA',
      mapQuery: 'Webber Street Day Centre (6-8 Webber Street Waterloo, London, Greater London, SE1 8QA, United Kingdom)',
    });
  });

  test('Keeps towns outside London', () => {
    expect(parseLocation('De Vere Horsley Estate (Ockham Road South, Leatherhead, Surrey, KT24 6DT, United Kingdom)').address)
      .toBe('Ockham Road South, Leatherhead, KT24 6DT');
  });

  test('Keeps commas in a bracketed venue name', () => {
    expect(parseLocation('Sacred Heart Catholic Secondary School, Camberwell (284 Camberwell New Rd, London, England, SE5 0RP, United Kingdom)')).toMatchObject({
      name: 'Sacred Heart Catholic Secondary School, Camberwell',
      address: '284 Camberwell New Rd, SE5 0RP',
    });
  });

  test('Hand-typed format with postcode after the town', () => {
    expect(parseLocation('Cafe Nero, 53 Marsham St, London SW1P 3DP.')).toMatchObject({
      name: 'Cafe Nero',
      address: '53 Marsham St, SW1P 3DP',
    });
    expect(parseLocation('University of Kent, Canterbury CT2 7NZ').address).toBe('Canterbury, CT2 7NZ');
  });

  test('Same venue typed two ways comes out the same', () => {
    const outlook = parseLocation('Hope Church Vauxhall (105 Tyers St, London, England, SE11 5HS, United Kingdom)');
    const typed = parseLocation('Hope Church Vauxhall, 105 Tyers St, London SE11 5HS, UK');
    expect(typed.name).toBe(outlook.name);
    expect(typed.address).toBe(outlook.address);
  });

  test('Uses the standard address for the church venues', () => {
    const variants = [
      'Ark Globe Academy (Harper Road, London, GB)',
      'Ark Globe Academy (London, England, United Kingdom)',
      'Globe Ark Academy, Harper Rd, London SE1 6AF',
      'Ark Globe Academy (Harper Rd, London, England, SE1 6, United Kingdom)',
    ];
    variants.forEach((variant) => {
      expect(parseLocation(variant)).toMatchObject({ name: 'Ark Globe Academy', address: 'Harper Road, SE1 6AF', postcode: 'SE1 6AF' });
    });

    expect(parseLocation('83b County Street, London, England, SE1 4AD, United Kingdom').name).toBe('Globe Office');
  });

  test('Keeps a partial postcode', () => {
    expect(parseLocation('The Venue (12 Some Rd, London, SE1 6, United Kingdom)').address).toBe('12 Some Rd, SE1 6');
  });

  test('Non-addresses keep their name and have no map', () => {
    expect(parseLocation('Zoom')).toEqual({ name: 'Zoom', address: '', postcode: null, mapQuery: null });
    expect(parseLocation('In homes across London')).toEqual({ name: 'In homes across London', address: '', postcode: null, mapQuery: null });
  });
});
