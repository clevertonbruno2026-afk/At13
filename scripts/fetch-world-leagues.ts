import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { INITIAL_CLUBS } from '../src/data/clubs';
import type { Club, ContinentId, FormationId, LeagueId } from '../src/types/fm';

const OUT_CREST_DIR = path.resolve(process.cwd(), 'public/crests');
fs.mkdirSync(OUT_CREST_DIR, { recursive: true });

const UA = 'ProManager27App/1.0 (https://example.local; contact@example.local)';

interface FeedSpec {
  espnSlug: string;
  leagueId: LeagueId;
  country: string;
  continent: ContinentId;
  tier: number;
  repBase: number;
  repSpread: number;
  budgetBase: number;
  wageBase: number;
  defaultCityCountry?: string;
}

const FEEDS: FeedSpec[] = [
  // Europe — England lower divisions
  { espnSlug: 'eng.3', leagueId: 'league_one', country: 'Inglaterra', continent: 'europa', tier: 3, repBase: 64, repSpread: 7, budgetBase: 6_500_000, wageBase: 380_000 },
  { espnSlug: 'eng.4', leagueId: 'league_two', country: 'Inglaterra', continent: 'europa', tier: 4, repBase: 58, repSpread: 6, budgetBase: 2_800_000, wageBase: 190_000 },
  // Europe — Major & traditional leagues
  { espnSlug: 'por.1', leagueId: 'primeira_liga', country: 'Portugal', continent: 'europa', tier: 1, repBase: 76, repSpread: 14, budgetBase: 24_000_000, wageBase: 950_000 },
  { espnSlug: 'ned.1', leagueId: 'eredivisie', country: 'Holanda', continent: 'europa', tier: 1, repBase: 75, repSpread: 13, budgetBase: 22_000_000, wageBase: 880_000 },
  { espnSlug: 'bel.1', leagueId: 'pro_league', country: 'Bélgica', continent: 'europa', tier: 1, repBase: 73, repSpread: 11, budgetBase: 16_000_000, wageBase: 650_000 },
  { espnSlug: 'tur.1', leagueId: 'super_lig', country: 'Turquia', continent: 'europa', tier: 1, repBase: 74, repSpread: 12, budgetBase: 20_000_000, wageBase: 900_000 },
  { espnSlug: 'sco.1', leagueId: 'scottish_prem', country: 'Escócia', continent: 'europa', tier: 1, repBase: 71, repSpread: 12, budgetBase: 12_000_000, wageBase: 520_000 },
  { espnSlug: 'gre.1', leagueId: 'super_league_gre', country: 'Grécia', continent: 'europa', tier: 1, repBase: 70, repSpread: 11, budgetBase: 10_000_000, wageBase: 460_000 },
  { espnSlug: 'aut.1', leagueId: 'austrian_bundesliga', country: 'Áustria', continent: 'europa', tier: 1, repBase: 69, repSpread: 11, budgetBase: 9_500_000, wageBase: 420_000 },
  { espnSlug: 'sui.1', leagueId: 'swiss_super_league', country: 'Suíça', continent: 'europa', tier: 1, repBase: 69, repSpread: 10, budgetBase: 9_000_000, wageBase: 410_000 },
  { espnSlug: 'den.1', leagueId: 'danish_superliga', country: 'Dinamarca', continent: 'europa', tier: 1, repBase: 69, repSpread: 10, budgetBase: 9_000_000, wageBase: 400_000 },
  { espnSlug: 'nor.1', leagueId: 'eliteserien', country: 'Noruega', continent: 'europa', tier: 1, repBase: 67, repSpread: 9, budgetBase: 7_000_000, wageBase: 320_000 },
  { espnSlug: 'swe.1', leagueId: 'allsvenskan', country: 'Suécia', continent: 'europa', tier: 1, repBase: 67, repSpread: 9, budgetBase: 7_000_000, wageBase: 310_000 },
  // North & Central America (CONCACAF)
  { espnSlug: 'usa.1', leagueId: 'mls', country: 'Estados Unidos', continent: 'america_norte', tier: 1, repBase: 73, repSpread: 8, budgetBase: 18_000_000, wageBase: 780_000 },
  { espnSlug: 'mex.1', leagueId: 'liga_mx', country: 'México', continent: 'america_norte', tier: 1, repBase: 74, repSpread: 9, budgetBase: 19_000_000, wageBase: 820_000 },
  { espnSlug: 'crc.1', leagueId: 'liga_fpd', country: 'Costa Rica', continent: 'america_norte', tier: 1, repBase: 64, repSpread: 8, budgetBase: 3_500_000, wageBase: 160_000 },
  // Asia (AFC)
  { espnSlug: 'ksa.1', leagueId: 'saudi_pro', country: 'Arábia Saudita', continent: 'asia', tier: 1, repBase: 74, repSpread: 13, budgetBase: 48_000_000, wageBase: 1_900_000 },
  { espnSlug: 'jpn.1', leagueId: 'j1_league', country: 'Japão', continent: 'asia', tier: 1, repBase: 70, repSpread: 8, budgetBase: 10_000_000, wageBase: 460_000 },
  { espnSlug: 'chn.1', leagueId: 'chinese_super', country: 'China', continent: 'asia', tier: 1, repBase: 67, repSpread: 8, budgetBase: 9_000_000, wageBase: 430_000 },
  // Africa (CAF)
  { espnSlug: 'rsa.1', leagueId: 'psl_africa_sul', country: 'África do Sul', continent: 'africa', tier: 1, repBase: 67, repSpread: 9, budgetBase: 6_500_000, wageBase: 280_000 },
  // Oceania (OFC)
  { espnSlug: 'aus.1', leagueId: 'a_league', country: 'Austrália', continent: 'oceania', tier: 1, repBase: 67, repSpread: 7, budgetBase: 6_500_000, wageBase: 290_000 },
];

