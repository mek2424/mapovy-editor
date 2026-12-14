// Sestavení stylu MapLibre z „receptu“ (nastavení šablony) a převod zpět.
// Recept ukládá jen rozdíly proti podkladovému stylu OpenFreeMap, proto je malý
// a vejde se do jedné buňky Google tabulky.

import { STATY, REGIONY, OPRAVY } from './nazvy.js';

export const ZAKLADY = {
  liberty: { nazev: 'Liberty', popis: 'Barevná mapa, výchozí pro všechny šablony', soubor: 'data/liberty.json' },
  positron: { nazev: 'Positron', popis: 'Světle šedá, tlumená', soubor: 'data/positron.json' },
  bright: { nazev: 'Bright', popis: 'Výrazná barevná mapa', soubor: 'data/bright.json' },
  // Fantasy podklad přes Evropu (Hobitín = Oxford). Zdroje dat má styl v sobě jako GeoJSON v data/stredozem/.
  // smysleny: bez sporných území ČT (jinak by se do Středozemě dostal třeba Kaliningrad).
  stredozem: { nazev: 'Středozem', popis: 'Pán prstenů, názvy anglicky, poloha přes Evropu', soubor: 'data/stredozem.json', smysleny: true },
};

// Vlastní zdroje, které se při stažení stylu vloží přímo do souboru.
export const MISTNI_ZDROJE = {
  kraje_hranice: { nazev: 'Hranice krajů ČR', soubor: 'data/kraje_hranice.geojson' },
  kraje_nazvy: { nazev: 'Názvy krajů ČR', soubor: 'data/kraje_nazvy.geojson' },
  // ?v=… při každé změně dat zvýšit, jinak prohlížeč drží starou verzi z mezipaměti.
  sporna_uzemi: { nazev: 'Sporná území (úpravy redakce)', soubor: 'data/sporna_uzemi.geojson?v=2' },
};

// Popisky vždy česky: český název, jinak místní název latinkou, jinak původní.
export const CESKY_NAZEV = ['coalesce', ['get', 'name:cs'], ['get', 'name:latin'], ['get', 'name']];

// Slovníky {český název: [klíče]} → rychlé hledání klíč → český název (pro klik v mapě).
const naMapu = (skupiny) => new Map(Object.entries(skupiny).flatMap(([cz, klice]) => klice.map((k) => [k, cz])));
const STATY_MAPA = naMapu(STATY);
const REGIONY_MAPA = naMapu(REGIONY);

// ---------------------------------------------------------------- exonyma sídel
// OSM má v name:cs i archaické tvary (Inšpruk, Řezno, Štýrský Hradec, Pětikostelí…).
// U sídel v Evropě, jejichž místní název je latinkou, se český tvar použije, jen když je
// v tomto seznamu běžně užívaných názvů (nebo je částí místního názvu, např. Brusel
// v „Bruxelles - Brussel“). Jinak zůstane místní název. Mimo Evropu a u místních názvů
// v jiném písmu (Moskva, Peking, Bombaj) se český tvar používá vždy.
export const POVOLENA_EXONYMA = [
  // Německo, Rakousko, Švýcarsko
  'Berlín', 'Hamburk', 'Brémy', 'Mnichov', 'Norimberk', 'Drážďany', 'Lipsko', 'Kolín nad Rýnem',
  'Frankfurt nad Mohanem', 'Frankfurt nad Odrou', 'Magdeburk', 'Vídeň', 'Linec', 'Salcburk',
  'Curych', 'Ženeva', 'Basilej', 'Lucern',
  // Itálie, Vatikán, Monako
  'Řím', 'Milán', 'Benátky', 'Florencie', 'Neapol', 'Janov', 'Turín', 'Terst', 'Syrakusy', 'Vatikán', 'Monako',
  // západ a sever Evropy
  'Paříž', 'Štrasburk', 'Dunkerk', 'Londýn', 'Brusel', 'Antverpy', 'Bruggy', 'Lutych', 'Haag', 'Lucemburk',
  'Lisabon', 'Valencie', 'Kodaň', 'Helsinky', 'Riga',
  // Polsko
  'Varšava', 'Krakov', 'Vratislav', 'Gdaňsk', 'Gdyně', 'Štětín', 'Katovice', 'Poznaň', 'Lodž', 'Toruň',
  'Opolí', 'Čenstochová', 'Bělostok', 'Těšín',
  // Maďarsko, Rumunsko, Moldavsko, Balkán, Turecko
  'Budapešť', 'Debrecín', 'Segedín', 'Miškovec', 'Šoproň', 'Bukurešť', 'Kluž', 'Brašov', 'Ploješť', 'Konstanca',
  'Kišiněv', 'Záhřeb', 'Lublaň', 'Dubrovník', 'Priština', 'Tirana', 'Istanbul',
  // jen jiný přepis (bez diakritiky apod.)
  'Malaga', 'Ibiza', 'Palma de Mallorca', 'San Sebastián', 'Kingston upon Hull',
];
// Archaické tvary u sídel s místním názvem v jiném písmu → místní název latinkou.
export const ZAKAZANA_EXONYMA = ['Nový Sad'];
// Hrubý obdélník Evropy (vč. Islandu, Kanárských ostrovů a Turecka po 45° v. d.).
const EVROPA = { type: 'Polygon', coordinates: [[[-32, 27], [45, 27], [45, 72], [-32, 72], [-32, 27]]] };
const POVOLENA_SET = new Set(POVOLENA_EXONYMA);

export const NAZEV_SIDLA = ['case',
  ['all', ['has', 'name:cs'], ['==', ['get', 'name'], ['get', 'name:latin']], ['within', EVROPA],
    ['!', ['in', ['to-string', ['get', 'name:cs']], ['literal', POVOLENA_EXONYMA]]],
    ['!', ['in', ['to-string', ['get', 'name:cs']], ['to-string', ['get', 'name']]]]],
  ['get', 'name'],
  ['in', ['to-string', ['coalesce', ['get', 'name:cs'], '']], ['literal', ZAKAZANA_EXONYMA]], ['coalesce', ['get', 'name:latin'], ['get', 'name']],
  CESKY_NAZEV];

