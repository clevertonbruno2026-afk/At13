import React from 'react';
import { getRealFaceSheetInfo } from '../engine/faceRegistry';

interface PlayerFaceProps {
  playerId: string;
  name: string;
  size?: number;
  className?: string;
  primaryColor?: string;
  secondaryColor?: string;
  age?: number;
  nationality?: string;
  square?: boolean;
  showSourceDot?: boolean;
  svgRef?: React.Ref<SVGSVGElement>;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !['de', 'da', 'do', 'dos', 'das', 'jr', 'jr.', 'junior'].includes(p.toLowerCase()));
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renders verified real player photographs from compact packed 16x16 WebP sprite sheets
 * (`/face-sheets/serie_a_{0..N}.webp`, Wikimedia Commons / Wikipedia CC).
 * Players without a verified real photo show a clean FM-style silhouette badge (no vector faces).
 */
export const PlayerFace: React.FC<PlayerFaceProps> = React.memo(({
  playerId,
  name,
  size = 32,
  className = '',
  primaryColor = '#1e293b',
  square = false,
  showSourceDot = false,
}) => {
  const realInfo = getRealFaceSheetInfo(playerId);
  const shapeCls = square ? 'rounded-md' : 'rounded-full';

  if (!realInfo) {
    const initials = getInitials(name);
    return (
      <span
        role="img"
        aria-label={name}
        data-face-source="missing"
        className={`relative inline-flex items-center justify-center shrink-0 select-none ${shapeCls} border border-slate-700/80 font-display font-bold tracking-tight text-slate-300 ${className}`}
        style={{
          width: size,
          height: size,
          background: `radial-gradient(circle at 32% 28%, ${primaryColor}55, #0b1220 78%)`,
          fontSize: Math.max(9, Math.round(size * 0.34)),
          lineHeight: 1,
        }}
      >
        {initials}
        {showSourceDot && (
          <span
            title="Aguardando foto real verificada"
            className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-slate-500 border border-[#080d17]"
          />
        )}
      </span>
    );
  }

  const posX = realInfo.cols > 1 ? (realInfo.col / (realInfo.cols - 1)) * 100 : 0;
  const posY = realInfo.rows > 1 ? (realInfo.row / (realInfo.rows - 1)) * 100 : 0;

  return (
    <span
      role="img"
      aria-label={name}
      data-face-source="real"
      className={`relative inline-block shrink-0 select-none ${shapeCls} bg-no-repeat bg-[#0f172a] border border-slate-700/80 shadow-[0_1px_3px_rgba(0,0,0,0.45)] ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${realInfo.sheetUrl})`,
        backgroundSize: `${realInfo.cols * 100}% ${realInfo.rows * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    >
      {showSourceDot && (
        <span
          title="Foto real verificada"
          className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-400 border border-[#080d17]"
        />
      )}
    </span>
  );
});

PlayerFace.displayName = 'PlayerFace';
