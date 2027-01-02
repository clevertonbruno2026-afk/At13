import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { buildInitialClubsAndPlayers } from '../src/data/clubs';

const UA = 'ProManager27/1.0 (https://promanager27.local; dev@promanager27.local)';
const TMP_DIR = '/tmp/real-faces-tiles';
const SHEET_DIR = path.resolve(process.cwd(), 'public/face-sheets');
const ATLAS_PATH = path.resolve(process.cwd(), 'src/data/faceAtlas.ts');
const CACHE_PATH = '/tmp/real-faces-manifest.json';

const TILE_SIZE = 112;
const COLS = 16;
const PER_SHEET = 256;

const FOOTBALL_RE =
  /futebolista|footballer|soccer player|futbolista|calciatore|footballeur|fußballspieler|goleiro|zagueiro|lateral|volante|meio-campista|meia-atacante|atacante|ponta|centroavante|goalkeeper|defender|midfielder|forward|striker|winger|guardameta|portero|defensa|centrocampista|delantero|portiere|difensore|attaccante|gardien|défenseur|milieu|attaquant|torwart|abwehrspieler|mittelfeldspieler|stürmer/i;

const REJECT_RE =
  /desambiguaç|disambiguation|may refer to|pode referir-se|club de fútbol|clube de futebol|football club|futebol clube|campeonato|estádio|stadium|basketball|basquete|tennis|tênis|actor|ator|singer|cantor|politician|político|swimmer|nadador|boxer|ciclista|cyclist/i;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type WikiLang = 'en' | 'pt' | 'es' | 'it' | 'fr' | 'de';

async function fetchJson(url: string, retries = 2): Promise<any | null> {
  for (let i = 0; i <= retries; i++) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (r.status === 429) {
        await sleep(600 * (i + 1));
        continue;
      }
      if (!r.ok) return null;
      return await r.json();
    } catch {
      if (i < retries) await sleep(250);
    }
  }
  return null;
}

async function fetchSummary(lang: WikiLang, title: string): Promise<any | null> {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title.replace(/ /g, '_')
  )}`;
  return fetchJson(url, 1);
}

async function searchWiki(lang: WikiLang, query: string): Promise<string[]> {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=3&format=json`;
  const j = await fetchJson(url, 1);
  return (j?.query?.search || []).map((x: any) => String(x.title || '')).filter(Boolean);
}

function isValidFootballerSummary(
  summary: any,
  playerName: string,
  clubName: string,
  clubShort: string,
  requireClubMatch: boolean
): boolean {
  if (!summary || summary.type === 'disambiguation' || !summary.thumbnail?.source) return false;
  const imgUrl = String(summary.thumbnail.source);
  if (/\.svg/i.test(imgUrl) || /no_image|placeholder|flag_of|coat_of_arms|logo|crest|emblem|kit_|jersey|silhouette/i.test(imgUrl)) {
    return false;
  }

  const titleNorm = norm(summary.title || '');
  const desc = String(summary.description || '');
  const ext = String(summary.extract || '');
  const fullText = `${desc} ${ext}`;

  if (REJECT_RE.test(fullText) && !/atua como|plays as|juega como|gioca come|joue|spielt/i.test(fullText)) {
    return false;
  }
  if (!FOOTBALL_RE.test(fullText)) return false;

  // Reject clearly retired historical players (born before 1982)
  const birthYearMatch = ext.match(/\b(1[89]\d{2}|20[0-2]\d)\b/);
  if (birthYearMatch) {
    const yr = Number(birthYearMatch[1]);
    if (yr >= 1800 && yr < 1982) return false;
  }

  const nameTokens = norm(playerName)
    .split(' ')
    .filter((t) => t.length >= 2 && !['de', 'da', 'do', 'dos', 'das', 'jr', 'junior', 'van', 'der', 'el', 'la', 'del'].includes(t));
  if (nameTokens.length === 0) return false;

  const isSingleWord = nameTokens.length === 1;
  const searchHaystack = `${titleNorm} ${norm(ext.slice(0, 220))}`;

  if (isSingleWord) {
    if (!titleNorm.includes(nameTokens[0])) return false;
  } else {
    const matched = nameTokens.filter((t) => searchHaystack.includes(t)).length;
    if (matched < Math.min(2, nameTokens.length)) return false;
  }

  const extNorm = norm(ext);
  const clubTokens = new Set([
    ...norm(clubShort).split(' ').filter((t) => t.length >= 4),
    ...norm(clubName).split(' ').filter((t) => t.length >= 4),
  ]);
  const stopClub = new Set(['clube', 'club', 'futebol', 'football', 'atletico', 'sport', 'sports', 'esporte', 'real', 'city', 'united', 'athletic', 'fc', 'sc', 'ec', 'ac', 'as', 'racing', 'sporting']);
  const meaningfulClubTokens = [...clubTokens].filter((t) => !stopClub.has(t));
  const hasClub =
    extNorm.includes(norm(clubShort)) ||
    meaningfulClubTokens.some((cp) => extNorm.includes(cp));

  if ((requireClubMatch || isSingleWord) && !hasClub) {
    return false;
  }

  return true;
}