const vEvrope = (g) => {
  const c = g?.type === 'Point' ? g.coordinates : null;
  return !c || (c[0] >= -32 && c[0] <= 45 && c[1] >= 27 && c[1] <= 72);
};
function nazevSidlaJS(p, g) {
  const cs = p['name:cs'];
  if (cs && p.name === p['name:latin'] && vEvrope(g) && !POVOLENA_SET.has(cs) && !String(p.name).includes(cs)) return p.name;
  if (cs && ZAKAZANA_EXONYMA.includes(cs)) return p['name:latin'] || p.name;
  return cs || p['name:latin'] || p.name || p.nazev || null;
}

const jeVrstvaStatu = (l) => /^label_country/.test(l.id) || /"class"\],"country"/.test(JSON.stringify(l.filter || ''));
const jeVrstvaRegionu = (l) => l.id === 'label_state' || /"class"\],"state"/.test(JSON.stringify(l.filter || ''));

function matchZeSkupin(vstup, skupiny, vychozi) {
  const e = ['match', vstup];
  for (const [cz, klice] of Object.entries(skupiny)) {
    if (!klice.length) continue;
    e.push(klice.length === 1 ? klice[0] : klice, cz);
  }
  if (e.length === 2) return vychozi;
  e.push(vychozi);
  return e;
}

// Základní (český) název popisku podle vrstvy: státy podle kódu, regiony podle slovníku.
export function zakladNazvu(l) {
  if (jeVrstvaStatu(l)) return matchZeSkupin(['coalesce', ['get', 'iso_a2'], ''], STATY, CESKY_NAZEV);
  if (jeVrstvaRegionu(l)) return matchZeSkupin(['get', 'name'], REGIONY, CESKY_NAZEV);
  if (l['source-layer'] === 'place') return NAZEV_SIDLA;
  return CESKY_NAZEV;
}

// Totéž v JavaScriptu – pro název, na který se kliklo v mapě.
export function zakladNazvuPrvku(p, l, geometrie) {
  if (l && jeVrstvaStatu(l) && STATY_MAPA.has(p.iso_a2)) return STATY_MAPA.get(p.iso_a2);
  if (l && jeVrstvaRegionu(l) && REGIONY_MAPA.has(p.name)) return REGIONY_MAPA.get(p.name);
  if (l && l['source-layer'] === 'place' && !jeVrstvaStatu(l) && !jeVrstvaRegionu(l)) return nazevSidlaJS(p, geometrie);
  return p['name:cs'] || p['name:latin'] || p.name || p.nazev || null;
}

// Všechna přejmenování: opravy z kódu < výchozí týmu < tato mapa.
export function vsechnaPrejmenovani(recept, tymove = {}) {
  const v = { ...OPRAVY, ...(tymove || {}), ...(recept?.popisky?.prejmenovane || {}) };
  for (const [k, n] of Object.entries(v)) if (!n || n === k) delete v[k];
  return v;
}

function sPrejmenovanim(zaklad, prejm) {
  const skupiny = {};
  for (const [k, n] of Object.entries(prejm)) (skupiny[n] = skupiny[n] || []).push(k);
  if (!Object.keys(skupiny).length) return zaklad;
  return ['let', 'nazev', zaklad, matchZeSkupin(['var', 'nazev'], skupiny, ['var', 'nazev'])];
}

// ---------------------------------------------------------------- sporná území (rozhodnutí redakce)
// Popisky regionů, které vyjadřují jen ruský nárok (OSM je má vedle ukrajinských), a regiony,
// které nahrazují vlastní popisky s příslušností (Kaliningrad, Nachičevan).
const SKRYTE_REGIONY = ['Республика Крым', 'город Севастополь', 'Севастополь',
  'Калининградская область', 'Kaliningrad', 'Naxçıvan', 'Naxçıvan Muxtar Respublikası'];
const SPORNY_NAZEV = ['to-string', ['coalesce', ['get', 'disputed_name'], '']];
// Sporné úseky, které se kreslí jako běžná státní hranice (plnou čarou).
const PLNE_SPORNE = ['ArunachalPradesh', 'Bhutan-China', "China'sclaimedborder", 'disputedborder(BT-CN)', 'KutoeGewog,LhuentseBhutan'];
const jeOsetie = ['in', 'Осет', SPORNY_NAZEV];
const SPORNE_JAKO_STATNI = ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1],
  ['any', jeOsetie, ['in', SPORNY_NAZEV, ['literal', PLNE_SPORNE]]]];
// Hranice Arunáčalpradéše s Ásámem je vnitřní hranice Indie.
const SPORNE_JAKO_VNITRNI = ['all', ['==', SPORNY_NAZEV, 'ArunachalPradesh'], ['==', ['get', 'admin_level'], 4]];
const SPORNE_SKRYT = ['any', jeOsetie, ['in', SPORNY_NAZEV, ['literal', PLNE_SPORNE]]];
// V malých přiblíženích (dlaždice do z4) nemají sporné čáry názvy ani nároky a jsou sloučené
// po celých oblastech. Proto se skrývají podle polohy (celé uvnitř obdélníků) a potřebné
// části jsou překreslené ze zdroje sporna_uzemi: Bhútán a Arunáčalpradéš plně, ostatní tečkovaně.
const obdelnik = ([x1, y1, x2, y2]) => [[[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]]];
const MALE_Z5 = { type: 'MultiPolygon', coordinates: [[88.5, 26.5, 97.6, 29.6], [77.5, 30.4, 80.4, 35.7], [33, 44.5, 37.2, 46.5]].map(obdelnik) };
const MALE_Z3 = { type: 'MultiPolygon', coordinates: [[88.5, 26.5, 97.6, 29.6], [77.5, 30.4, 80.4, 35.7], [33, 44.5, 37.2, 46.5],
  [145, 43, 146.2, 45], [27.5, 9, 29.3, 9.9], [34.2, 4.4, 36.1, 5.7], [34.1, 31.1, 34.7, 31.7], [35, 33, 35.95, 33.5],
  [34.8, 31.3, 35.7, 32.6], [47.8, 7.8, 49.1, 11.4]].map(obdelnik) };
