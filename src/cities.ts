import raw from './data/cities.json';
import type { City } from './types';
export const cities: City[] = raw;
const regionsKo = new Intl.DisplayNames(['ko'], { type: 'region' });
const regionsEn = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => regionsKo.of(code) || code;
export const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLocaleLowerCase().replace(/\s/g, '');
const synonyms: Record<string, string> = {
  KR: '한국 대한민국 남한 korea southkorea', US: '미국 usa america unitedstates',
  GB: '영국 잉글랜드 uk britain england', TH: '태국 thailand', JP: '일본 japan',
  VN: '베트남 vietnam', CZ: '체코 czech', TR: '터키 튀르키예 turkey turkiye',
  AU: '호주 오스트레일리아 australia', NZ: '뉴질랜드 newzealand', AE: '아랍에미리트 uae',
};
const index = cities.map(city => ({ city,
  ko: normalize(city.ko), en: normalize(city.name),
  aliases: normalize(city.aliases),
  country: normalize(`${countryName(city.country)} ${regionsEn.of(city.country)} ${synonyms[city.country] || ''}`),
}));
const popular = ['Seoul', 'Bangkok', 'Tokyo', 'London', 'New York City', 'Paris', 'Sydney', 'Dubai'];
export const suggestions = popular.map(name => cities.find(c => c.name === name)).filter((c): c is City => !!c);
export function searchCities(query: string): City[] {
  const q = normalize(query.trim());
  if (!q) return suggestions;
  return index.map(({ city, ko, en, aliases, country }) => {
    let score = 0;
    if (ko === q || en === q) score = 100;
    else if (ko.startsWith(q) || en.startsWith(q)) score = 80;
    else if (ko.includes(q) || en.includes(q)) score = 65;
    else if (aliases.includes(q)) score = 50;
    if (country.includes(q)) score = Math.max(score, city.capital ? 75 : 30);
    return { city, score };
  }).filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score || b.city.population - a.city.population)
    .slice(0, 8).map(r => r.city);
}
