import { describe, expect, it } from 'vitest';
import { DAY, MINUTE, effectiveOffset, getZoneInfo, instantFromLocal, localTime, parseTime, sunLongitude } from './time';
import { cities, searchCities } from './cities';

describe('one instant, multiple local clocks', () => {
  const instant = Date.UTC(2026, 8, 18, 23, 30);
  it('links Seoul 08:30 to Bangkok 06:30', () => {
    const next = instantFromLocal(instant, 540, parseTime('08:30')!);
    expect(localTime(next, 540)).toBe('08:30');
    expect(localTime(next, 420)).toBe('06:30');
  });
  it('lets Bangkok become the editing reference and keeps Seoul synchronized', () => {
    const next = instantFromLocal(instant, 420, 14 * 60 + 10);
    expect(localTime(next, 420)).toBe('14:10');
    expect(localTime(next, 540)).toBe('16:10');
  });
  it('crosses midnight correctly in either direction', () => {
    const next = instantFromLocal(instant, 540, 30);
    expect(localTime(next, 420)).toBe('22:30');
    expect(localTime(next, 780)).toBe('04:30');
    expect(localTime(next + DAY, 540)).toBe('00:30');
    expect(localTime(next - 60 * MINUTE, 540)).toBe('23:30');
  });
  it('handles fractional time zones', () => {
    const next = instantFromLocal(instant, 540, 8 * 60 + 30);
    expect(localTime(next, 330)).toBe('05:00');
    expect(localTime(next, 345)).toBe('05:15');
    expect(localTime(next, -210)).toBe('20:00');
  });
  it('rejects impossible times and accepts midnight', () => {
    for (const value of ['24:00', '08:60', '-1:20', 'aa:bb', '', '8:3', '008:30']) expect(parseTime(value)).toBeNull();
    expect(parseTime('0:00')).toBe(0); expect(parseTime('23:59')).toBe(1439);
  });
});
describe('seasonal offset selection', () => {
  const summer = Date.UTC(2026, 6, 15), winter = Date.UTC(2026, 0, 15);
  it('exposes DST only for seasonal regions', () => {
    expect(getZoneInfo('Asia/Seoul', summer).observesDst).toBe(false);
    expect(getZoneInfo('Asia/Bangkok', summer).observesDst).toBe(false);
    expect(getZoneInfo('America/New_York', summer)).toMatchObject({ standard: -300, summer: -240, currentDst: true });
    expect(getZoneInfo('America/New_York', winter).currentDst).toBe(false);
  });
  it('handles opposite seasons and half-hour summer time', () => {
    expect(getZoneInfo('Australia/Sydney', winter).currentDst).toBe(true);
    expect(getZoneInfo('Australia/Sydney', summer).currentDst).toBe(false);
    const info = getZoneInfo('Australia/Lord_Howe', winter);
    expect(info.summer - info.standard).toBe(30);
  });
  it('manual DST changes the chosen local clock by the actual delta', () => {
    const info = getZoneInfo('Europe/London', summer);
    expect(effectiveOffset({ dst: true, zoneInfo: info }) - effectiveOffset({ dst: false, zoneInfo: info })).toBe(60);
  });
});
describe('sun movement', () => {
  it('moves west by 15 degrees an hour', () => {
    const start = Date.UTC(2026, 0, 1, 6);
    expect(sunLongitude(start)).toBe(90);
    expect(sunLongitude(start + 60 * MINUTE)).toBe(75);
    expect(sunLongitude(start + 6 * 60 * MINUTE)).toBe(0);
    expect(sunLongitude(start + DAY)).toBe(sunLongitude(start));
  });
});
describe('bilingual offline search', () => {
  it('supports Korean partial queries and country representatives', () => {
    expect(searchCities('서')[0].name).toBe('Seoul');
    expect(searchCities('태국')[0].name).toBe('Bangkok');
    expect(searchCities('한국')[0].name).toBe('Seoul');
    expect(searchCities('미국').length).toBe(8);
  });
  it('supports English names, aliases and accents', () => {
    expect(searchCities('seoul')[0].name).toBe('Seoul');
    expect(searchCities('뉴욕')[0].name).toBe('New York City');
    expect(searchCities('sao paulo')[0].name).toBe('São Paulo');
    expect(searchCities('zxzzxzzx')).toEqual([]);
  });
  it('has valid coordinates and supported IANA zones for every city', () => {
    for (const city of cities) {
      expect(city.lat).toBeGreaterThanOrEqual(-90); expect(city.lat).toBeLessThanOrEqual(90);
      expect(city.lon).toBeGreaterThanOrEqual(-180); expect(city.lon).toBeLessThanOrEqual(180);
      expect(() => new Intl.DateTimeFormat('en', { timeZone: city.zone })).not.toThrow();
    }
    expect(new Set(cities.map(c => c.id)).size).toBe(cities.length);
  });
});