const SPORNE_SKRYT_MALE = ['any', ['all', ['<', ['zoom'], 5], ['within', MALE_Z5]], ['all', ['<', ['zoom'], 3], ['within', MALE_Z3]]];

const jeHraniceVrstva = (l) => l.type === 'line' && l['source-layer'] === 'boundary';
export function upravSpornaUzemi(l) {
  const pridat = (podminka) => { l.filter = l.filter ? ['all', l.filter, podminka] : podminka; };
  const nebo = (podminka) => { if (l.filter) l.filter = ['any', l.filter, podminka]; };
  if (jeHraniceVrstva(l)) {
    const f = JSON.stringify(l.filter || '');
    if (/disputed/.test(l.id) || /\["==",\["get","disputed"\],1\]/.test(f)) {
      // Ruské nároky (Krym) se nekreslí; Osetie, Bhútán a Arunáčalpradéš se nekreslí tečkovaně.
      pridat(['!=', ['coalesce', ['get', 'claimed_by'], ''], 'RU']);
      pridat(['!', SPORNE_SKRYT]);
      pridat(['!', SPORNE_SKRYT_MALE]);
    } else if (l.id === 'boundary_2') nebo(SPORNE_JAKO_STATNI);
    else if (l.id === 'boundary_3') nebo(SPORNE_JAKO_VNITRNI);
  }
  if (l.type === 'symbol' && jeVrstvaRegionu(l)) pridat(['!', ['in', ['get', 'name'], ['literal', SKRYTE_REGIONY]]]);
  return l;
}

// Vlastní čáry a popisky ze zdroje sporna_uzemi: vzhled převezmou od vrstev podkladu
// (barvy, šířky i skrytí z karty Vrstvy), aby vypadaly jako ostatní hranice a názvy.
const vRozsahu = ['all', ['>=', ['zoom'], ['to-number', ['coalesce', ['get', 'od'], 0]]], ['<', ['zoom'], ['to-number', ['coalesce', ['get', 'do'], 99]]]];
const SPORNE_VRSTVY = [
  { id: 'sporne_hranice_plne', vzor: 'boundary_2', filtr: ['all', ['==', ['get', 'druh'], 'plna'], vRozsahu] },
  { id: 'sporne_hranice_teckovane', vzor: 'boundary_disputed', filtr: ['all', ['==', ['get', 'druh'], 'sporna'], vRozsahu] },
  { id: 'sporne_nazvy_staty', vzor: 'label_country_3', filtr: ['==', ['get', 'vrstva'], 'stat'], minzoom: 3, maxzoom: 9 },
  { id: 'sporne_nazvy_oblasti', vzor: 'label_state', filtr: ['==', ['get', 'vrstva'], 'oblast'], minzoom: 3, maxzoom: 9 },
  { id: 'sporne_nazvy_golan', vzor: 'label_state', filtr: ['==', ['get', 'vrstva'], 'golan'], minzoom: 6, maxzoom: 12 },
];
export const ID_SPORNYCH = new Set(SPORNE_VRSTVY.map((v) => v.id));

function pridejSpornaUzemi(vrstvy, recept) {
  vrstvy = vrstvy.filter((l) => !ID_SPORNYCH.has(l.id));
  for (const v of SPORNE_VRSTVY) {
    const i = vrstvy.findIndex((l) => l.id === v.vzor);
    if (i < 0) continue;
    const vzor = vrstvy[i];
    const nova = { id: v.id, type: vzor.type, source: 'sporna_uzemi', filter: v.filtr };
    if (vzor.paint) nova.paint = kopie(vzor.paint);
    if (vzor.layout) nova.layout = kopie(vzor.layout);
    if (vzor.type === 'symbol') {
      nova.layout['text-field'] = ['get', 'nazev'];
      nova.minzoom = v.minzoom; nova.maxzoom = v.maxzoom;
    } else {
      if (vzor.minzoom != null) nova.minzoom = vzor.minzoom;
      if (vzor.maxzoom != null) nova.maxzoom = vzor.maxzoom;
    }
    nova.layout = nova.layout || {};
    if (v.id === 'sporne_nazvy_staty') nova.layout['text-max-width'] = 10;
    // Názvy navrch: popisky výš ve stylu se umisťují dřív, takže je nepřekryjí sídla ani silnice.
    if (vzor.type === 'symbol') vrstvy.push(aplikujUpravy(nova, recept.vrstvy[v.id]));
    else vrstvy.splice(i + 1, 0, aplikujUpravy(nova, recept.vrstvy[v.id]));
  }
  return vrstvy;
}

const PUNTIKOVE = new Set(['label_city_capital', 'label_city', 'label_town', 'label_village']);
const PUNTIK = 'circle_11_black';
// Puntík u jednotlivých názvů: ano = vždy, ne = nikdy, ostatní podle vrstvy.
function obalIkonu(o, nazev, ano, ne) {
  const obal = (x) => {
    const e = ['case'];
    if (ano.length) e.push(['in', nazev, ['literal', ano]], PUNTIK);
    if (ne.length) e.push(['in', nazev, ['literal', ne]], '');
    e.push(x ?? '');
    return e;
  };
  if (Array.isArray(o) && o[0] === 'step' && JSON.stringify(o[1]) === '["zoom"]') {
    return o.map((x, i) => (i >= 2 && i % 2 === 0 ? obal(x) : x));
  }
  if (Array.isArray(o) && JSON.stringify(o).includes('"zoom"')) return o;
  return obal(o);
}

const cache = new Map();
async function nactiJson(soubor) {
  if (!cache.has(soubor)) {
    cache.set(soubor, fetch(soubor).then((r) => {
      if (!r.ok) throw new Error(`Soubor ${soubor} se nepodařilo načíst (${r.status})`);
      return r.json();
    }));
  }
  return cache.get(soubor);
}