function getLangsForPlayer(nationality: string, leagueId: string): WikiLang[] {
  if (leagueId === 'brasileirao' || leagueId === 'serie_b' || nationality === 'Brasil' || nationality === 'Portugal') {
    return ['pt', 'en'];
  }
  if (leagueId === 'laliga' || leagueId === 'argentina_primera' || ['Espanha', 'Argentina', 'Uruguai', 'Colômbia', 'Chile', 'Paraguai', 'Peru', 'Equador', 'Bolívia', 'Venezuela', 'México'].includes(nationality)) {
    return ['en', 'es', 'pt'];
  }
  if (leagueId === 'serie_a_ita' || nationality === 'Itália') {
    return ['en', 'it'];
  }
  if (leagueId === 'ligue1' || nationality === 'França') {
    return ['en', 'fr'];
  }
  if (leagueId === 'bundesliga' || nationality === 'Alemanha') {
    return ['en', 'de'];
  }
  return ['en', 'pt'];
}

async function findPlayerPhoto(
  player: { id: string; name: string; nationality: string; clubId: string },
  clubName: string,
  clubShort: string,
  leagueId: string
): Promise<{ url: string; source: string } | null> {
  const nameNorm = norm(player.name);
  const isSingleWord = nameNorm.split(' ').length === 1;
  const langs = getLangsForPlayer(player.nationality, leagueId);

  // 1. Direct summary (fastest, lowest quota)
  const suffixMap: Record<WikiLang, string> = {
    en: '(footballer)',
    pt: '(futebolista)',
    es: '(futbolista)',
    it: '(calciatore)',
    fr: '(football)',
    de: '(Fußballspieler)',
  };

  for (const lang of langs) {
    const titles = isSingleWord
      ? [`${player.name} ${suffixMap[lang]}`, player.name]
      : [player.name];
    for (const title of titles) {
      const s = await fetchSummary(lang, title);
      if (isValidFootballerSummary(s, player.name, clubName, clubShort, false)) {
        return { url: s.thumbnail.source, source: `${lang}:${s.title}` };
      }
    }
  }

  // 2. Targeted search fallback on primary language
  const primaryLang = langs[0];
  const kwMap: Record<WikiLang, string> = {
    en: 'footballer',
    pt: 'futebolista',
    es: 'futbolista',
    it: 'calciatore',
    fr: 'footballeur',
    de: 'Fußballspieler',
  };
  const titles = await searchWiki(primaryLang, `${player.name} ${clubShort} ${kwMap[primaryLang]}`);
  for (const t of titles.slice(0, 2)) {
    const s = await fetchSummary(primaryLang, t);
    if (isValidFootballerSummary(s, player.name, clubName, clubShort, true)) {
      return { url: s.thumbnail.source, source: `${primaryLang}:${s.title}` };
    }
  }

  return null;
}

