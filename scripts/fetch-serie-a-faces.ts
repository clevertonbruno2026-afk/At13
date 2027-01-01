import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { buildInitialClubsAndPlayers } from '../src/data/clubs';

const UA = 'ProManager27/1.0 (https://promanager27.local; dev@promanager27.local)';
const TMP_DIR = '/tmp/serie-a-faces';
const SHEET_DIR = path.resolve(process.cwd(), 'public/face-sheets');
const ATLAS_PATH = path.resolve(process.cwd(), 'src/data/faceAtlas.ts');
const CACHE_PATH = '/tmp/serie-a-faces-manifest.json';

const TILE_SIZE = 112;
const COLS = 16;
const PER_SHEET = 256;

const FOOTBALL_RE =
  /futebolista|footballer|soccer player|futbolista|goleiro|zagueiro|lateral|volante|meio-campista|meia-atacante|atacante|ponta|centroavante|goalkeeper|defender|midfielder|forward|striker|winger|guardameta|portero|defensa|centrocampista|delantero/i;

const REJECT_RE =
  /desambiguaç|disambiguation|may refer to|pode referir-se|club de fútbol|clube de futebol|football club|futebol clube|campeonato|estádio|stadium|treinador de futebol.*ex-futebolista/i;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string, retries = 2): Promise<any | null> {
  for (let i = 0; i <= retries; i++) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (r.status === 429) {
        await sleep(800 * (i + 1));
        continue;
      }
      if (!r.ok) return null;
      return await r.json();
    } catch {
      if (i < retries) await sleep(350);
    }
  }
  return null;
}

async function fetchSummary(lang: 'pt' | 'en' | 'es', title: string): Promise<any | null> {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title.replace(/ /g, '_')
  )}`;
  return fetchJson(url, 1);
}

async function searchWiki(lang: 'pt' | 'en' | 'es', query: string): Promise<string[]> {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=4&format=json`;
  const j = await fetchJson(url, 1);
  return (j?.query?.search || []).map((x: any) => String(x.title || '')).filter(Boolean);
}

function isValidFootballerSummary(
  summary: any,
  playerName: string,
  clubShort: string,
  requireClubMatch: boolean
): boolean {
  if (!summary || summary.type === 'disambiguation' || !summary.thumbnail?.source) return false;
  const imgUrl = String(summary.thumbnail.source);
  if (/\.svg/i.test(imgUrl) || /no_image|placeholder|flag_of|coat_of_arms/i.test(imgUrl)) {
    return false;
  }

  const titleNorm = norm(summary.title || '');
  const desc = String(summary.description || '');
  const ext = String(summary.extract || '');
  const fullText = `${desc} ${ext}`;

  if (REJECT_RE.test(fullText) && !/atua como|plays as|juega como/i.test(fullText)) return false;
  if (!FOOTBALL_RE.test(fullText)) return false;

  // Reject clearly retired historical players (born before 1980)
  const birthYearMatch = ext.match(/\b(1[89]\d{2}|20[0-2]\d)\b/);
  if (birthYearMatch) {
    const yr = Number(birthYearMatch[1]);
    if (yr >= 1800 && yr < 1980) return false;
  }

  const nameTokens = norm(playerName)
    .split(' ')
    .filter((t) => t.length >= 2 && !['de', 'da', 'do', 'dos', 'das', 'jr', 'junior'].includes(t));
  if (nameTokens.length === 0) return false;

  const isSingleWord = nameTokens.length === 1;
  const searchHaystack = `${titleNorm} ${norm(ext.slice(0, 180))}`;

  // Require all primary tokens for multi-word names (or first+last)
  if (isSingleWord) {
    if (!titleNorm.includes(nameTokens[0])) return false;
  } else {
    const matched = nameTokens.filter((t) => searchHaystack.includes(t)).length;
    if (matched < Math.min(2, nameTokens.length)) return false;
  }

  const clubToken = norm(clubShort);
  const clubParts = clubToken.split(' ').filter((t) => t.length >= 4);
  const hasClub =
    clubToken.length >= 3 &&
    (norm(ext).includes(clubToken) || clubParts.some((cp) => norm(ext).includes(cp)));

  if ((requireClubMatch || isSingleWord) && !hasClub) {
    // Allow if the player is a globally famous single-word Brazilian (e.g. Neymar, Hulk, Rodrygo)
    if (isSingleWord) {
      const hasCurrentCue = /futebolista|footballer|futbolista/i.test(desc);
      if (!hasCurrentCue || !hasClub) return false;
    } else {
      return false;
    }
  }

  return true;
}