export const kopie = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

export async function nactiZaklad(id) {
  const z = ZAKLADY[id] || ZAKLADY.liberty;
  return kopie(await nactiJson(z.soubor));
}

export function prazdnyRecept(zaklad = 'liberty') {
  return { verze: 1, zaklad, vrstvy: {}, pridane: [], popisky: { skryteNazvy: [], posuny: {}, jenVybrane: false, vybraneNazvy: [], prejmenovane: {}, puntiky: {} }, mapa: { glob: false, jezera: true }, maska: prazdnaMaska() };
}

// rezim: 'oriznout' = mimo oblast nic (plný překryv, popisky mimo skryté), 'zvyraznit' = průhledný překryv.
export function prazdnaMaska() {
  return { oblasti: [], rezim: 'oriznout', barva: '#ffffff', kryti: 0.6, skrytPopisky: true, regionyUvnitr: true, bezHranicMasky: true, obrys: { zap: true, barva: '#001464', sirka: 1.5, carky: null } };
}

// Doplní chybějící části receptu (starší nebo ručně psané recepty).
export function doplnRecept(r) {
  const p = prazdnyRecept(r?.zaklad || 'liberty');
  const v = { ...p, ...(r || {}) };
  v.vrstvy = v.vrstvy || {};
  v.pridane = v.pridane || [];
  v.popisky = { ...p.popisky, ...(v.popisky || {}) };
  v.mapa = { ...p.mapa, ...(v.mapa || {}) };
  v.maska = { ...p.maska, ...(v.maska || {}), obrys: { ...p.maska.obrys, ...(v.maska?.obrys || {}) } };
  // Starší masky neměly režim: plná neprůhledná maska se skrytými popisky = oříznutí.
  if (r?.maska && !r.maska.rezim) {
    const kryti = r.maska.kryti ?? 1;
    v.maska.rezim = kryti >= 1 && r.maska.skrytPopisky !== false ? 'oriznout' : 'zvyraznit';
    v.maska.kryti = kryti;
  }
  return v;
}

// Vynásobí číselné výstupy hodnoty nebo výrazu podle přiblížení.
// Výrazy se zoomem nejde zabalit do ["*", …], proto se násobí jednotlivé kroky.
export function nasobHodnotu(v, f) {
  if (f == null || f === 1) return v;
  const zaokr = (x) => Math.round(x * f * 100) / 100;
  if (typeof v === 'number') return zaokr(v);
  if (!Array.isArray(v)) return v;
  const op = v[0];
  if (op === 'interpolate' || op === 'interpolate-hcl' || op === 'interpolate-lab') {
    return v.map((x, i) => (i >= 4 && i % 2 === 0 && typeof x === 'number' ? zaokr(x) : x));
  }
  if (op === 'step') {
    return v.map((x, i) => (i >= 2 && i % 2 === 0 && typeof x === 'number' ? zaokr(x) : x));
  }
  return v;
}

const obsahujeNazev = (tf) => {
  const s = JSON.stringify(tf);
  return s.includes('name') && !s.includes('"nazev"');
};

function aplikujUpravy(vrstva, u) {
  if (!u) return vrstva;
  vrstva.paint = vrstva.paint || {};
  for (const cast of ['paint', 'layout']) {
    if (!u[cast]) continue;
    vrstva[cast] = vrstva[cast] || {};
    for (const [k, h] of Object.entries(u[cast])) {
      if (h === null) delete vrstva[cast][k];
      else vrstva[cast][k] = kopie(h);
    }
  }
  for (const k of ['minzoom', 'maxzoom', 'filter']) {
    if (k in u) {
      if (u[k] === null) delete vrstva[k];
      else vrstva[k] = kopie(u[k]);
    }
  }
  if (u.velikost && vrstva.layout?.['text-size'] != null) {
    vrstva.layout['text-size'] = nasobHodnotu(vrstva.layout['text-size'], u.velikost);
  }
  if (u.velikost && vrstva.type === 'symbol' && vrstva.layout?.['text-size'] == null) {
    vrstva.layout = vrstva.layout || {};
    vrstva.layout['text-size'] = Math.round(16 * u.velikost * 10) / 10;
  }
  if (u.sirka) {
    if (vrstva.type === 'line') vrstva.paint['line-width'] = nasobHodnotu(vrstva.paint?.['line-width'] ?? 1, u.sirka);
    if (vrstva.type === 'circle') vrstva.paint['circle-radius'] = nasobHodnotu(vrstva.paint?.['circle-radius'] ?? 5, u.sirka);
  }
  vrstva.layout = vrstva.layout || {};
  if (u.skryta) vrstva.layout.visibility = 'none';
  else if (u.skryta === false) delete vrstva.layout.visibility;
  if (vrstva.layout && Object.keys(vrstva.layout).length === 0) delete vrstva.layout;
  return vrstva;
}