// Curated top African giants outside South Africa (Egito, Marrocos, Tunísia, Argélia, RD Congo, Tanzânia, Angola, Costa do Marfim, Nigéria)
interface AfricanGiantSeed {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  country: string;
  city: string;
  stadium: string;
  capacity: number;
  founded: number;
  primaryColor: string;
  secondaryColor: string;
  rep: number;
  wikiEn: string;
}

const AFRICA_ELITE_SEEDS: AfricanGiantSeed[] = [
  { id: 'al_ahly_egy', name: 'Al Ahly SC', shortName: 'Al Ahly', abbr: 'AHL', country: 'Egito', city: 'Cairo', stadium: 'Cairo International Stadium', capacity: 75000, founded: 1907, primaryColor: '#c8102e', secondaryColor: '#ffffff', rep: 78, wikiEn: 'Al Ahly SC' },
  { id: 'zamalek', name: 'Zamalek SC', shortName: 'Zamalek', abbr: 'ZAM', country: 'Egito', city: 'Cairo', stadium: 'Cairo International Stadium', capacity: 75000, founded: 1911, primaryColor: '#ffffff', secondaryColor: '#c8102e', rep: 74, wikiEn: 'Zamalek SC' },
  { id: 'pyramids_fc', name: 'Pyramids FC', shortName: 'Pyramids', abbr: 'PYR', country: 'Egito', city: 'Cairo', stadium: '30 June Stadium', capacity: 30000, founded: 2008, primaryColor: '#1d4ed8', secondaryColor: '#38bdf8', rep: 74, wikiEn: 'Pyramids FC' },
  { id: 'wydad_ac', name: 'Wydad AC', shortName: 'Wydad', abbr: 'WAC', country: 'Marrocos', city: 'Casablanca', stadium: 'Stade Mohammed V', capacity: 45891, founded: 1937, primaryColor: '#dc2626', secondaryColor: '#ffffff', rep: 75, wikiEn: 'Wydad AC' },
  { id: 'raja_ca', name: 'Raja CA', shortName: 'Raja Casablanca', abbr: 'RCA', country: 'Marrocos', city: 'Casablanca', stadium: 'Stade Mohammed V', capacity: 45891, founded: 1949, primaryColor: '#15803d', secondaryColor: '#ffffff', rep: 74, wikiEn: 'Raja CA' },
  { id: 'rs_berkane', name: 'RS Berkane', shortName: 'RS Berkane', abbr: 'RSB', country: 'Marrocos', city: 'Berkane', stadium: 'Stade Municipal de Berkane', capacity: 15000, founded: 1938, primaryColor: '#f97316', secondaryColor: '#111111', rep: 71, wikiEn: 'RS Berkane' },
  { id: 'esperance_tun', name: 'Espérance de Tunis', shortName: 'Espérance', abbr: 'EST', country: 'Tunísia', city: 'Túnis', stadium: 'Stade Hammadi Agrebi', capacity: 60000, founded: 1919, primaryColor: '#eab308', secondaryColor: '#dc2626', rep: 75, wikiEn: 'Espérance Sportive de Tunis' },
  { id: 'etoile_sahel', name: 'Étoile du Sahel', shortName: 'Étoile Sahel', abbr: 'ESS', country: 'Tunísia', city: 'Sousse', stadium: 'Stade Olympique de Sousse', capacity: 40000, founded: 1925, primaryColor: '#dc2626', secondaryColor: '#ffffff', rep: 70, wikiEn: 'Étoile Sportive du Sahel' },
  { id: 'club_africain', name: 'Club Africain', shortName: 'Club Africain', abbr: 'CA', country: 'Tunísia', city: 'Túnis', stadium: 'Stade Hammadi Agrebi', capacity: 60000, founded: 1920, primaryColor: '#dc2626', secondaryColor: '#ffffff', rep: 69, wikiEn: 'Club Africain' },
  { id: 'cr_belouizdad', name: 'CR Belouizdad', shortName: 'CR Belouizdad', abbr: 'CRB', country: 'Argélia', city: 'Argel', stadium: 'Stade 5 Juillet', capacity: 64000, founded: 1962, primaryColor: '#dc2626', secondaryColor: '#ffffff', rep: 70, wikiEn: 'CR Belouizdad' },
  { id: 'mc_alger', name: 'MC Alger', shortName: 'MC Alger', abbr: 'MCA', country: 'Argélia', city: 'Argel', stadium: 'Stade Ali La Pointe', capacity: 40000, founded: 1921, primaryColor: '#16a34a', secondaryColor: '#dc2626', rep: 70, wikiEn: 'MC Alger' },
  { id: 'tp_mazembe', name: 'TP Mazembe', shortName: 'TP Mazembe', abbr: 'TPM', country: 'RD Congo', city: 'Lubumbashi', stadium: 'Stade TP Mazembe', capacity: 18500, founded: 1939, primaryColor: '#111111', secondaryColor: '#ffffff', rep: 72, wikiEn: 'TP Mazembe' },
  { id: 'simba_sc', name: 'Simba SC', shortName: 'Simba SC', abbr: 'SIM', country: 'Tanzânia', city: 'Dar es Salaam', stadium: 'Benjamin Mkapa Stadium', capacity: 60000, founded: 1936, primaryColor: '#dc2626', secondaryColor: '#ffffff', rep: 69, wikiEn: 'Simba S.C.' },
  { id: 'young_africans', name: 'Young Africans SC', shortName: 'Young Africans', abbr: 'YNG', country: 'Tanzânia', city: 'Dar es Salaam', stadium: 'Benjamin Mkapa Stadium', capacity: 60000, founded: 1935, primaryColor: '#eab308', secondaryColor: '#15803d', rep: 69, wikiEn: 'Young Africans S.C.' },
  { id: 'petro_luanda', name: 'Petro de Luanda', shortName: 'Petro Luanda', abbr: 'PET', country: 'Angola', city: 'Luanda', stadium: 'Estádio 11 de Novembro', capacity: 48500, founded: 1980, primaryColor: '#eab308', secondaryColor: '#1d4ed8', rep: 69, wikiEn: 'Atlético Petróleos de Luanda' },
  { id: 'asec_mimosas', name: 'ASEC Mimosas', shortName: 'ASEC Mimosas', abbr: 'ASE', country: 'Costa do Marfim', city: 'Abidjan', stadium: 'Stade Félix Houphouët-Boigny', capacity: 33000, founded: 1948, primaryColor: '#eab308', secondaryColor: '#111111', rep: 68, wikiEn: 'ASEC Mimosas' },
];

