import type { ClockItem, ZoneInfo } from './types';
export const MINUTE = 60_000;
export const DAY = 86_400_000;
export function zoneOffset(zone: string, instant: number): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
    .formatToParts(instant).find(p => p.type === 'timeZoneName')?.value || 'GMT';
  const match = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  return match ? (Number(match[2]) * 60 + Number(match[3] || 0)) * (match[1] === '-' ? -1 : 1) : 0;
}
const zoneCache = new Map<string, ZoneInfo>();
export function getZoneInfo(zone: string, now = Date.now()): ZoneInfo {
  const year = new Date(now).getUTCFullYear();
  const key = `${zone}:${year}`;
  let profile = zoneCache.get(key);
  if (!profile) {
    const offsets = Array.from({ length: 24 }, (_, i) => zoneOffset(zone, Date.UTC(year, Math.floor(i / 2), i % 2 ? 15 : 1, 12)));
    let standard = Math.min(...offsets), summer = Math.max(...offsets);
    // Morocco's Ramadan suspension is not an opt-in summer-time system.
    if (['Africa/Casablanca', 'Africa/El_Aaiun'].includes(zone)) standard = summer = zoneOffset(zone, now);
    profile = { standard, summer, observesDst: standard !== summer, currentDst: false };
    zoneCache.set(key, profile);
  }
  return { ...profile, currentDst: profile.observesDst && zoneOffset(zone, now) === profile.summer };
}
export function effectiveOffset(item: Pick<ClockItem, 'dst' | 'zoneInfo'>): number {
  return item.dst ? item.zoneInfo.summer : item.zoneInfo.standard;
}
export function localTime(instant: number, offset: number): string {
  const date = new Date(instant + offset * MINUTE);
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}
export function parseTime(value: string): number | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match || +match[1] > 23 || +match[2] > 59) return null;
  return +match[1] * 60 + +match[2];
}
export function instantFromLocal(instant: number, offset: number, minutes: number): number {
  const localDay = Math.floor((instant + offset * MINUTE) / DAY);
  return localDay * DAY + (minutes - offset) * MINUTE;
}
export function offsetLabel(offset: number): string {
  const abs = Math.abs(offset);
  return `UTC${offset < 0 ? '−' : '+'}${Math.floor(abs / 60)}${abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : ''}`;
}
export function differenceLabel(diff: number): string {
  if (!diff) return '같은 시간';
  const abs = Math.abs(diff), hours = Math.floor(abs / 60), minutes = abs % 60;
  return `${hours ? `${hours}시간` : ''}${hours && minutes ? ' ' : ''}${minutes ? `${minutes}분` : ''} ${diff < 0 ? '전' : '후'}`;
}
export function differenceNumber(diff: number): string {
  if (!diff) return '±0h';
  const abs = Math.abs(diff);
  return `${diff < 0 ? '−' : '+'}${Math.floor(abs / 60)}${abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : ''}h`;
}
export function speedMultiplier(value: number): number { return Math.pow(5400, value / 100) }
export function sunLongitude(instant: number): number {
  return 180 - (((instant % DAY) + DAY) % DAY) / DAY * 360;
}