// Hlavní funkce: recept → kompletní styl.
// moznosti.export = true vloží data vlastních zdrojů přímo do stylu.
export async function sestavStyl(receptVstup, moznosti = {}) {
  const recept = doplnRecept(receptVstup);
  const styl = await nactiZaklad(recept.zaklad);
  styl.name = moznosti.nazev || styl.name;

  let vrstvy = styl.layers.map((l) => aplikujUpravy(l, recept.vrstvy[l.id]));

  for (const p of recept.pridane) {
    if (!p?.vrstva?.id) continue;
    const nova = aplikujUpravy(kopie(p.vrstva), recept.vrstvy[p.vrstva.id]);
    vrstvy = vrstvy.filter((l) => l.id !== nova.id);
    const i = p.za == null ? -1 : vrstvy.findIndex((l) => l.id === p.za);
    if (p.za == null) vrstvy.unshift(nova);
    else if (i < 0) vrstvy.push(nova);
    else vrstvy.splice(i + 1, 0, nova);
  }

  if (!ZAKLADY[recept.zaklad]?.smysleny) vrstvy = pridejSpornaUzemi(vrstvy, recept);

  // Zdroje vlastních vrstev.
  const potreba = new Set(vrstvy.map((l) => l.source).filter((s) => s && MISTNI_ZDROJE[s]));
  for (const id of potreba) {
    const soubor = MISTNI_ZDROJE[id].soubor;
    styl.sources[id] = {
      type: 'geojson',
      data: moznosti.export ? await nactiJson(soubor) : new URL(soubor, location.href).href,
    };
  }

  // Jen moře a oceány: jezera, rybníky a nádrže pryč. V datech OpenMapTiles má moře třídu „ocean“
  // (patří sem i Kaspické moře, které je v datech vedené jako moře); Mrtvé moře je v datech jezero,
  // proto se doplní samostatnou vrstvou.
  if (recept.mapa.jezera === false && styl.sources.openmaptiles) {
    const pridatF = (l, c) => { l.filter = l.filter ? ['all', l.filter, c] : c; };
    let vzorVody = null;
    for (const l of vrstvy) {
      if (l.source !== 'openmaptiles') continue;
      if (l['source-layer'] === 'water' && (l.type === 'fill' || l.type === 'line')) {
        pridatF(l, ['==', ['get', 'class'], 'ocean']);
        if (!vzorVody && l.type === 'fill' && l.layout?.visibility !== 'none') vzorVody = l;
      }
      if (l['source-layer'] === 'water_name' && l.type === 'symbol') pridatF(l, ['!=', ['get', 'class'], 'lake']);
    }
    if (vzorVody) {
      styl.sources.vnitrozemska_more = { type: 'geojson', data: 'data/vnitrozemska_more.geojson' };
      vrstvy.splice(vrstvy.indexOf(vzorVody) + 1, 0, {
        id: 'vnitrozemska_more', type: 'fill', source: 'vnitrozemska_more',
        paint: kopie(vzorVody.paint) || {},
      });
    }
  }

  // GeoJSON zdroje samotného podkladu (Středozem) mají relativní cestu: ve staženém stylu
  // jsou vložené přímo, v náhledu se načítají z editoru.
  for (const zdroj of Object.values(styl.sources)) {
    if (zdroj.type !== 'geojson' || typeof zdroj.data !== 'string' || /^https?:/.test(zdroj.data)) continue;
    zdroj.data = moznosti.export ? await nactiJson(zdroj.data) : new URL(zdroj.data, location.href).href;
  }

  // Skryté, posunuté a „jen vybrané“ jednotlivé názvy (nastavují se klikem v náhledu).
  const skryte = recept.popisky.skryteNazvy || [];
  const posuny = recept.popisky.posuny || {};
  const posunuteNazvy = Object.keys(posuny);
  const jenVybrane = !!recept.popisky.jenVybrane;
  const vybrane = recept.popisky.vybraneNazvy || [];
  const prejm = vsechnaPrejmenovani(recept, moznosti.tymoveNazvy);
  const puntiky = recept.popisky.puntiky || {};
  const sPuntikem = Object.keys(puntiky).filter((n) => puntiky[n] === true);
  const bezPuntiku = Object.keys(puntiky).filter((n) => puntiky[n] === false);
  const pridat = (l, podminka) => { l.filter = l.filter ? ['all', l.filter, podminka] : podminka; };
  for (const l of vrstvy) {
    upravSpornaUzemi(l);
    // Barevné body sídel: bez bodu u názvů s vypnutým puntíkem, při „jen vybraných“ jen u vybraných.
    if (l.type === 'circle' && l.id.startsWith('bod_') && l['source-layer'] === 'place') {
      if (bezPuntiku.length) pridat(l, ['!', ['in', NAZEV_SIDLA, ['literal', bezPuntiku]]]);
      // I během výběru v náhledu: na bod se kliknout nedá, takže nevybrané body nemají co ukazovat.
      if (jenVybrane) pridat(l, ['in', NAZEV_SIDLA, ['literal', vybrane]]);
      continue;
    }
    if (l.type !== 'symbol' || !l.layout?.['text-field']) continue;
    let nazev;
    if (obsahujeNazev(l.layout['text-field'])) {
      nazev = zakladNazvu(l);
    } else if (JSON.stringify(l.layout['text-field']) === '["get","nazev"]') {
      nazev = ['get', 'nazev'];
    } else continue;
    l.layout['text-field'] = sPrejmenovanim(kopie(nazev), prejm);
    // Puntík je obrázek ze spritu; podklad bez spritu (Středozem) má puntíky jako samostatné vrstvy.
    if (styl.sprite && PUNTIKOVE.has(l.id) && (sPuntikem.length || bezPuntiku.length)) {
      l.layout['icon-image'] = obalIkonu(l.layout['icon-image'], nazev, sPuntikem, bezPuntiku);
    }
    if (skryte.length) pridat(l, ['!', ['in', nazev, ['literal', skryte]]]);
    if (jenVybrane) {
      const jeVybrany = ['in', nazev, ['literal', vybrane]];
      if (moznosti.zvyraznitVyber) {
        // Při výběru v náhledu zůstanou vidět i ostatní názvy, jen bledé, aby se na ně dalo kliknout.
        l.paint = l.paint || {};
        l.paint['text-opacity'] = ['case', jeVybrany, 1, 0.3];
        l.paint['icon-opacity'] = ['case', jeVybrany, 1, 0.3];
      } else pridat(l, jeVybrany);
    }
    if (posunuteNazvy.length && !jeVyrazSeZoomem(l.layout['text-offset'])) {
      const vychozi = l.layout['text-offset'] ?? [0, 0];
      const vyraz = ['match', nazev];
      for (const n of posunuteNazvy) {
        const [dx, dy] = posuny[n];
        const z = Array.isArray(vychozi) && typeof vychozi[0] === 'number' ? vychozi : [0, 0];
        vyraz.push(n, ['literal', [round2(z[0] + dx), round2(z[1] + dy)]]);
      }
      vyraz.push(Array.isArray(vychozi) && typeof vychozi[0] === 'number' ? ['literal', vychozi] : vychozi);
      l.layout['text-offset'] = vyraz;
    }
  }

  // Popisky nahoru ještě před maskou: maska pak leží nad VŠEMI ostatními vrstvami
  // (hranice, silnice, reliéf…) a pod ní zůstanou jen popisky, které skryje filtr.
  styl.layers = popiskyNahoru(vrstvy);
  if (recept.maska.oblasti.length) await pridejMasku(styl, recept.maska);
  styl.layers = popiskyNahoru(styl.layers);
  // Šablona ČT ve Flourishi při „Show place labels“ zapne VŠECHNY vrstvy popisků,
  // i ty skryté. Skryté vrstvy proto do staženého stylu vůbec nepatří.
  if (moznosti.export) styl.layers = styl.layers.filter((l) => l.layout?.visibility !== 'none');
  if (recept.mapa.glob) styl.projection = { type: 'globe' };
  else delete styl.projection;
  return styl;
}