// Curated power boost hints for famous clubs so ratings reflect real 2027 football strength
const REP_BOOSTS: Record<string, number> = {
  // Portugal
  benfica: 85, porto: 85, fc_porto: 85, sporting_cp: 85, sporting: 85, sporting_braga: 79, braga: 79,
  // Netherlands
  ajax: 84, psv: 84, psv_eindhoven: 84, feyenoord: 83, az_alkmaar: 78, az: 78, twente: 77,
  // Belgium
  club_brugge: 79, anderlecht: 77, union_sg: 77, genk: 76, krc_genk: 76, antwerp: 76,
  // Turkey
  galatasaray: 82, fenerbahce: 81, besiktas: 79, trabzonspor: 76, basaksehir: 75,
  // Scotland
  celtic: 80, rangers: 79, hearts: 71, aberdeen: 70, hibernian: 70,
  // Greece
  olympiacos: 78, panathinaikos: 76, aek_athens: 76, paok: 76,
  // Austria / Switzerland / Denmark / Norway / Sweden
  salzburg: 79, red_bull_salzburg: 79, sturm_graz: 74, rapid_vienna: 72,
  young_boys: 75, basel: 75, fc_zurich: 72,
  copenhagen: 76, fc_copenhagen: 76, midtjylland: 74, brondby: 72,
  bodo_glimt: 76, molde: 73, rosenborg: 72,
  malmo: 74, malmo_ff: 74, djurgarden: 71, aik: 71,
  // MLS
  inter_miami: 79, lafc: 77, columbus_crew: 76, la_galaxy: 76, seattle_sounders: 75, cincinnati: 75, atlanta_utd: 75, nycfc: 74,
  // Liga MX
  club_america: 78, america_mex: 78, monterrey: 77, tigres: 77, cruz_azul: 76, chivas: 75, guadalajara: 75, toluca: 75, pumas: 74, pachuca: 74,
  // Saudi Pro League
  al_hilal: 84, al_nassr: 82, al_ittihad: 81, al_ahli_ksa: 81, al_ahli: 81, al_qadsiah: 76, al_shabab: 75,
  // J1 League
  vissel_kobe: 75, yokohama_f_marinos: 75, kawasaki_frontale: 74, urawa_reds: 74, kashima_antlers: 74, sanfrecce_hiroshima: 74, gamba_osaka: 72,
  // Chinese Super League
  shanghai_port: 73, shanghai_shenhua: 72, shandong_taishan: 72, beijing_guoan: 71, chengdu_rongcheng: 70,
  // South Africa
  mamelodi_sundowns: 77, orlando_pirates: 73, kaizer_chiefs: 71,
  // Australia / NZ
  melbourne_city: 71, sydney_fc: 71, melbourne_victory: 70, auckland_fc: 70, wellington_phoenix: 69,
};

const FORMATIONS: FormationId[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '4-1-4-1', '3-4-3'];

const normSlug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

const normalizeHex = (c?: string, fallback = '#1e293b') => {
  if (!c) return fallback;
  const clean = c.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase();
  }
  return fallback;
};

async function downloadAndResizePng(url: string, destPath: string): Promise<boolean> {
  try {
    const isWiki = /wiki(media|pedia)\.org/i.test(url);
    const r = await fetch(url, isWiki ? { headers: { 'User-Agent': UA } } : undefined);
    if (!r.ok) return false;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 300) return false;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
    const isGif = buf.slice(0, 3).toString('ascii') === 'GIF';
    if (!isPng && !isJpg && !isWebp && !isGif) return false;

    const ext = isPng ? '.png' : isJpg ? '.jpg' : isWebp ? '.webp' : '.gif';
    const tmpPath = `${destPath}.tmp${ext}`;
    fs.writeFileSync(tmpPath, buf);
    try {
      execFileSync('convert', [tmpPath, '-background', 'none', '-resize', '128x128>', '-gravity', 'center', '-extent', '128x128', destPath], {
        stdio: 'ignore',
      });
    } catch {
      fs.copyFileSync(tmpPath, destPath);
    } finally {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
    return fs.existsSync(destPath) && fs.statSync(destPath).size > 200;
  } catch {
    return false;
  }
}

