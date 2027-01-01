import React from 'react';
import { CrestPattern } from '../types/fm';
import {
  CREST_INDEX,
  CREST_PER_SHEET,
  CREST_SHEET_COLS,
  CREST_SHEET_ROWS,
} from '../data/crestAtlas';

interface ClubCrestProps {
  clubId: string;
  size?: number;
  className?: string;
  /** Optional fallback styling if a club crest is not present in the atlas */
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  abbr?: string;
  pattern?: CrestPattern;
}

// Purely monochrome dark crests that benefit from a subtle light halo on dark UI surfaces
const DARK_CREST_HALO_IDS = new Set([
  'juventus',
  'tottenham',
  'maringa',
  'sao_joseense',
]);

/**
 * Renders the authentic raster crest from packed 16x16 WebP sprite sheets
 * (`/crest-sheets/sheet_{0..3}.webp`) covering all 985 clubs.
 */
export const ClubCrest: React.FC<ClubCrestProps> = ({
  clubId,
  size = 40,
  className = '',
  primaryColor = '#1e293b',
  secondaryColor = '#ffffff',
  accentColor = '#10b981',
  abbr,
}) => {
  const label = (abbr || clubId.slice(0, 3)).toUpperCase().slice(0, 4);
  const atlasIdx = CREST_INDEX[clubId];

  if (atlasIdx === undefined) {
    return (
      <span
        role="img"
        aria-label={`Escudo ${label}`}
        className={`inline-flex items-center justify-center shrink-0 select-none rounded-md font-bold tracking-tight border ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: primaryColor,
          color: secondaryColor,
          borderColor: accentColor,
          fontSize: Math.max(8, Math.round(size * 0.28)),
          lineHeight: 1,
        }}
      >
        {label}
      </span>
    );
  }

  const sheet = Math.floor(atlasIdx / CREST_PER_SHEET);
  const localIdx = atlasIdx % CREST_PER_SHEET;
  const col = localIdx % CREST_SHEET_COLS;
  const row = Math.floor(localIdx / CREST_SHEET_COLS);
  const rows = CREST_SHEET_ROWS[sheet];
  const posX = CREST_SHEET_COLS > 1 ? (col / (CREST_SHEET_COLS - 1)) * 100 : 0;
  const posY = rows > 1 ? (row / (rows - 1)) * 100 : 0;

  const haloClass = DARK_CREST_HALO_IDS.has(clubId)
    ? '[filter:drop-shadow(0_0_1.5px_rgba(255,255,255,0.85))_drop-shadow(0_0_3px_rgba(255,255,255,0.45))]'
    : 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]';

  return (
    <span
      role="img"
      aria-label={`Escudo ${label}`}
      className={`inline-block shrink-0 select-none bg-no-repeat ${haloClass} ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/crest-sheets/sheet_${sheet}.webp)`,
        backgroundSize: `${CREST_SHEET_COLS * 100}% ${rows * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
};
