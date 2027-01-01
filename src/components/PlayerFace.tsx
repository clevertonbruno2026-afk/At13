import React from 'react';
import {
  FACE_INDEX,
  FACE_PER_SHEET,
  FACE_SHEET_COLS,
  FACE_SHEET_ROWS,
} from '../data/faceAtlas';

interface PlayerFaceProps {
  playerId: string;
  name: string;
  size?: number;
  className?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !['de', 'da', 'do', 'dos', 'das'].includes(p.toLowerCase()));
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renders the verified real portrait from packed 16x16 WebP sprite sheets
 * (`/face-sheets/serie_a_{0..N}.webp`, Wikimedia Commons / Wikipedia CC)
 * with a clean FM27-style initials silhouette fallback when unavailable.
 */
export const PlayerFace: React.FC<PlayerFaceProps> = ({
  playerId,
  name,
  size = 32,
  className = '',
  primaryColor = '#1e293b',
}) => {
  const atlasIdx = FACE_INDEX[playerId];

  if (atlasIdx === undefined) {
    const initials = getInitials(name);
    return (
      <span
        role="img"
        aria-label={name}
        className={`inline-flex items-center justify-center shrink-0 select-none rounded-full border border-slate-700/80 font-display font-bold tracking-tight text-slate-200 ${className}`}
        style={{
          width: size,
          height: size,
          background: `radial-gradient(circle at 30% 25%, ${primaryColor}55, #0f172a 78%)`,
          fontSize: Math.max(9, Math.round(size * 0.34)),
          lineHeight: 1,
        }}
      >
        {initials}
      </span>
    );
  }

  const sheet = Math.floor(atlasIdx / FACE_PER_SHEET);
  const localIdx = atlasIdx % FACE_PER_SHEET;
  const col = localIdx % FACE_SHEET_COLS;
  const row = Math.floor(localIdx / FACE_SHEET_COLS);
  const rows = FACE_SHEET_ROWS[sheet] || 1;
  const posX = FACE_SHEET_COLS > 1 ? (col / (FACE_SHEET_COLS - 1)) * 100 : 0;
  const posY = rows > 1 ? (row / (rows - 1)) * 100 : 0;

  return (
    <span
      role="img"
      aria-label={name}
      className={`inline-block shrink-0 select-none rounded-full bg-no-repeat bg-[#0f172a] border border-slate-700/80 shadow-[0_1px_3px_rgba(0,0,0,0.45)] ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/face-sheets/serie_a_${sheet}.webp)`,
        backgroundSize: `${FACE_SHEET_COLS * 100}% ${rows * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
};