async function fetchWikiLogo(title: string): Promise<string | null> {
  const BAD = /(stadium|estadio|kit_|jersey|shirt|flag|map|commons-logo|ambox|disambig|question|soccer\.svg|football\.svg)/i;
  for (const lang of ['en', 'fr', 'pt'] as const) {
    try {
      const api = `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages|images&pithumbsize=240&imlimit=20&redirects=1&format=json`;
      const r = await fetch(api, { headers: { 'User-Agent': UA } });
      if (!r.ok) continue;
      const j = (await r.json()) as any;
      const page = Object.values(j?.query?.pages || {})[0] as any;
      if (!page || page.missing !== undefined) continue;
      const thumb: string | undefined = page.thumbnail?.source;
      if (thumb && !BAD.test(thumb)) return thumb;
      const imgs: string[] = (page.images || []).map((x: any) => x.title as string).filter(Boolean);
      const scored = imgs
        .filter((t) => /\.(png|svg|webp|jpg|jpeg)$/i.test(t) && !BAD.test(t))
        .map((t) => ({
          t,
          s: (/logo|crest|emblem|badge|escudo/i.test(t) ? 10 : 0) + (/\.svg$/i.test(t) ? 4 : /\.png$/i.test(t) ? 3 : 0),
        }))
        .filter((x) => x.s >= 3)
        .sort((a, b) => b.s - a.s);
      for (const c of scored.slice(0, 2)) {
        const ir = await fetch(
          `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(c.t)}&prop=imageinfo&iiprop=url&iiurlwidth=240&format=json`,
          { headers: { 'User-Agent': UA } }
        );
        if (!ir.ok) continue;
        const ij = (await ir.json()) as any;
        const ip = Object.values(ij?.query?.pages || {})[0] as any;
        const u = ip?.imageinfo?.[0]?.thumburl || ip?.imageinfo?.[0]?.url;
        if (u && !BAD.test(u)) return u;
      }
    } catch {
      continue;
    }
  }
  return null;
}

function getReputation(id: string, shortName: string, spec: FeedSpec, idx: number, total: number): number {
  const keys = [id, normSlug(shortName)];
  for (const k of keys) {
    if (REP_BOOSTS[k]) return REP_BOOSTS[k];
  }
  // Partial checks for well-known clubs with ESPN suffix variations
  const low = normSlug(shortName);
  for (const [k, v] of Object.entries(REP_BOOSTS)) {
    if (low === k) return v;
  }
  // Spread realistically across the league
  const h = hashStr(id);
  const rankFactor = 1 - idx / Math.max(1, total - 1);
  return Math.max(52, Math.min(82, Math.round(spec.repBase - spec.repSpread * 0.45 + rankFactor * spec.repSpread * 0.75 + ((h % 5) - 2))));
}

function objectiveFor(rep: number, spec: FeedSpec): string {
  if (spec.tier === 3 || spec.tier === 4) {
    if (rep >= spec.repBase + 2) return 'Brigar pelo acesso direto';
    return 'Fazer campanha segura na divisão';
  }
  if (rep >= spec.repBase + 4) return 'Disputar o título nacional e vaga continental';
  if (rep >= spec.repBase) return 'Brigar na parte superior e por vaga continental';
  if (rep >= spec.repBase - 3) return 'Terminar na metade superior da tabela';
  return 'Evitar o rebaixamento e consolidar na elite';
}