const KNOWN_TITLE_OVERRIDES: Record<string, [lang: 'pt' | 'en' | 'es', title: string]> = {
  // Single-word Brazilian stars whose Wikipedia title is disambiguated or full name
  pedro: ['pt', 'Pedro Guilherme Abreu dos Santos'],
  neymar: ['pt', 'Neymar'],
  hulk: ['pt', 'Hulk (futebolista)'],
  danilo: ['pt', 'Danilo Luiz da Silva'],
  vitinho: ['pt', 'Vitinho (futebolista, 1993)'],
  jorginho: ['pt', 'Jorginho (futebolista)'],
  marlon: ['pt', 'Marlon Rodrigues Xavier'],
};

async function findPlayerPhoto(
  player: { id: string; name: string; nationality: string; clubId: string },
  clubShort: string
): Promise<{ url: string; source: string } | null> {
  const nameNorm = norm(player.name);
  const override = KNOWN_TITLE_OVERRIDES[nameNorm];
  if (override) {
    const s = await fetchSummary(override[0], override[1]);
    if (s?.thumbnail?.source && FOOTBALL_RE.test(`${s.description || ''} ${s.extract || ''}`)) {
      return { url: s.thumbnail.source, source: `${override[0]}:${s.title}` };
    }
  }

  const isSingleWord = nameNorm.split(' ').length === 1;
  const langs: ('pt' | 'en' | 'es')[] =
    player.nationality === 'Brasil' || player.nationality === 'Portugal'
      ? ['pt', 'en']
      : ['pt', 'en', 'es'];

  // 1. Direct summary attempts
  const directTitles = isSingleWord
    ? [`${player.name} (futebolista)`, `${player.name} (footballer)`, player.name]
    : [player.name, `${player.name} (futebolista)`, `${player.name} (footballer)`];

  for (const lang of langs) {
    for (const title of directTitles) {
      if (lang === 'pt' && title.includes('(footballer)')) continue;
      if (lang === 'en' && title.includes('(futebolista)')) continue;
      if (lang === 'es' && title.includes('(futebolista)')) continue;
      const s = await fetchSummary(lang, title);
      if (isValidFootballerSummary(s, player.name, clubShort, false)) {
        return { url: s.thumbnail.source, source: `${lang}:${s.title}` };
      }
    }
  }

  // 2. Fallback: targeted search with club name
  const queries: ['pt' | 'en' | 'es', string][] = [
    ['pt', `${player.name} ${clubShort} futebolista`],
    ['en', `${player.name} ${clubShort} footballer`],
  ];
  if (player.nationality !== 'Brasil' && player.nationality !== 'Portugal') {
    queries.push(['es', `${player.name} futbolista`]);
  }
  const seenTitles = new Set<string>();
  for (const [lang, q] of queries) {
    const titles = await searchWiki(lang, q);
    for (const t of titles.slice(0, 2)) {
      const key = `${lang}:${t}`;
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      const s = await fetchSummary(lang, t);
      if (isValidFootballerSummary(s, player.name, clubShort, true)) {
        return { url: s.thumbnail.source, source: `${lang}:${s.title}` };
      }
    }
  }

  return null;
}

