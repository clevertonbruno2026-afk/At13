import {
  FACE_INDEX,
  FACE_PER_SHEET,
  FACE_SHEET_COLS,
  FACE_SHEET_ROWS,
} from '../data/faceAtlas';
import { Player, SaveState } from '../types/fm';

export type FaceSource = 'real' | 'missing';

export function getFaceSource(playerId: string): FaceSource {
  return FACE_INDEX[playerId] !== undefined ? 'real' : 'missing';
}

export function hasRealFace(playerId: string): boolean {
  return FACE_INDEX[playerId] !== undefined;
}

export function clearFaceProfileCache(): void {
  // Real portraits are served directly from cached WebP sprite sheets.
}

export function getRealFaceSheetInfo(playerId: string): {
  sheetUrl: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
} | null {
  const atlasIdx = FACE_INDEX[playerId];
  if (atlasIdx === undefined) return null;
  const sheet = Math.floor(atlasIdx / FACE_PER_SHEET);
  const localIdx = atlasIdx % FACE_PER_SHEET;
  const col = localIdx % FACE_SHEET_COLS;
  const row = Math.floor(localIdx / FACE_SHEET_COLS);
  const rows = FACE_SHEET_ROWS[sheet] || 1;
  return {
    sheetUrl: `/face-sheets/serie_a_${sheet}.webp`,
    col,
    row,
    cols: FACE_SHEET_COLS,
    rows,
  };
}

export interface FaceStatsSummary {
  totalPlayers: number;
  proCount: number;
  youthCount: number;
  realCount: number;
  missingCount: number;
  coveragePct: number;
  sheetCount: number;
}

export function getFaceStats(state: SaveState): FaceStatsSummary {
  const proPlayers = Object.values(state.players);
  const youthPlayers = Object.values(state.youthPlayers || {});
  const all = [...proPlayers, ...youthPlayers];
  let realCount = 0;
  for (const p of all) {
    if (FACE_INDEX[p.id] !== undefined) realCount++;
  }
  const missingCount = all.length - realCount;
  return {
    totalPlayers: all.length,
    proCount: proPlayers.length,
    youthCount: youthPlayers.length,
    realCount,
    missingCount,
    coveragePct: all.length > 0 ? Math.round((realCount / all.length) * 1000) / 10 : 0,
    sheetCount: FACE_SHEET_ROWS.length,
  };
}

export interface FaceDuplicateReport {
  checked: number;
  duplicateRealSlots: { slot: number; playerIds: string[] }[];
  staleAtlasIds: string[];
}

export function scanFaceDuplicates(state: SaveState): FaceDuplicateReport {
  const all = [...Object.values(state.players), ...Object.values(state.youthPlayers || {})];
  const existingIds = new Set(all.map((p) => p.id));
  const bySlot = new Map<number, string[]>();

  for (const p of all) {
    const slot = FACE_INDEX[p.id];
    if (slot !== undefined) {
      const list = bySlot.get(slot) || [];
      list.push(p.id);
      bySlot.set(slot, list);
    }
  }

  const duplicateRealSlots: { slot: number; playerIds: string[] }[] = [];
  for (const [slot, playerIds] of bySlot.entries()) {
    if (playerIds.length > 1) duplicateRealSlots.push({ slot, playerIds });
  }

  const staleAtlasIds = Object.keys(FACE_INDEX).filter((id) => !existingIds.has(id));

  return {
    checked: all.length,
    duplicateRealSlots,
    staleAtlasIds,
  };
}

/**
 * Exports a verified real portrait as a standard 250x250 PNG file (`<player_id>.png`).
 */
export async function exportPlayerFacePng(
  player: Pick<Player, 'id' | 'age' | 'nationality'>,
  _primaryColor = '#1e293b',
  _secondaryColor = '#e2e8f0',
  _svgEl?: SVGSVGElement | null
): Promise<boolean> {
  const info = getRealFaceSheetInfo(player.id);
  if (!info) return false;

  const size = 250;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Falha ao carregar sprite de faces'));
    img.src = info.sheetUrl;
  });
  const tileW = img.naturalWidth / info.cols;
  const tileH = img.naturalHeight / info.rows;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, info.col * tileW, info.row * tileH, tileW, tileH, 0, 0, size, size);

  const pngUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `${player.id}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}