const round2 = (x) => Math.round(x * 100) / 100;

// Šablona ČT ve Flourishi vkládá data pod souvislý blok popisků (vrstev typu
// „symbol“) na samém vrcholu stylu. Jakákoli jiná vrstva v tom bloku – i skrytá –
// ho přeruší a popisky pod ní skončí pod daty. Proto se všechny popisky
// přesunou nahoru za ostatní vrstvy; jejich vzájemné pořadí zůstává.
export function popiskyNahoru(vrstvy) {
  return [...vrstvy.filter((l) => l.type !== 'symbol'), ...vrstvy.filter((l) => l.type === 'symbol')];
}
function jeVyrazSeZoomem(v) {
  return Array.isArray(v) && JSON.stringify(v).includes('"zoom"');
}

// Převod libovolného stylu (např. dřívější mapy) na recept proti zvolenému podkladu.
export async function receptZeStylu(styl, zaklad = 'liberty') {
  const zakl = await nactiZaklad(zaklad);
  // Porovnává se s podkladem po úpravách sporných území, aby se do receptu nedostaly jako ruční změny.
  const zaklVrstvy = new Map(zakl.layers.map((l) => [l.id, upravSpornaUzemi(kopie(l))]));
  const ids = new Set(styl.layers.map((l) => l.id));
  const r = prazdnyRecept(zaklad);
  for (const b of zakl.layers) if (!ids.has(b.id)) r.vrstvy[b.id] = { skryta: true };
  let predchozi = null;
  for (const l of styl.layers) {
    if (ID_SPORNYCH.has(l.id)) continue;
    const b = zaklVrstvy.get(l.id);
    if (b) {
      const u = {};
      for (const cast of ['paint', 'layout']) {
        const d = {};
        const klice = new Set([...Object.keys(b[cast] || {}), ...Object.keys(l[cast] || {})]);
        for (const k of klice) {
          if (k === 'visibility' || k === 'text-field') continue;
          const bv = JSON.stringify(b[cast]?.[k]);
          const lv = JSON.stringify(l[cast]?.[k]);
          if (bv !== lv) d[k] = l[cast]?.[k] ?? null;
        }
        if (Object.keys(d).length) u[cast] = d;
      }
      for (const k of ['minzoom', 'maxzoom', 'filter']) {
        if (JSON.stringify(b[k]) !== JSON.stringify(l[k])) u[k] = l[k] ?? null;
      }
      if (l.layout?.visibility === 'none') u.skryta = true;
      if (Object.keys(u).length) r.vrstvy[l.id] = u;
    } else {
      const v = kopie(l);
      if (v.source && styl.sources?.[v.source]?.type === 'geojson' && !MISTNI_ZDROJE[v.source]) {
        // Cizí vložená data zatím recept neumí nést – vrstva se přeskočí.
        predchozi = l.id;
        continue;
      }
      r.pridane.push({ za: predchozi, vrstva: v });
    }
    predchozi = l.id;
  }
  if (styl.projection?.type === 'globe') r.mapa.glob = true;
  return r;
}

// ---------------------------------------------------------------- ořezová maska
// Styl MapLibre neumí mapu opravdu oříznout. Maska je proto plocha přes celý svět
// s „dírou“ ve tvaru vybraných oblastí; popisky mimo oblast skryje filtr „within“.

export async function geometrieOblasti(o) {
  // Oblast poslaná z karty Úpravy nese tvar s sebou (zjednodušený, aby se vešel do tabulky).
  if (o.typ === 'vlastni') return o.geometrie;
  if (o.typ === 'stat') return (await nactiJson(`data/oblasti/stat/${o.id}.json`)).geometry;
  const fc = await nactiJson(`data/oblasti/regiony/${o.stat}.json`);
  const f = fc.features.find((x) => x.properties.id === o.id);
  if (!f) throw new Error(`Oblast ${o.nazev || o.id} nebyla nalezena`);
  return f.geometry;
}

const polygony = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

// Zjednodušení čáry (Douglas–Peucker) – pro filtr popisků stačí hrubší tvar.
function zjednodus(body, tol) {
  if (body.length < 5) return body;
  const drz = new Uint8Array(body.length);
  drz[0] = drz[body.length - 1] = 1;
  const zasobnik = [[0, body.length - 1]];
  while (zasobnik.length) {
    const [a, b] = zasobnik.pop();
    let max = 0; let idx = -1;
    const [x1, y1] = body[a]; const [x2, y2] = body[b];
    const dx = x2 - x1; const dy = y2 - y1; const d = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const v = Math.abs(dy * body[i][0] - dx * body[i][1] + x2 * y1 - y2 * x1) / d;
      if (v > max) { max = v; idx = i; }
    }
    if (max > tol && idx > 0) { drz[idx] = 1; zasobnik.push([a, idx], [idx, b]); }
  }
  const out = body.filter((_, i) => drz[i]);
  return out.length >= 4 ? out : body;
}