async function downloadAndCrop(url: string, outPath: string): Promise<boolean> {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'image/*' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return false;
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    const ext = ct.includes('png') ? '.png' : ct.includes('webp') ? '.webp' : '.jpg';
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 800) return false;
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
          '82',
          outPath,
        ],
        { stdio: 'ignore' }
      );
    } finally {
      if (fs.existsSync(srcPath)) fs.unlinkSync(srcPath);
    }
    return fs.existsSync(outPath) && fs.statSync(outPath).size > 400;
  } catch {
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const packOnly = args.includes('--pack');
  const startArg = Number(args.find((a) => a.startsWith('--start='))?.split('=')[1] ?? 0);
  const countArg = Number(args.find((a) => a.startsWith('--count='))?.split('=')[1] ?? 9999);

  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(SHEET_DIR, { recursive: true });

  const { clubs, players } = buildInitialClubsAndPlayers();
  const targets = Object.values(players).filter(
    (p) => clubs[p.clubId]?.leagueId === 'brasileirao'
  );

  let manifest: Record<string, { id: string; name: string; clubId: string; source: string; tilePath: string }> = {};
  if (fs.existsSync(CACHE_PATH)) {
    try {
      manifest = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    } catch {
      manifest = {};
    }
  }

  if (!packOnly) {
    const slice = targets.slice(startArg, startArg + countArg);
    console.log(`Buscando lote [${startArg}..${startArg + slice.length - 1}] de ${targets.length} jogadores da Série A...`);
    let cursor = 0;
    let foundInBatch = 0;
    const CONCURRENCY = 10;
    async function worker() {
      while (cursor < slice.length) {
        const local = cursor++;
        const globalIdx = startArg + local;
        const p = slice[local];
        if (manifest[p.id] && fs.existsSync(manifest[p.id].tilePath)) continue;
        const clubShort = clubs[p.clubId]?.shortName || '';
        const hit = await findPlayerPhoto(p, clubShort);
        if (hit) {
          const tilePath = path.join(TMP_DIR, `${globalIdx.toString().padStart(4, '0')}.png`);
          const ok = await downloadAndCrop(hit.url, tilePath);
          if (ok) {
            manifest[p.id] = { id: p.id, name: p.name, clubId: p.clubId, source: hit.source, tilePath };
            foundInBatch++;
          }
        }
        if ((local + 1) % 30 === 0 || local + 1 === slice.length) {
          fs.writeFileSync(CACHE_PATH, JSON.stringify(manifest), 'utf8');
          console.log(`Lote ${local + 1}/${slice.length} (novas: ${foundInBatch}, total cache: ${Object.keys(manifest).length})`);
        }
        await sleep(30);
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    fs.writeFileSync(CACHE_PATH, JSON.stringify(manifest), 'utf8');
    if (args.includes('--no-pack')) {
      console.log(`Lote concluído! Total em cache: ${Object.keys(manifest).length}/${targets.length}`);
      return;
    }
  }

  const matched = Object.values(manifest)
    .filter((m) => fs.existsSync(m.tilePath))
    .sort((a, b) => a.id.localeCompare(b.id));
  console.log(`Empacotando ${matched.length} faces em sprite sheets WebP...`);

  // Clean old serie_a_*.webp sheets
  for (const f of fs.readdirSync(SHEET_DIR)) {
    if (f.startsWith('serie_a_') && f.endsWith('.webp')) {
      fs.unlinkSync(path.join(SHEET_DIR, f));
    }
  }

  const sheetRows: number[] = [];
  const indexMap: Record<string, number> = {};
  const totalSheets = Math.ceil(matched.length / PER_SHEET);

  for (let s = 0; s < totalSheets; s++) {
    const slice = matched.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
    const rows = Math.ceil(slice.length / COLS);
    sheetRows.push(rows);
    slice.forEach((item, localIdx) => {
      indexMap[item.id] = s * PER_SHEET + localIdx;
    });

    const sheetOut = path.join(SHEET_DIR, `serie_a_${s}.webp`);
    const tilePaths = slice.map((x) => x.tilePath);
    execFileSync(
      'montage',
      [
        ...tilePaths,
        '-tile',
        `${COLS}x${rows}`,
        '-geometry',
        `${TILE_SIZE}x${TILE_SIZE}+0+0`,
        '-background',
        'transparent',
        '-strip',
        '-quality',
        '82',
        sheetOut,
      ],
      { stdio: 'inherit' }
    );
    const sizeKB = (fs.statSync(sheetOut).size / 1024).toFixed(1);
    console.log(`Gerado ${sheetOut} (${slice.length} faces, ${COLS}x${rows}, ${sizeKB} KB)`);
  }

  const atlasLines = [
    '// Auto-generated sprite sheet index for real Serie A Brasil player faces (Wikimedia Commons / Wikipedia CC).',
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

  console.log(`\nDONE! Faces verificadas: ${matched.length}/${targets.length}`);
  const byClub: Record<string, number> = {};
  for (const m of matched) byClub[m.clubId] = (byClub[m.clubId] || 0) + 1;
  console.log('Por clube:', byClub);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