async function downloadAndCrop(url: string, outPath: string): Promise<boolean> {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'image/*' },
      signal: AbortSignal.timeout(7500),
    });
    if (!r.ok) return false;
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    const ext = ct.includes('png') ? '.png' : ct.includes('webp') ? '.webp' : '.jpg';
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 1000) return false;
    const srcPath = outPath.replace(/\.png$/, '') + '.src' + ext;
    fs.writeFileSync(srcPath, buf);
    try {
      execFileSync(
        'convert',
        [
          srcPath,
          '-auto-orient',
          '-resize',
          `${TILE_SIZE}x${TILE_SIZE}^`,
          '-gravity',
          'north',
          '-extent',
          `${TILE_SIZE}x${TILE_SIZE}`,
          '-strip',
          '-quality',
          '80',
          outPath,
        ],
        { stdio: 'ignore' }
      );
    } finally {
      if (fs.existsSync(srcPath)) fs.unlinkSync(srcPath);
    }
    return fs.existsSync(outPath) && fs.statSync(outPath).size > 500;
  } catch {
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const packOnly = args.includes('--pack');
  const leaguesArg = args.find((a) => a.startsWith('--leagues='))?.split('=')[1] || 'brasileirao';
  const leagueSet = new Set(leaguesArg.split(',').map((s) => s.trim()).filter(Boolean));
  const limitArg = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] ?? 9999);
  const minOvrArg = Number(args.find((a) => a.startsWith('--min-ovr='))?.split('=')[1] ?? 0);

  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(SHEET_DIR, { recursive: true });

  const { clubs, players } = buildInitialClubsAndPlayers();

  let manifest: Record<string, { id: string; name: string; clubId: string; source: string; url?: string; tilePath: string }> = {};
  if (fs.existsSync(CACHE_PATH)) {
    try {
      manifest = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    } catch {
      manifest = {};
    }
  }

  if (!packOnly) {
    const usedUrls = new Set(Object.values(manifest).map((m) => m.url).filter(Boolean));
    const candidates = Object.values(players)
      .filter((p) => leagueSet.has(clubs[p.clubId]?.leagueId) && p.overall >= minOvrArg)
      .filter((p) => !manifest[p.id] || !fs.existsSync(manifest[p.id].tilePath))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, limitArg);

    console.log(`Buscando ${candidates.length} jogadores reais (ligas: ${[...leagueSet].join(', ')}, cache atual: ${Object.keys(manifest).length})...`);
    let cursor = 0;
    let found = 0;
    const CONCURRENCY = 4;

    async function worker() {
      while (cursor < candidates.length) {
        const idx = cursor++;
        const p = candidates[idx];
        const club = clubs[p.clubId];
        if (!club) continue;
        const hit = await findPlayerPhoto(p, club.name, club.shortName, club.leagueId);
        if (hit && !usedUrls.has(hit.url)) {
          usedUrls.add(hit.url);
          const tilePath = path.join(TMP_DIR, `${p.id}.png`);
          const ok = await downloadAndCrop(hit.url, tilePath);
          if (ok) {
            manifest[p.id] = {
              id: p.id,
              name: p.name,
              clubId: p.clubId,
              source: hit.source,
              url: hit.url,
              tilePath,
            };
            found++;
          }
        }
        if ((idx + 1) % 25 === 0 || idx + 1 === candidates.length) {
          fs.writeFileSync(CACHE_PATH, JSON.stringify(manifest), 'utf8');
          console.log(`Progresso ${idx + 1}/${candidates.length} (+${found} novas | total real: ${Object.keys(manifest).length})`);
        }
        await sleep(120);
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    fs.writeFileSync(CACHE_PATH, JSON.stringify(manifest), 'utf8');
    if (args.includes('--no-pack')) {
      console.log(`Lote concluído! Novas: ${found} | Total em cache: ${Object.keys(manifest).length}`);
      return;
    }
  }

  const matched = Object.values(manifest)
    .filter((m) => fs.existsSync(m.tilePath) && Boolean(players[m.id]))
    .sort((a, b) => a.id.localeCompare(b.id));
  console.log(`Empacotando ${matched.length} fotos reais em sprite sheets WebP compactos...`);

  for (const f of fs.readdirSync(SHEET_DIR)) {
    if (f.startsWith('serie_a_') && f.endsWith('.webp')) {
      fs.unlinkSync(path.join(SHEET_DIR, f));
    }
  }

  const sheetRows: number[] = [];
  const indexMap: Record<string, number> = {};
  const totalSheets = Math.ceil(matched.length / PER_SHEET);
  let totalBytes = 0;

  for (let s = 0; s < totalSheets; s++) {
    const slice = matched.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
    const rows = Math.ceil(slice.length / COLS);
    sheetRows.push(rows);
    slice.forEach((item, localIdx) => {
      indexMap[item.id] = s * PER_SHEET + localIdx;
    });

    const sheetOut = path.join(SHEET_DIR, `serie_a_${s}.webp`);
    execFileSync(
      'montage',
      [
        ...slice.map((x) => x.tilePath),
        '-tile',
        `${COLS}x${rows}`,
        '-geometry',
        `${TILE_SIZE}x${TILE_SIZE}+0+0`,
        '-background',
        'transparent',
        '-strip',
        '-quality',
        '80',
        sheetOut,
      ],
      { stdio: 'ignore' }
    );
    const bytes = fs.statSync(sheetOut).size;
    totalBytes += bytes;
    console.log(`Gerado ${path.basename(sheetOut)} (${slice.length} fotos, ${COLS}x${rows}, ${(bytes / 1024).toFixed(1)} KB)`);
  }

  const atlasLines = [
    '// Auto-generated sprite sheet index for verified real player photographs (Wikimedia Commons / Wikipedia CC).',
    `export const FACE_SHEET_COLS = ${COLS};`,
    `export const FACE_PER_SHEET = ${PER_SHEET};`,
    `export const FACE_SHEET_ROWS: number[] = [${sheetRows.join(', ')}];`,
    '',
    'export const FACE_INDEX: Record<string, number> = {',
    ...Object.entries(indexMap).map(([k, v]) => `  ${JSON.stringify(k)}: ${v},`),
    '};',
    '',
  ];
  fs.writeFileSync(ATLAS_PATH, atlasLines.join('\n'), 'utf8');

  const byLeague: Record<string, number> = {};
  for (const m of matched) {
    const l = clubs[m.clubId]?.leagueId || 'other';
    byLeague[l] = (byLeague[l] || 0) + 1;
  }
  console.log(`\nDONE! Fotos reais: ${matched.length} | Peso total: ${(totalBytes / 1024).toFixed(1)} KB`);
  console.log('Por liga:', byLeague);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
