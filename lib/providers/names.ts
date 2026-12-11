/** Team identity across sources.
 *
 *  ESPN says "PSV Eindhoven", football-data.co.uk says "PSV", ClubElo says
 *  "PSV". Everything funnels through `teamKey()`, which strips the noise and
 *  then applies an explicit alias table for the cases stripping cannot fix. */

const STOPWORDS = new Set([
  'fc', 'cf', 'afc', 'ac', 'as', 'sc', 'sv', 'bv', 'bsc', 'vfb', 'vfl', 'tsg', 'ssc', 'ss',
  'us', 'rc', 'rcd', 'cd', 'ud', 'sd', 'ca', 'club', 'calcio', 'de', 'di', 'the',
  '1899', '1900', '1904', '1909', '1846', '05', '04', '96', '1', 'sport', 'sportif',
]);

const DIACRITICS = /[̀-ͯ]/g;

/** Letters that Unicode does not decompose into a base letter plus an accent,
 *  so stripping accents alone drops them: "København" became "k benhavn". */
const LETTERS: Record<string, string> = { ø: 'o', Ø: 'o', æ: 'ae', Æ: 'ae', ß: 'ss', ł: 'l', Ł: 'l', đ: 'd', Đ: 'd', ı: 'i', þ: 'th', ð: 'd' };
export function transliterate(text: string): string {
  return text.replace(/[øØæÆßłŁđĐıþð]/g, (c) => LETTERS[c] ?? c);
}

