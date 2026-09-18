"""Build a compact, offline city index from GeoNames cities15000 (CC BY 4.0)."""
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Preferred Korean names and search synonyms for frequently visited destinations.
NAMES = {
 'Seoul': '서울', 'Busan': '부산', 'Incheon': '인천', 'Jeju City': '제주',
 'Bangkok': '방콕', 'Chiang Mai': '치앙마이', 'Phuket': '푸껫 푸켓', 'Pattaya': '파타야',
 'Tokyo': '도쿄 동경', 'Osaka': '오사카', 'Kyoto': '교토', 'Fukuoka': '후쿠오카', 'Sapporo': '삿포로',
 'New York City': '뉴욕 뉴욕시 New York NYC', 'Los Angeles': '로스앤젤레스 로스엔젤레스 LA',
 'San Francisco': '샌프란시스코', 'Chicago': '시카고', 'Honolulu': '호놀룰루 하와이 Hawaii',
 'London': '런던', 'Paris': '파리', 'Berlin': '베를린', 'Rome': '로마', 'Madrid': '마드리드',
 'Barcelona': '바르셀로나', 'Lisbon': '리스본', 'Prague': '프라하', 'Vienna': '빈 비엔나',
 'Sydney': '시드니', 'Melbourne': '멜버른', 'Brisbane': '브리즈번', 'Perth': '퍼스',
 'Auckland': '오클랜드', 'Wellington': '웰링턴', 'Queenstown': '퀸스타운',
 'Singapore': '싱가포르', 'Hong Kong': '홍콩', 'Taipei': '타이베이 대만 Taipei',
 'Shanghai': '상하이', 'Beijing': '베이징 북경', 'Hanoi': '하노이', 'Da Nang': '다낭',
 'Ho Chi Minh City': '호찌민 호치민 사이공', 'Denpasar': '덴파사르 발리 Bali',
 'Jakarta': '자카르타', 'Kuala Lumpur': '쿠알라룸푸르', 'Manila': '마닐라', 'Cebu City': '세부',
 'Dubai': '두바이', 'Abu Dhabi': '아부다비', 'Istanbul': '이스탄불', 'Antalya': '안탈리아',
 'New Delhi': '뉴델리', 'Delhi': '델리', 'Mumbai': '뭄바이', 'Kathmandu': '카트만두',
 'Toronto': '토론토', 'Vancouver': '밴쿠버', 'Montréal': '몬트리올', 'Montreal': '몬트리올',
 'Mexico City': '멕시코시티', 'São Paulo': '상파울루', 'Rio de Janeiro': '리우데자네이루',
 'Buenos Aires': '부에노스아이레스', 'Lima': '리마', 'Santiago': '산티아고',
 'Cairo': '카이로', 'Cape Town': '케이프타운', 'Johannesburg': '요하네스버그',
 'Nairobi': '나이로비', 'Moscow': '모스크바', 'Reykjavík': '레이캬비크',
 'Dublin': '더블린', 'Helsinki': '헬싱키', 'Stockholm': '스톡홀름',
 'Amsterdam': '암스테르담', 'Zürich': '취리히', 'Zurich': '취리히',
 'Seattle': '시애틀', 'Boston': '보스턴', 'Washington': '워싱턴', 'Las Vegas': '라스베이거스',
 'Anchorage': '앵커리지 알래스카 Alaska', 'Tehran': '테헤란', 'Yangon': '양곤',
}
FEATURE_PRIORITY = {'PPLC': 10, 'PPLA': 4}
rows = []
with zipfile.ZipFile(ROOT / '.cache-cities.zip') as archive:
    for line in archive.read('cities15000.txt').decode('utf-8').splitlines():
        cols = line.split('\t')
        ident, name, ascii_name, alt, lat, lon, _, feature, country = cols[:9]
        population, zone = int(cols[14]), cols[17]
        preferred = NAMES.get(name, NAMES.get(ascii_name, ''))
        if population < 100000 and feature != 'PPLC' and not preferred:
            continue
        korean = [a for a in alt.split(',') if re.search('[가-힣]', a)]
        ko = preferred.split(' ')[0] if preferred else (korean[0] if korean else name)
        aliases = list(dict.fromkeys([name, ascii_name, *korean, *preferred.split(' ')]))
        # Keep alternate romanized spellings, useful when accents are omitted.
        aliases.extend(a for a in alt.split(',') if re.fullmatch(r'[A-Za-z .\-]+', a))
        rows.append({'id': ident, 'name': name, 'ko': ko, 'country': country,
                     'lat': float(lat), 'lon': float(lon), 'zone': zone,
                     'population': population, 'capital': feature == 'PPLC',
                     'aliases': ' '.join(dict.fromkeys(aliases))})
rows.sort(key=lambda r: r['population'], reverse=True)
(ROOT / 'src/data/cities.json').write_text(json.dumps(rows, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'Built offline index: {len(rows)} cities in {len(set(r["country"] for r in rows))} countries/territories.')
