export interface City {
  id: string; name: string; ko: string; country: string; lat: number; lon: number;
  zone: string; population: number; capital: boolean; aliases: string;
}
export interface ZoneInfo { standard: number; summer: number; observesDst: boolean; currentDst: boolean }
export interface ClockItem { city: City; dst: boolean; zoneInfo: ZoneInfo; color: string; x: number; y: number; width: number }
export interface ProjectedPin { id: string; x: number; y: number; visible: boolean; color: string }