export function hraniceGeometrie(polys) {
  const b = [180, 90, -180, -90];
  for (const p of polys) for (const [x, y] of p[0]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return b;
}

export async function polygonyMasky(maska) {
  const polys = [];
  for (const o of maska.oblasti) polys.push(...polygony(await geometrieOblasti(o)));
  return polys;
}

// Polygon rozšířený o pás šířky d (ve stupních zeměpisné šířky). Posun vrcholů po
// půlící normále – stačí pro „patří k hranici masky“, nejde o přesný kartografický buffer.
function rozsirPolygony(polys, d) {
  const plocha = (r) => r.reduce((a, [x1, y1], i) => { const [x2, y2] = r[(i + 1) % r.length]; return a + (x1 * y2 - x2 * y1); }, 0) / 2;
  const posunKruh = (kruh, ven) => {
    const r = kruh[0][0] === kruh.at(-1)[0] && kruh[0][1] === kruh.at(-1)[1] ? kruh.slice(0, -1) : kruh.slice();
    if (r.length < 3) return kruh;
    const znak = (plocha(r) > 0 ? 1 : -1) * (ven ? 1 : -1);
    const out = r.map((b, i) => {
      const a = r[(i - 1 + r.length) % r.length]; const c = r[(i + 1) % r.length];
      const k = 1 / Math.max(0.2, Math.cos((b[1] * Math.PI) / 180));
      const n = (p, q) => { const dx = (q[0] - p[0]) / k; const dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
      const n1 = n(a, b); const n2 = n(b, c);
      let nx = n1[0] + n2[0]; let ny = n1[1] + n2[1];
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const kos = Math.max(0.35, nx * n1[0] + ny * n1[1]);
      return [b[0] + (znak * d * nx * k) / kos, b[1] + (znak * d * ny) / kos];
    });
    out.push(out[0]);
    return out;
  };
  return polys.map((p) => p.map((kruh, i) => posunKruh(kruh, i === 0)));
}

// Kódy států v hranicích podkladu (OpenStreetMap) se u pár států liší od Natural Earth.
const ALIASY_A3 = { KOS: ['XKX'], SDS: ['SSD'], PSX: ['PSE'], SAH: ['ESH'], SOL: ['SOM'], CYN: ['CYP'], KAB: ['KAZ'] };

function vPolygonu(bod, polys) {
  return polys.some((p) => p.reduce((uvnitr, kruh) => {
    let v = false;
    for (let i = 0, j = kruh.length - 1; i < kruh.length; j = i++) {
      const [xi, yi] = kruh[i]; const [xj, yj] = kruh[j];
      if ((yi > bod[1]) !== (yj > bod[1]) && bod[0] < ((xj - xi) * (bod[1] - yi)) / (yj - yi) + xi) v = !v;
    }
    return v ? !uvnitr : uvnitr;
  }, false));
}

// Úseky okraje masky. Úseky, kde na sebe dvě vybrané oblasti navazují (třeba dva sousední
// kraje), okrajem nejsou – hranice mezi nimi má zůstat vidět.
function useckyOkraje(polys, pas) {
  const usecky = polys.map((p) => p.flatMap((r) => r.slice(1).map((c, n) => [r[n], c])));
  const ramy = polys.map((p) => hraniceGeometrie([p]));
  const out = [];
  polys.forEach((p, i) => {
    // Sousední oblasti jen ty, jejichž obdélník se s touto dotýká – zbytek nemůže sdílet hranici.
    const [ax1, ay1, ax2, ay2] = ramy[i];
    const sousedi = polys.map((_, k) => k).filter((k) => k !== i && ramy[k][0] <= ax2 + pas && ramy[k][2] >= ax1 - pas && ramy[k][1] <= ay2 + pas && ramy[k][3] >= ay1 - pas);
    const jinePoly = sousedi.map((k) => polys[k]);
    const jineUsecky = sousedi.flatMap((k) => usecky[k]);
    for (const [a, b] of usecky[i]) {
      if (sousedi.length) {
        const stred = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (vPolygonu(stred, jinePoly) || odUsecek(stred, jineUsecky) < pas) continue;
      }
      out.push([a, b]);
    }
  });
  return out;
}

function odUsecek(bod, usecky) {
  const k = Math.cos((bod[1] * Math.PI) / 180);
  let min = Infinity;
  for (const [a, b] of usecky) {
    const ax = a[0] * k; const ay = a[1]; const dx = b[0] * k - ax; const dy = b[1] - ay;
    const px = bod[0] * k; const py = bod[1]; const l2 = dx * dx + dy * dy || 1e-12;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    min = Math.min(min, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return min;
}

// Čára patří dovnitř masky, když většina jejích bodů leží uvnitř a celá neleží jen podél okraje.
function caraUvnitrMasky(body, polys, okraj, pas) {
  const vzorek = body.length > 40 ? body.filter((_, i) => i % Math.ceil(body.length / 40) === 0) : body;
  const uvnitr = vzorek.filter((b) => vPolygonu(b, polys) || odUsecek(b, okraj) < pas);
  if (uvnitr.length < vzorek.length * 0.8) return false;
  return vzorek.some((b) => vPolygonu(b, polys) && odUsecek(b, okraj) > pas);
}

// Vrstvy krajů a regionů, které se při masce omezí jen na její vnitřek.
const jeRegionalni = (l) => l.id === 'boundary_3' || l.id === 'kraje_hranice' || l.id === 'kraje_nazvy' || l.id === 'label_state'
  || (l['source-layer'] === 'boundary' && l.type === 'line' && JSON.stringify(l.filter || '').includes('admin_level') && !jeStatniHranice(l));
function jeStatniHranice(l) {
  return l.id === 'boundary_2' || l.id === 'boundary_disputed'
  || (l['source-layer'] === 'boundary' && l.type === 'line' && /"==",\["get","admin_level"\],2\]/.test(JSON.stringify(l.filter || '')));
}

async function pridejMasku(styl, maska) {
  const polys = await polygonyMasky(maska);
  if (!polys.length) return;
  const svet = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  const maskaGeom = {
    type: 'MultiPolygon',
    coordinates: [[svet, ...polys.map((p) => p[0])], ...polys.flatMap((p) => p.slice(1).map((dira) => [dira]))],
  };
  const oblast = { type: 'MultiPolygon', coordinates: polys };
  styl.sources.maska = { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: maskaGeom } };
  const oriznout = maska.rezim !== 'zvyraznit';
  const nove = [{
    id: 'maska', type: 'fill', source: 'maska',
    paint: { 'fill-color': maska.barva || '#ffffff', 'fill-opacity': oriznout ? 1 : (maska.kryti ?? 1), 'fill-antialias': false },
  }];
  if (maska.obrys?.zap) {
    styl.sources.maska_oblast = { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: oblast } };
    const obrys = {
      id: 'maska_obrys', type: 'line', source: 'maska_oblast',
      layout: { 'line-join': 'round', 'line-cap': maska.obrys.carky && maska.obrys.carky[0] === 0 ? 'round' : 'butt' },
      paint: { 'line-color': maska.obrys.barva || '#001464', 'line-width': maska.obrys.sirka ?? 1.5 },
    };
    if (maska.obrys.carky) obrys.paint['line-dasharray'] = maska.obrys.carky;
    nove.push(obrys);
  }
  const prvniPopisek = styl.layers.findIndex((l) => l.type === 'symbol');
  if (prvniPopisek < 0) styl.layers.push(...nove);
  else styl.layers.splice(prvniPopisek, 0, ...nove);

  const [x1, y1, x2, y2] = hraniceGeometrie(polys);
  const tol = Math.hypot(x2 - x1, y2 - y1) * 0.002;
  const hruby = { type: 'MultiPolygon', coordinates: polys.map((p) => p.map((ring) => zjednodus(ring, tol))) };
  // Pás kolem okraje masky: pokryje rozdíl mezi hranicí masky (Natural Earth) a hranicemi v podkladu (OpenStreetMap).
  const pas = Math.min(0.15, Math.max(0.03, Math.hypot(x2 - x1, y2 - y1) * 0.004));
  const pridatFiltr = (l, podminka) => { l.filter = l.filter ? ['all', l.filter, podminka] : podminka; };
  const staty = maska.oblasti.filter((o) => o.typ === 'stat').map((o) => o.id);
  const regiony = maska.oblasti.filter((o) => o.typ !== 'stat');

  // Státní hranice tvořící okraj masky. Hranice v podkladu nesou kódy států po obou stranách
  // (adm0_l, adm0_r), takže u států jde o přesné pravidlo. U krajů a regionů rozhodne pás kolem okraje.
  if (maska.bezHranicMasky !== false) {
    const kody = [...new Set(staty.flatMap((k) => [k, ...(ALIASY_A3[k] || [])]))];
    const podminky = [];
    if (kody.length) {
      podminky.push(['!', ['any',
        ['in', ['to-string', ['coalesce', ['get', 'adm0_l'], '']], ['literal', kody]],
        ['in', ['to-string', ['coalesce', ['get', 'adm0_r'], '']], ['literal', kody]]]]);
    }
    if (regiony.length) {
      const polyReg = [];
      for (const o of regiony) polyReg.push(...polygony(await geometrieOblasti(o)));
      podminky.push(['!', ['within', { type: 'MultiPolygon', coordinates: rozsirPolygony(polyReg, pas) }]]);
    }
    for (const l of styl.layers) {
      if (l.layout?.visibility === 'none' || !jeStatniHranice(l)) continue;
      podminky.forEach((c) => pridatFiltr(l, c));
    }
  }

  // Kraje a regiony jen uvnitř masky. Hranice regionů z podkladu jsou v dlaždicích slité do jedné
  // čáry přes celé okolí, takže je nejde po kouscích vybrat – nahradí je vnitřní hranice regionů
  // vybraných států (Natural Earth), oříznuté na masku a nakreslené stejným stylem.
  if (maska.regionyUvnitr !== false) {
    const vzor = styl.layers.find((l) => l.id === 'kraje_hranice' && l.layout?.visibility !== 'none')
      || styl.layers.find((l) => jeRegionalni(l) && l.type === 'line' && l.layout?.visibility !== 'none');
    for (const l of styl.layers) {
      // Filtr „nikdy“ místo skrytí, aby vrstva v panelu Vrstvy zůstala zapnutá, jak ji uživatel nechal.
      if (jeRegionalni(l) && l.type === 'line') l.filter = ['==', ['get', 'admin_level'], -1];
    }
    if (vzor) {
      const zeme = [...new Set([...staty, ...regiony.map((o) => o.stat)].filter(Boolean))];
      const cary = [];
      for (const z of zeme) {
        try { cary.push(...(await nactiJson(`data/oblasti/vnitrni/${z}.json`)).features); } catch { /* stát bez regionů */ }
      }
      const okraj = useckyOkraje(polys, pas);
      const vnitrni = cary.filter((f) => caraUvnitrMasky(f.geometry.coordinates, polys, okraj, pas));
      if (vnitrni.length) {
        styl.sources.maska_regiony = { type: 'geojson', data: { type: 'FeatureCollection', features: vnitrni } };
        const nova = {
          id: 'maska_regiony', type: 'line', source: 'maska_regiony',
          layout: { ...(kopie(vzor.layout) || {}), visibility: 'visible' },
          paint: kopie(vzor.paint) || {},
        };
        if (vzor.minzoom != null) nova.minzoom = Math.min(vzor.minzoom, 4);
        if (vzor.maxzoom != null) nova.maxzoom = vzor.maxzoom;
        styl.layers.splice(styl.layers.indexOf(vzor) + 1, 0, nova);
      }
    }
  }

  if (oriznout || maska.skrytPopisky || maska.regionyUvnitr !== false) {
    for (const l of styl.layers) {
      if (l.type !== 'symbol' || l.layout?.visibility === 'none' || l.source === 'zkusebni_data') continue;
      if (!(oriznout || maska.skrytPopisky) && !jeRegionalni(l)) continue;
      pridatFiltr(l, ['within', hruby]);
    }
  }
}