/** Lowercase, de-accented, punctuation- and suffix-free form of a club name. */
export function teamKey(raw: string): string {
  if (!raw) return '';
  const cleaned = transliterate(raw)
    .normalize('NFD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const direct = ALIASES[cleaned];
  if (direct) return direct;

  // Founding years and squad numbers in club names ("Mainz 05", "Paderborn
  // 07", "1. FC Köln") appear in some sources and not others, so a bare run of
  // digits is never part of a club's identity here.
  const tokens = cleaned.split(' ').filter((t) => !STOPWORDS.has(t) && !/^\d{1,4}$/.test(t));
  const stripped = (tokens.length ? tokens : cleaned.split(' ')).join(' ');
  return ALIASES[stripped] ?? stripped;
}

/** Canonical key → the name we show when we have nothing better. */
export const CANONICAL_NAMES: Record<string, string> = {
  psv: 'PSV',
  ajax: 'Ajax',
  feyenoord: 'Feyenoord',
  az: 'AZ Alkmaar',
  twente: 'FC Twente',
  utrecht: 'FC Utrecht',
  'man city': 'Manchester City',
  'man united': 'Manchester United',
  tottenham: 'Tottenham Hotspur',
  wolves: 'Wolverhampton',
  'nottm forest': 'Nottingham Forest',
  'sheffield united': 'Sheffield United',
  'real madrid': 'Real Madrid',
  barcelona: 'Barcelona',
  'ath madrid': 'Atlético Madrid',
  'ath bilbao': 'Athletic Club',
  sociedad: 'Real Sociedad',
  bayern: 'Bayern Munich',
  dortmund: 'Borussia Dortmund',
  leverkusen: 'Bayer Leverkusen',
  'ein frankfurt': 'Eintracht Frankfurt',
  mgladbach: 'Borussia Mönchengladbach',
  inter: 'Inter Milan',
  milan: 'AC Milan',
  juventus: 'Juventus',
  napoli: 'Napoli',
  roma: 'AS Roma',
  psg: 'Paris Saint-Germain',
  marseille: 'Marseille',
  lyon: 'Lyon',
  monaco: 'AS Monaco',
  'west brom': 'West Bromwich Albion',
  qpr: 'Queens Park Rangers',
  sporting: 'Sporting CP',
  braga: 'Braga',
  guimaraes: 'Vitória de Guimarães',
  basaksehir: 'Istanbul Basaksehir',
  fenerbahce: 'Fenerbahçe',
  besiktas: 'Beşiktaş',
};

/** Explicit mappings, applied before and after suffix stripping.
 *  Key: a cleaned source spelling. Value: our canonical key. */
const ALIASES: Record<string, string> = {
  // --- Eredivisie ---
  'psv eindhoven': 'psv',
  psv: 'psv',
  'ajax amsterdam': 'ajax',
  'az alkmaar': 'az',
  alkmaar: 'az',
  'fc twente': 'twente',
  'twente enschede': 'twente',
  'fc utrecht': 'utrecht',
  'sc heerenveen': 'heerenveen',
  'go ahead eagles': 'go ahead eagles',
  'go ahead': 'go ahead eagles',
  'sparta rotterdam': 'sparta rotterdam',
  sparta: 'sparta rotterdam',
  'fortuna sittard': 'fortuna sittard',
  'nec nijmegen': 'nec',
  nec: 'nec',
  'pec zwolle': 'zwolle',
  zwolle: 'zwolle',
  'rkc waalwijk': 'waalwijk',
  waalwijk: 'waalwijk',
  'sc cambuur': 'cambuur',
  'willem ii': 'willem ii',
  'willem 2': 'willem ii',
  'fc groningen': 'groningen',
  'fc volendam': 'volendam',
  heracles: 'heracles',
  'heracles almelo': 'heracles',
  excelsior: 'excelsior',
  telstar: 'telstar',

  // --- Premier League ---
  'manchester city': 'man city',
  'manchester utd': 'man united',
  'manchester united': 'man united',
  'tottenham hotspur': 'tottenham',
  spurs: 'tottenham',
  'newcastle united': 'newcastle',
  'west ham united': 'west ham',
  'brighton and hove albion': 'brighton',
  'brighton hove albion': 'brighton',
  'wolverhampton wanderers': 'wolves',
  wolverhampton: 'wolves',
  'nottingham forest': 'nottm forest',
  'leicester city': 'leicester',
  'leeds united': 'leeds',
  'ipswich town': 'ipswich',
  'luton town': 'luton',
  'sheffield utd': 'sheffield united',
  'crystal palace': 'crystal palace',
  'aston villa': 'aston villa',
  bournemouth: 'bournemouth',
  'afc bournemouth': 'bournemouth',
  'norwich city': 'norwich',
  'stoke city': 'stoke',
  'swansea city': 'swansea',
  'cardiff city': 'cardiff',
  'hull city': 'hull',
  'birmingham city': 'birmingham',

  // --- LaLiga ---
  'atletico madrid': 'ath madrid',
  'atletico de madrid': 'ath madrid',
  'atlético madrid': 'ath madrid',
  'athletic club': 'ath bilbao',
  'athletic bilbao': 'ath bilbao',
  'real sociedad': 'sociedad',
  'real betis': 'betis',
  'celta vigo': 'celta',
  'rayo vallecano': 'vallecano',
  'deportivo alaves': 'alaves',
  'real valladolid': 'valladolid',
  'fc barcelona': 'barcelona',
  'villarreal': 'villarreal',
  'sevilla': 'sevilla',
  'valencia': 'valencia',
  'girona': 'girona',
  'espanyol': 'espanyol',
  'getafe': 'getafe',
  'osasuna': 'osasuna',
  'mallorca': 'mallorca',
  'las palmas': 'las palmas',
  'leganes': 'leganes',
  'elche': 'elche',
  'levante': 'levante',
  'real oviedo': 'oviedo',

  // --- Bundesliga ---
  'bayern munich': 'bayern',
  'bayern munchen': 'bayern',
  'fc bayern munchen': 'bayern',
  'borussia dortmund': 'dortmund',
  'bayer leverkusen': 'leverkusen',
  'bayer 04 leverkusen': 'leverkusen',
  'eintracht frankfurt': 'ein frankfurt',
  'borussia monchengladbach': 'mgladbach',
  monchengladbach: 'mgladbach',
  'rb leipzig': 'leipzig',
  'rasenballsport leipzig': 'leipzig',
  'vfb stuttgart': 'stuttgart',
  'vfl wolfsburg': 'wolfsburg',
  'werder bremen': 'werder bremen',
  'sv werder bremen': 'werder bremen',
  'tsg hoffenheim': 'hoffenheim',
  'tsg 1899 hoffenheim': 'hoffenheim',
  'fc augsburg': 'augsburg',
  'union berlin': 'union berlin',
  'fc union berlin': 'union berlin',
  'mainz 05': 'mainz',
  'fsv mainz 05': 'mainz',
  'sc freiburg': 'freiburg',
  'fc st pauli': 'st pauli',
  'st pauli': 'st pauli',
  'fc heidenheim': 'heidenheim',
  'heidenheim 1846': 'heidenheim',
  'vfl bochum': 'bochum',
  'holstein kiel': 'holstein kiel',
  'fc koln': 'fc koln',
  koln: 'fc koln',
  cologne: 'fc koln',
  'hamburger sv': 'hamburg',
  hamburg: 'hamburg',

  // --- Serie A ---
  'inter milan': 'inter',
  internazionale: 'inter',
  'ac milan': 'milan',
  'as roma': 'roma',
  'ssc napoli': 'napoli',
  'juventus': 'juventus',
  lazio: 'lazio',
  atalanta: 'atalanta',
  fiorentina: 'fiorentina',
  bologna: 'bologna',
  torino: 'torino',
  udinese: 'udinese',
  genoa: 'genoa',
  cagliari: 'cagliari',
  lecce: 'lecce',
  verona: 'verona',
  'hellas verona': 'verona',
  parma: 'parma',
  como: 'como',
  empoli: 'empoli',
  monza: 'monza',
  venezia: 'venezia',
  sassuolo: 'sassuolo',
  pisa: 'pisa',
  cremonese: 'cremonese',

  // --- Ligue 1 ---
  'paris saint germain': 'psg',
  'paris sg': 'psg',
  'paris saint-germain': 'psg',
  'olympique marseille': 'marseille',
  'olympique de marseille': 'marseille',
  'olympique lyonnais': 'lyon',
  'as monaco': 'monaco',
  'lille osc': 'lille',
  lille: 'lille',
  'ogc nice': 'nice',
  nice: 'nice',
  'rc lens': 'lens',
  lens: 'lens',
  'stade rennais': 'rennes',
  rennes: 'rennes',
  'stade brestois': 'brest',
  brest: 'brest',
  'fc nantes': 'nantes',
  'toulouse fc': 'toulouse',
  'montpellier hsc': 'montpellier',
  'rc strasbourg': 'strasbourg',
  'strasbourg alsace': 'strasbourg',
  'stade de reims': 'reims',
  auxerre: 'auxerre',
  angers: 'angers',
  'le havre': 'le havre',
  metz: 'metz',
  lorient: 'lorient',
  'paris fc': 'paris fc',

  // --- Spellings that differ between ESPN and football-data.co.uk ---
  // Found by cross-checking both sources club by club; without these a side's
  // history splits in two and the model treats it as an unknown team.
  'man utd': 'man united',
  'feyenoord rotterdam': 'feyenoord',
  'for sittard': 'fortuna sittard',
  nijmegen: 'nec',
  'ado den haag': 'den haag',
  'coventry city': 'coventry',
  'nott m forest': 'nottm forest',
  'racing santander': 'santander',
  'la coruna': 'deportivo',
  'deportivo la coruna': 'deportivo',
  espanol: 'espanyol',
  'm gladbach': 'mgladbach',
  'aj auxerre': 'auxerre',
  'sc paderborn': 'paderborn',

  // --- Common Champions League spellings ---
  'sporting cp': 'sporting',
  'sporting lisbon': 'sporting',
  benfica: 'benfica',
  porto: 'porto',
  'fc porto': 'porto',
  'club brugge': 'club brugge',
  'red bull salzburg': 'salzburg',
  'rb salzburg': 'salzburg',
  'shakhtar donetsk': 'shakhtar',
  'dinamo zagreb': 'dinamo zagreb',
  'celtic': 'celtic',
  'galatasaray': 'galatasaray',
  'psv eindhoven cl': 'psv',

  // --- Championship: football-data.co.uk and ClubElo shorten, ESPN does not ---
  'west bromwich albion': 'west brom',
  'west bromwich': 'west brom',
  'queens park rangers': 'qpr',
  'blackburn rovers': 'blackburn',
  'bolton wanderers': 'bolton',
  'charlton athletic': 'charlton',
  'lincoln city': 'lincoln',
  'derby county': 'derby',
  'preston north end': 'preston',
  preston: 'preston',

  // --- Primeira Liga ---
  'sp lisbon': 'sporting',
  'sp braga': 'braga',
  'sporting braga': 'braga',
  'c d nacional': 'nacional',
  'cd nacional': 'nacional',
  'vitoria de guimaraes': 'guimaraes',
  'vitoria guimaraes': 'guimaraes',

  // --- Süper Lig ---
  'amed sfk': 'amedspor',
  amed: 'amedspor',
  'istanbul basaksehir': 'basaksehir',
  buyuksehyr: 'basaksehir',
  'caykur rizespor': 'rizespor',
  goztep: 'goztepe',
  'corum fk': 'corum',
  'erzurum bb': 'erzurumspor',
  'gaziantep fk': 'gaziantep',
};

/** Prettiest available label for a canonical key. */
export function displayName(key: string, fallback?: string): string {
  if (CANONICAL_NAMES[key]) return CANONICAL_NAMES[key];
  if (fallback) return fallback;
  return key.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** True when two source spellings describe the same club. */
export function sameTeam(a: string, b: string): boolean {
  return teamKey(a) === teamKey(b);
}