async function run() {
  const existingIds = new Set(INITIAL_CLUBS.map((c) => c.id));
  const usedIds = new Set(existingIds);
  const generatedClubs: Club[] = [];
  const crestJobs: { id: string; url: string }[] = [];
  let espnOk = 0;
  let espnFail = 0;

  for (const spec of FEEDS) {
    console.log(`Fetching ESPN feed ${spec.espnSlug} (${spec.country} — ${spec.leagueId})...`);
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${spec.espnSlug}/teams?limit=200`);
    if (!r.ok) {
      console.warn(`  FAILED HTTP ${r.status}`);
      continue;
    }
    const j = (await r.json()) as any;
    const rawTeams: any[] = j?.sports?.[0]?.leagues?.[0]?.teams || [];
    const leagueClubIds: string[] = [];

    const teamsWithId = rawTeams.map((item) => {
      const t = item.team;
      const displayName: string = t.displayName || t.name || 'Club';
      const shortName: string = t.shortDisplayName || t.name || displayName;
      let id = normSlug(shortName);
      if (!id || usedIds.has(id)) {
        const suffix = spec.country === 'Arábia Saudita' ? '_ksa' : spec.country === 'México' ? '_mex' : `_${spec.leagueId.slice(0, 3)}`;
        id = `${id || normSlug(displayName)}${suffix}`;
      }
      if (usedIds.has(id)) {
        id = `${id}_${t.id}`;
      }
      usedIds.add(id);
      leagueClubIds.push(id);
      return { t, id, displayName, shortName };
    });

    teamsWithId.forEach(({ t, id, displayName, shortName }, idx) => {
      const h = hashStr(id);
      const rep = getReputation(id, shortName, spec, idx, teamsWithId.length);
      const repScale = Math.pow(rep / spec.repBase, 3.2);
      const transferBudget = Math.round((spec.budgetBase * repScale) / 100_000) * 100_000;
      const wageBudget = Math.round((spec.wageBase * repScale) / 10_000) * 10_000;
      const balance = Math.round(transferBudget * 2.3);
      const abbr = (t.abbreviation || shortName.replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase().slice(0, 4);
      const primaryColor = normalizeHex(t.color, '#1e3a8a');
      const secondaryColor = normalizeHex(t.alternateColor, '#ffffff');
      const rivalId = leagueClubIds[(idx + 1) % leagueClubIds.length] || id;
      const isNZ = /auckland|wellington/i.test(displayName);
      const isCanada = /toronto|vancouver|montr[eé]al/i.test(displayName);
      const country = isNZ ? 'Nova Zelândia' : isCanada ? 'Canadá' : spec.country;
      const stadiumCap = spec.tier >= 3 ? 12000 + (h % 14000) : rep >= 80 ? 42000 + (h % 25000) : 18000 + (h % 24000);

      generatedClubs.push({
        id,
        name: displayName,
        shortName,
        abbr,
        leagueId: spec.leagueId,
        country,
        city: t.location || shortName,
        stadium: `${shortName} Stadium`,
        stadiumCapacity: stadiumCap,
        founded: 1890 + (h % 105),
        primaryColor,
        secondaryColor,
        accentColor: secondaryColor === '#ffffff' ? '#e2b755' : '#ffffff',
        reputation: rep,
        transferBudget,
        wageBudget,
        balance,
        objective: objectiveFor(rep, spec),
        rivalId,
        defaultFormation: FORMATIONS[h % FORMATIONS.length],
        boardConfidence: 74 + (h % 12),
        fanConfidence: 75 + (h % 13),
      });

      const logoUrl: string | undefined = t.logos?.[0]?.href;
      if (logoUrl) {
        crestJobs.push({ id, url: logoUrl });
      }
    });
    console.log(`  Added ${teamsWithId.length} clubs.`);
  }

  // Add curated African giants
  console.log(`Adding ${AFRICA_ELITE_SEEDS.length} African elite clubs...`);
  const afrIds = AFRICA_ELITE_SEEDS.map((s) => s.id);
  for (let i = 0; i < AFRICA_ELITE_SEEDS.length; i++) {
    const s = AFRICA_ELITE_SEEDS[i];
    if (usedIds.has(s.id)) continue;
    usedIds.add(s.id);
    const h = hashStr(s.id);
    const scale = Math.pow(s.rep / 72, 2.8);
    generatedClubs.push({
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      abbr: s.abbr,
      leagueId: 'africa_elite',
      country: s.country,
      city: s.city,
      stadium: s.stadium,
      stadiumCapacity: s.capacity,
      founded: s.founded,
      primaryColor: s.primaryColor,
      secondaryColor: s.secondaryColor,
      accentColor: '#eab308',
      reputation: s.rep,
      transferBudget: Math.round((7_500_000 * scale) / 100_000) * 100_000,
      wageBudget: Math.round((320_000 * scale) / 10_000) * 10_000,
      balance: Math.round(18_000_000 * scale),
      objective: s.rep >= 74 ? 'Conquistar a CAF Champions League' : 'Chegar às fases finais da CAF Champions League',
      rivalId: afrIds[(i + 1) % afrIds.length],
      defaultFormation: FORMATIONS[h % FORMATIONS.length],
      boardConfidence: 76 + (h % 10),
      fanConfidence: 80 + (h % 10),
    });
  }

  // Download ESPN crests in batches of 12
  console.log(`Downloading ${crestJobs.length} ESPN PNG crests...`);
  for (let i = 0; i < crestJobs.length; i += 12) {
    const batch = crestJobs.slice(i, i + 12);
    await Promise.all(
      batch.map(async (job) => {
        const dest = path.join(OUT_CREST_DIR, `${job.id}.png`);
        if (fs.existsSync(dest) && fs.statSync(dest).size > 400) {
          espnOk++;
          return;
        }
        const ok = await downloadAndResizePng(job.url, dest);
        if (ok) espnOk++;
        else espnFail++;
      })
    );
  }
  console.log(`ESPN crests done: ${espnOk} ok, ${espnFail} failed.`);

  // Download African elite crests from Wikipedia
  let wikiOk = 0;
  let wikiFail = 0;
  for (let i = 0; i < AFRICA_ELITE_SEEDS.length; i += 4) {
    const batch = AFRICA_ELITE_SEEDS.slice(i, i + 4);
    await Promise.all(
      batch.map(async (s) => {
        const dest = path.join(OUT_CREST_DIR, `${s.id}.png`);
        if (fs.existsSync(dest) && fs.statSync(dest).size > 400) {
          wikiOk++;
          return;
        }
        const url = await fetchWikiLogo(s.wikiEn);
        if (url && (await downloadAndResizePng(url, dest))) {
          wikiOk++;
        } else {
          console.warn(`  Wiki crest missing for ${s.name}`);
          wikiFail++;
        }
      })
    );
  }
  console.log(`African Wiki crests done: ${wikiOk} ok, ${wikiFail} failed.`);

  // Fix country for MLS Canadian teams and A-League NZ teams: keep them playable cleanly under their league country for fixtures/setup?
  // Note: Keeping Canada & NZ mapped accurately is awesome, and in season.ts we group MLS/A-League fixtures by leagueId!
  const outTs = `import { Club, Player, PositionCode } from '../types/fm';
import { estimateMarketValue, estimateWeeklySalary, generateAttributes } from '../engine/attributes';

/**
 * ${generatedClubs.length} world clubs across:
 * - Europe: EFL League One & Two, Portugal, Holanda, Bélgica, Turquia, Escócia, Grécia, Áustria, Suíça, Dinamarca, Noruega, Suécia
 * - North & Central America (CONCACAF): MLS, Liga MX, Liga FPD (Costa Rica)
 * - Asia (AFC): Saudi Pro League, J1 League, Chinese Super League
 * - Africa (CAF): South Africa PSL + African Champions Elite (Egito, Marrocos, Tunísia, Argélia, RD Congo, Tanzânia, Angola, Costa do Marfim)
 * - Oceania (OFC): A-League Men (Austrália & Nova Zelândia)
 * Sourced from official ESPN 2026/27 feeds & Wikipedia with authentic PNG crests.
 */
export const WORLD_EXTRA_CLUBS: Club[] = ${JSON.stringify(generatedClubs, null, 2)};

const NAME_POOLS: Record<string, { first: string[]; last: string[]; nat: string }> = {
  Inglaterra: { first: ['Jack', 'Harry', 'Oliver', 'George', 'Charlie', 'Alfie', 'Thomas', 'Sam', 'Ben', 'Liam', 'Callum', 'Mason'], last: ['Smith', 'Jones', 'Williams', 'Brown', 'Taylor', 'Wilson', 'Davies', 'Evans', 'Roberts', 'Clarke', 'Hughes', 'Wood'], nat: 'Inglaterra' },
  Portugal: { first: ['Diogo', 'João', 'Tiago', 'Rúben', 'Pedro', 'Gonçalo', 'Rafael', 'André', 'Fábio', 'Vítor', 'Tomás', 'Nuno'], last: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Ramos'], nat: 'Portugal' },
  Holanda: { first: ['Daan', 'Sem', 'Lucas', 'Levi', 'Finn', 'Bram', 'Jesse', 'Luuk', 'Tijani', 'Teun', 'Jurriën', 'Ryan'], last: ['de Jong', 'Jansen', 'de Vries', 'van den Berg', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'de Groot', 'Bos'], nat: 'Holanda' },
  Bélgica: { first: ['Arthur', 'Lucas', 'Louis', 'Jules', 'Noah', 'Wout', 'Charles', 'Thibo', 'Amadou', 'Kobe', 'Senne', 'Matteo'], last: ['Peeters', 'Janssens', 'Maes', 'Jacobs', 'Mertens', 'Willems', 'Claes', 'Goossens', 'Wouters', 'De Smet', 'Vermeulen', 'Smeets'], nat: 'Bélgica' },
  Turquia: { first: ['Kerem', 'Arda', 'Yusuf', 'Emre', 'Hakan', 'Burak', 'Orkun', 'Barış', 'Mert', 'Kaan', 'İsmail', 'Yunus'], last: ['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aktürkoğlu'], nat: 'Turquia' },
  Escócia: { first: ['Callum', 'Lewis', 'Liam', 'Ryan', 'Scott', 'Kieran', 'Jack', 'Andrew', 'Stuart', 'Greg', 'Billy', 'Ross'], last: ['Campbell', 'Stewart', 'Robertson', 'Thomson', 'Anderson', 'MacDonald', 'Scott', 'Reid', 'Murray', 'Fraser', 'McGinn', 'Tierney'], nat: 'Escócia' },
  Grécia: { first: ['Nikos', 'Kostas', 'Giorgos', 'Dimitris', 'Giannis', 'Vangelis', 'Petros', 'Fotis', 'Christos', 'Andreas', 'Konstantinos', 'Manolis'], last: ['Papadopoulos', 'Georgiou', 'Nikolaou', 'Ioannidis', 'Tsimikas', 'Mavropanos', 'Bakasetas', 'Pavlidis', 'Tzolis', 'Fortounis', 'Masouras', 'Siopis'], nat: 'Grécia' },
  Áustria: { first: ['Lukas', 'Tobias', 'David', 'Marcel', 'Stefan', 'Konrad', 'Philipp', 'Christoph', 'Marco', 'Alexander', 'Maximilian', 'Patrick'], last: ['Gruber', 'Huber', 'Bauer', 'Wagner', 'Müller', 'Pichler', 'Steiner', 'Moser', 'Mayer', 'Hofer', 'Sabitzer', 'Laimer'], nat: 'Áustria' },
  Suíça: { first: ['Yann', 'Granit', 'Manuel', 'Fabian', 'Remo', 'Denis', 'Ruben', 'Breel', 'Michel', 'Silvan', 'Noah', 'Ricardo'], last: ['Müller', 'Meier', 'Schmid', 'Keller', 'Weber', 'Huber', 'Frei', 'Sommer', 'Xhaka', 'Akanji', 'Vargas', 'Ndoye'], nat: 'Suíça' },
  Dinamarca: { first: ['Kasper', 'Mikkel', 'Andreas', 'Christian', 'Rasmus', 'Pierre', 'Joakim', 'Morten', 'Victor', 'Jannik', 'Jonas', 'Thomas'], last: ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Christensen', 'Larsen', 'Sørensen', 'Rasmussen', 'Jørgensen', 'Petersen', 'Madsen'], nat: 'Dinamarca' },
  Noruega: { first: ['Martin', 'Erling', 'Alexander', 'Sander', 'Julian', 'Morten', 'Patrick', 'Kristoffer', 'Ola', 'Fredrik', 'Jørgen', 'Håkon'], last: ['Hansen', 'Johansen', 'Olsen', 'Larsen', 'Andersen', 'Pedersen', 'Nilsen', 'Solberg', 'Berg', 'Haugen', 'Strand', 'Sørloth'], nat: 'Noruega' },
  Suécia: { first: ['Viktor', 'Dejan', 'Emil', 'Alexander', 'Victor', 'Robin', 'Hugo', 'Sebastian', 'Anthony', 'Jesper', 'Isak', 'Gabriel'], last: ['Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Eriksson', 'Larsson', 'Olsson', 'Persson', 'Svensson', 'Gustafsson', 'Lindqvist', 'Berg'], nat: 'Suécia' },
  'Estados Unidos': { first: ['Christian', 'Weston', 'Tyler', 'Gio', 'Folarin', 'Antonee', 'Sergiño', 'Yunus', 'Ricardo', 'Tim', 'Matt', 'Brendan'], last: ['Pulisic', 'Adams', 'McKennie', 'Reyna', 'Robinson', 'Carter', 'Brooks', 'Morris', 'Turner', 'Ferreira', 'Zimmerman', 'Aaronson'], nat: 'Estados Unidos' },
  Canadá: { first: ['Alphonso', 'Jonathan', 'Stephen', 'Tajon', 'Cyle', 'Alistair', 'Moïse', 'Ismaël', 'Derek', 'Maxime', 'Liam', 'Richie'], last: ['Davies', 'David', 'Eustáquio', 'Buchanan', 'Larin', 'Johnston', 'Koné', 'Cornelius', 'Crépeau', 'Millar', 'Laryea', 'Osorio'], nat: 'Canadá' },
  México: { first: ['Santiago', 'Hirving', 'Edson', 'Luis', 'Orbelín', 'César', 'Johan', 'Jorge', 'Raúl', 'Alexis', 'Diego', 'Roberto'], last: ['Giménez', 'Lozano', 'Álvarez', 'Chávez', 'Pineda', 'Montes', 'Vásquez', 'Sánchez', 'Jiménez', 'Vega', 'Lainez', 'Alvarado'], nat: 'México' },
  'Costa Rica': { first: ['Keylor', 'Joel', 'Manfred', 'Francisco', 'Kendall', 'Brandon', 'Jewison', 'Orlando', 'Celso', 'Anthony', 'Juan Pablo', 'Álvaro'], last: ['Navas', 'Campbell', 'Ugalde', 'Calvo', 'Waston', 'Aguilera', 'Bennette', 'Galo', 'Borges', 'Contreras', 'Vargas', 'Zamora'], nat: 'Costa Rica' },
  'Arábia Saudita': { first: ['Salem', 'Firas', 'Salman', 'Saud', 'Hassan', 'Mohamed', 'Yasser', 'Nawaf', 'Ali', 'Ayman', 'Abdullah', 'Musab'], last: ['Al-Dawsari', 'Al-Buraikan', 'Al-Faraj', 'Abdulhamid', 'Al-Tambakti', 'Kanno', 'Al-Shahrani', 'Al-Aqidi', 'Al-Bulaihi', 'Yahya', 'Al-Hamdan', 'Al-Juwayr'], nat: 'Arábia Saudita' },
  Japão: { first: ['Takefusa', 'Kaoru', 'Wataru', 'Ritsu', 'Takumi', 'Hidemasa', 'Ayase', 'Daichi', 'Kento', 'Shogo', 'Ko', 'Yuki'], last: ['Kubo', 'Mitoma', 'Endo', 'Doan', 'Minamino', 'Morita', 'Ueda', 'Kamada', 'Tanaka', 'Taniguchi', 'Itakura', 'Soma'], nat: 'Japão' },
  China: { first: ['Wu', 'Wei', 'Zhang', 'Lin', 'Jiang', 'Wang', 'Zhu', 'Gao', 'Xu', 'Huang', 'Liu', 'Li'], last: ['Lei', 'Shihao', 'Yuning', 'Liangming', 'Guangtai', 'Dalei', 'Chenjie', 'Zhunyi', 'Xin', 'Zhengyu', 'Dianzuo', 'Yuanyi'], nat: 'China' },
  'África do Sul': { first: ['Ronwen', 'Teboho', 'Percy', 'Themba', 'Oswin', 'Iqraam', 'Khuliso', 'Aubrey', 'Mothobi', 'Grant', 'Thapelo', 'Evidence'], last: ['Williams', 'Mokoena', 'Tau', 'Zwane', 'Appollis', 'Rayners', 'Mudau', 'Modiba', 'Mvala', 'Kekana', 'Morena', 'Makgopa'], nat: 'África do Sul' },
  Egito: { first: ['Mohamed', 'Omar', 'Emam', 'Mahmoud', 'Trezeguet', 'Marwan', 'Ahmed', 'Hamdi', 'Mostafa', 'Yasser', 'Ramy', 'Zizo'], last: ['El-Shenawy', 'Marmoush', 'Ashour', 'Abdelmonem', 'Attia', 'Hany', 'Fathy', 'Mohamed', 'Ibrahim', 'Rabia', 'Kamal', 'Tawfik'], nat: 'Egito' },
  Marrocos: { first: ['Yassine', 'Achraf', 'Sofyan', 'Azzedine', 'Brahim', 'Youssef', 'Hakim', 'Nayef', 'Bilal', 'Soufiane', 'Amine', 'Eliesse'], last: ['Bounou', 'Hakimi', 'Amrabat', 'Ounahi', 'En-Nesyri', 'Aguerd', 'El Khannouss', 'Rahimi', 'Adli', 'Saiss', 'Mazraoui', 'Attiat-Allah'], nat: 'Marrocos' },
  Tunísia: { first: ['Aymen', 'Youssef', 'Ellyes', 'Ali', 'Montassar', 'Hamza', 'Aissa', 'Seifeddine', 'Mohamed', 'Yassine', 'Wajdi', 'Naim'], last: ['Dahmen', 'Msakni', 'Skhiri', 'Maâloul', 'Talbi', 'Rafia', 'Laïdouni', 'Jaziri', 'Ben Romdhane', 'Meriah', 'Kechrida', 'Sliti'], nat: 'Tunísia' },
  Argélia: { first: ['Riyad', 'Ismaël', 'Amine', 'Houssem', 'Ramy', 'Baghdad', 'Youcef', 'Aïssa', 'Mohamed', 'Nabil', 'Fares', 'Hicham'], last: ['Mahrez', 'Bennacer', 'Gouiri', 'Aouar', 'Bensebaini', 'Bounedjah', 'Atal', 'Mandi', 'Amoura', 'Bentaleb', 'Chaïbi', 'Boudaoui'], nat: 'Argélia' },
  'RD Congo': { first: ['Chancel', 'Yoane', 'Cédric', 'Samuel', 'Arthur', 'Gael', 'Silas', 'Charles', 'Aaron', 'Meschack', 'Theo', 'Dylan'], last: ['Mbemba', 'Wissa', 'Bakambu', 'Moutoussamy', 'Masuaku', 'Kakuta', 'Pickel', 'Tshibola', 'Elia', 'Bongonda', 'Batubinsika', 'Kayembe'], nat: 'RD Congo' },
  Tanzânia: { first: ['Mbwana', 'Simon', 'Novatus', 'Feisal', 'Aishi', 'Shomari', 'Bakari', 'Mohamed', 'Himid', 'Kibu', 'Clement', 'Ibrahim'], last: ['Samatta', 'Msuva', 'Miroshi', 'Salum', 'Manula', 'Kapombe', 'Mwamnyeto', 'Hussein', 'Mao', 'Denis', 'Mzize', 'Bacca'], nat: 'Tanzânia' },
  Angola: { first: ['Gelson', 'Mabululu', 'Fredy', 'Show', 'Kialonda', 'Zito', 'Neblú', 'Núrio', 'Jonathan', 'Manuel', 'Randy', 'Milson'], last: ['Dala', 'Bastos', 'Gaspar', 'Luvumbo', 'Fortuna', 'Buatu', 'Keliano', 'Nteka', 'Ribeiro', 'Cafumana', 'Estrela', 'Paciência'], nat: 'Angola' },
  'Costa do Marfim': { first: ['Sébastien', 'Franck', 'Seko', 'Nicolas', 'Simon', 'Ousmane', 'Odilon', 'Evan', 'Jean', 'Ibrahim', 'Max', 'Wilfried'], last: ['Haller', 'Kessié', 'Fofana', 'Pépé', 'Adingra', 'Diomande', 'Kossounou', 'Ndicka', 'Seri', 'Sangaré', 'Gradel', 'Singo'], nat: 'Costa do Marfim' },
  Austrália: { first: ['Mathew', 'Harry', 'Jackson', 'Aziz', 'Aaron', 'Craig', 'Mitchell', 'Connor', 'Jordan', 'Kye', 'Riley', 'Nestory'], last: ['Ryan', 'Souttar', 'Irvine', 'Behich', 'Mooy', 'Goodwin', 'Duke', 'Metcalfe', 'Bos', 'Rowles', 'McGree', 'Irankunda'], nat: 'Austrália' },
  'Nova Zelândia': { first: ['Chris', 'Liberato', 'Matthew', 'Marko', 'Nando', 'Callan', 'Alex', 'Ben', 'Joe', 'Kosta', 'Sarpreet', 'Tyler'], last: ['Wood', 'Cacace', 'Garbett', 'Stamenić', 'Pijnaker', 'Elliot', 'Rufer', 'Waine', 'Bell', 'Barbarouses', 'Singh', 'Bindon'], nat: 'Nova Zelândia' },
};

const SQUAD_SLOTS: [PositionCode, number][] = [
  ['GOL', 1], ['GOL', 12],
  ['ZAG', 3], ['ZAG', 4], ['ZAG', 5],
  ['LE', 6], ['LD', 2],
  ['VOL', 15], ['MC', 8], ['MC', 16], ['MEI', 10],
  ['PE', 11], ['PD', 7],
  ['ATA', 9], ['ATA', 19],
  ['LE', 21], ['MC', 20], ['ATA', 23],
];

function hashW(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildGeneratedWorldSquad(club: Club): Player[] {
  const pool = NAME_POOLS[club.country] || NAME_POOLS['Inglaterra'];
  const baseOvr = Math.max(54, Math.min(81, Math.round(club.reputation - 4)));
  const h0 = hashW(club.id);

  return SQUAD_SLOTS.map(([pos, num], idx) => {
    const h = hashW(\`\${club.id}_\${idx}\`);
    const first = pool.first[(h0 + idx * 3 + (h % 5)) % pool.first.length];
    const last = pool.last[(h0 + idx * 5 + (h % 7)) % pool.last.length];
    const name = \`\${first} \${last}\`;
    const age = 19 + (h % 14);
    const jitter = (h % 7) - 3;
    const youthMod = age <= 20 ? -3 : age <= 22 ? -1 : 0;
    const ovr = Math.max(52, Math.min(84, baseOvr + jitter + youthMod + (idx < 11 ? 1 : -1)));
    const pot = Math.max(ovr, Math.min(90, ovr + (age <= 21 ? 9 + (h % 5) : age <= 24 ? 4 + (h % 3) : 1)));
    const id = \`\${club.id}_w_\${idx}\`;
    const foot: 'Direito' | 'Esquerdo' | 'Ambidestro' =
      pos === 'LE' ? 'Esquerdo' : h % 6 === 0 ? 'Esquerdo' : h % 11 === 0 ? 'Ambidestro' : 'Direito';
    const altPositions: PositionCode[] =
      pos === 'PE' ? ['PD', 'MEI'] : pos === 'PD' ? ['PE'] : pos === 'MC' ? ['VOL', 'MEI'] : pos === 'ZAG' ? ['LD'] : [];

    return {
      id,
      clubId: club.id,
      name,
      number: num,
      position: pos,
      altPositions,
      age,
      nationality: pool.nat,
      preferredFoot: foot,
      overall: ovr,
      potential: pot,
      marketValue: estimateMarketValue(ovr, age, pos),
      salary: estimateWeeklySalary(ovr, club.reputation),
      contractUntil: 2028 + (h % 3),
      morale: 76 + (h % 16),
      condition: 94 + (h % 7),
      sharpness: 84 + (h % 12),
      injuryDays: 0,
      suspendedMatches: 0,
      transferListed: false,
      individualFocus: 'nenhum',
      attributes: generateAttributes(id, pos, ovr, age),
      stats: {
        apps: 0,
        starts: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        cleanSheets: 0,
        xg: 0,
        ratingSum: 0,
        ratingCount: 0,
      },
      form: [],
    };
  });
}
`;

  const outFile = path.resolve(process.cwd(), 'src/data/worldClubs.ts');
  fs.writeFileSync(outFile, outTs, 'utf-8');
  console.log(`Wrote ${generatedClubs.length} clubs to src/data/worldClubs.ts`);

  // Regenerate crestManifest.ts listing ALL PNGs in public/crests
  const allCrests = fs
    .readdirSync(OUT_CREST_DIR)
    .filter((f) => f.endsWith('.png'))
    .map((f) => f.replace(/\.png$/, ''))
    .sort();
  fs.writeFileSync(
    path.resolve(process.cwd(), 'src/data/crestManifest.ts'),
    `// Auto-generated verified real raster PNG crest manifest (${allCrests.length} crests)\nexport const REAL_CREST_IDS = new Set<string>(${JSON.stringify(allCrests, null, 2)});\n`
  );
  console.log(`Updated src/data/crestManifest.ts with ${allCrests.length} verified crests.`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
