import React, { useEffect, useRef, useState } from 'react';
import {
  DefensiveLine,
  Fixture,
  FreeKickStyle,
  LiveMatchState,
  Mentality,
  PassingStyle,
  PressingIntensity,
  SaveState,
  Tempo,
} from '../types/fm';
import {
  applyLiveSubstitution,
  applyLiveTacticInstruction,
  applyTeamTalk,
  applyTouchlineShout,
  createLiveMatch,
  getMaxSubsAllowed,
  getMaxSubWindowsAllowed,
  initPenaltyShootout,
  removeInjuredPlayerWithoutSub,
  resolveInMatchFreeKick,
  resolveInMatchPenalty,
  simulateRemainingShootout,
  swapShootoutOrder,
  takeNextShootoutKick,
  TeamTalkTone,
  tickLiveMatch,
} from '../engine/matchEngine';
import { sound } from '../engine/audio';
import { getCompetitionName } from '../engine/season';
import { getRatingColorClass } from '../engine/attributes';
import { ClubCrest } from './ClubCrest';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CloudRain,
  FastForward,
  HeartPulse,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Target,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface MatchDayViewProps {
  fixture: Fixture;
  state: SaveState;
  onMatchFinished: (live: LiveMatchState) => void;
}

export const MatchDayView: React.FC<MatchDayViewProps> = ({
  fixture,
  state,
  onMatchFinished,
}) => {
  const [live, setLive] = useState<LiveMatchState>(() => createLiveMatch(fixture, state));
  const [speed, setSpeed] = useState<0 | 1 | 2 | 4>(1);
  const [subOutId, setSubOutId] = useState<string>('');
  const [subInId, setSubInId] = useState<string>('');
  const [showSubs, setShowSubs] = useState(false);
  const [showTactics, setShowTactics] = useState(false);
  const [highlightMode, setHighlightMode] = useState<'completo' | 'chances' | 'gols'>('completo');
  const [preTalkDone, setPreTalkDone] = useState(false);
  const [htTalkDone, setHtTalkDone] = useState(false);
  const [talkFeedback, setTalkFeedback] = useState<{ headline: string; positive: boolean } | null>(null);
  const [penTakerId, setPenTakerId] = useState<string>('');
  const [fkTakerId, setFkTakerId] = useState<string>('');
  const [fkStyle, setFkStyle] = useState<FreeKickStyle>('colocada');
  const [muted, setMuted] = useState<boolean>(sound.muted);
  const [showSimulateConfirm, setShowSimulateConfirm] = useState<boolean>(false);
  const [injurySubInId, setInjurySubInId] = useState<string>('');
  const highlightModeRef = useRef<'completo' | 'chances' | 'gols'>(highlightMode);
  highlightModeRef.current = highlightMode;

  const liveRef = useRef<LiveMatchState>(live);
  liveRef.current = live;

  const speedRef = useRef<0 | 1 | 2 | 4>(speed);
  speedRef.current = speed;

  const trailRef = useRef<{ x: number; y: number; color: string }[]>([]);
  const netImpactRef = useRef<{ side: 'left' | 'right'; y: number; timer: number; power: number } | null>(null);
  const netTriggeredForActionRef = useRef<string | null>(null);
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; life: number; color: string }[]>([]);
  const ringsRef = useRef<{ x: number; y: number; r: number; life: number; color: string }[]>([]);
  const shakeRef = useRef<number>(0);
  const ballSpinRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(performance.now());
  const pulseRef = useRef<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const homeClub = state.clubs[fixture.homeClubId];
  const awayClub = state.clubs[fixture.awayClubId];
  const userIsHome = fixture.homeClubId === state.manager.clubId;
  const userTeam: 'home' | 'away' = userIsHome ? 'home' : 'away';

  // Spacebar toggles pause/play during active match halves
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      const phase = liveRef.current.phase;
      if (
        phase !== 'first_half' &&
        phase !== 'second_half' &&
        phase !== 'extra_first' &&
        phase !== 'extra_second'
      ) return;
      e.preventDefault();
      setSpeed((prev) => (prev === 0 ? 1 : 0));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep penalty & free kick taker selectors synced
  useEffect(() => {
    if (live.pendingPenalty?.status === 'awaiting_kick' && live.pendingPenalty.team === userTeam) {
      setPenTakerId(live.pendingPenalty.takerId);
    }
  }, [live.pendingPenalty?.takerId, live.pendingPenalty?.status, live.pendingPenalty?.team, userTeam]);

  useEffect(() => {
    if (live.pendingFreeKick?.status === 'awaiting_kick' && live.pendingFreeKick.team === userTeam) {
      setFkTakerId(live.pendingFreeKick.takerId);
      setFkStyle('colocada');
    }
  }, [live.pendingFreeKick?.takerId, live.pendingFreeKick?.status, live.pendingFreeKick?.team, userTeam]);

  // Ambient stadium crowd lifecycle + dynamic excitement modulation
  useEffect(() => {
    if (preTalkDone && live.phase !== 'fulltime') {
      sound.startCrowdAmbience();
    }
    return () => {
      sound.stopCrowdAmbience();
    };
  }, [preTalkDone, live.phase === 'fulltime']);

  useEffect(() => {
    const absMom = Math.abs(live.homeMomentum) / 50;
    const dangerBonus =
      live.pendingPenalty || live.pendingFreeKick ? 0.35 : live.goalFlash ? 0.55 : 0;
    sound.setCrowdExcitement(Math.min(1, 0.2 + absMom * 0.5 + dangerBonus));
  }, [live.homeMomentum, live.pendingPenalty, live.pendingFreeKick, live.goalFlash]);

  const handleToggleMute = () => {
    const next = sound.toggleMute();
    setMuted(next);
  };

  // Ensure crisp 60 FPS animation loop on 2D canvas
  useEffect(() => {
    let rafId = 0;

    const drawNet = (
      ctx: CanvasRenderingContext2D,
      gx: number,
      gy: number,
      gw: number,
      gh: number,
      side: 'left' | 'right'
    ) => {
      const impact = netImpactRef.current && netImpactRef.current.side === side ? netImpactRef.current : null;
      const bulgeAt = (normY: number) => {
        if (!impact) return 0;
        const distY = Math.abs(normY - impact.y);
        const falloff = Math.max(0, 1 - distY * 1.45);
        const osc = Math.sin(impact.timer * 18) * 0.3 + 0.7;
        const mag = impact.timer * 12 * impact.power * falloff * osc;
        return side === 'right' ? mag : -mag;
      };

      // Recessed dark depth backing behind the goal mesh
      ctx.save();
      const grad =
        side === 'right'
          ? ctx.createLinearGradient(gx, gy, gx + gw, gy)
          : ctx.createLinearGradient(gx + gw, gy, gx, gy);
      grad.addColorStop(0, 'rgba(15,23,42,0.18)');
      grad.addColorStop(1, impact ? 'rgba(16,185,129,0.28)' : 'rgba(2,6,23,0.48)');
      ctx.fillStyle = grad;

      // Build rippled outer boundary of the net
      ctx.beginPath();
      const steps = 10;
      if (side === 'right') {
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + gw, gy);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const yy = gy + t * gh;
          ctx.lineTo(gx + gw + bulgeAt(t), yy);
        }
        ctx.lineTo(gx, gy + gh);
      } else {
        ctx.moveTo(gx + gw, gy);
        ctx.lineTo(gx, gy);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const yy = gy + t * gh;
          ctx.lineTo(gx + bulgeAt(t), yy);
        }
        ctx.lineTo(gx + gw, gy + gh);
      }
      ctx.closePath();
      ctx.fill();

      // Dynamic net mesh lines (ripple smoothly on goal impact!)
      ctx.strokeStyle = impact ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.42)';
      ctx.lineWidth = impact ? 0.95 : 0.72;
      ctx.beginPath();
      // Horizontal strands
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const yy = gy + t * gh;
        const b = bulgeAt(t);
        if (side === 'right') {
          ctx.moveTo(gx, yy);
          ctx.quadraticCurveTo(gx + gw * 0.65 + b * 0.55, yy, gx + gw + b, yy);
        } else {
          ctx.moveTo(gx + gw, yy);
          ctx.quadraticCurveTo(gx + gw * 0.35 + b * 0.55, yy, gx + b, yy);
        }
      }
      // Vertical strands
      for (let j = 1; j <= 4; j++) {
        const fx = j / 4;
        for (let i = 0; i < 10; i++) {
          const t0 = i / 10;
          const t1 = (i + 1) / 10;
          const b0 = bulgeAt(t0) * fx;
          const b1 = bulgeAt(t1) * fx;
          const xBase = side === 'right' ? gx + gw * fx : gx + gw * (1 - fx);
          ctx.moveTo(xBase + b0, gy + t0 * gh);
          ctx.lineTo(xBase + b1, gy + t1 * gh);
        }
      }
      ctx.stroke();

      // Bright outer goal frame & thicker goal posts
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.1;
      ctx.strokeRect(gx, gy, gw, gh);
      // Posts on the goal line
      const postX = side === 'right' ? gx : gx + gw;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(postX, gy, 3.1, 0, Math.PI * 2);
      ctx.arc(postX, gy + gh, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const draw = (now: number) => {
      const dtMs = Math.min(50, Math.max(8, now - lastFrameRef.current));
      lastFrameRef.current = now;
      const dtScale = dtMs / 16.666;
      pulseRef.current += dtMs * 0.006;

      const canvas = canvasRef.current;
      const m = liveRef.current;
      const sp = speedRef.current;
      const act = m.ballAction;
      const isStaticPhase =
        m.phase === 'halftime' ||
        m.phase === 'pre_extra_time' ||
        m.phase === 'extra_halftime' ||
        m.phase === 'fulltime';
      const isPaused =
        (sp === 0 && !act) ||
        isStaticPhase ||
        (m.phase === 'penalties' && !act);
      const motionMult =
        m.phase === 'penalties' || (m.pendingPenalty && act)
          ? 1.15
          : sp === 1
          ? 0.9
          : sp === 2
          ? 1.35
          : sp === 4
          ? 2.15
          : 0;

      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const pad = 26;
          const pw = w - pad * 2;
          const ph = h - pad * 2;

          // Decay net ripple & screen micro-shake
          if (netImpactRef.current) {
            netImpactRef.current.timer = Math.max(0, netImpactRef.current.timer - dtMs * 0.0012);
            if (netImpactRef.current.timer <= 0) netImpactRef.current = null;
          }
          if (shakeRef.current > 0.05) {
            shakeRef.current *= Math.pow(0.84, dtScale);
          } else {
            shakeRef.current = 0;
          }

          ctx.save();
          if (shakeRef.current > 0.1) {
            const sx = (Math.random() - 0.5) * shakeRef.current * 4;
            const sy = (Math.random() - 0.5) * shakeRef.current * 3;
            ctx.translate(sx, sy);
          }

          // Stadium dark apron surround
          ctx.fillStyle = '#062615';
          ctx.fillRect(-10, -10, w + 20, h + 20);

          // Pitch turf stripes
          const stripes = 12;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#0e5b33' : '#0b4e2b';
            ctx.fillRect(pad + (pw / stripes) * i, pad, pw / stripes + 0.6, ph);
          }

          // Subtle stadium edge vignette
          const vig = ctx.createRadialGradient(w / 2, h / 2, ph * 0.35, w / 2, h / 2, w * 0.62);
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(1, 'rgba(3,15,9,0.42)');
          ctx.fillStyle = vig;
          ctx.fillRect(pad, pad, pw, ph);

          // Pitch markings
          ctx.strokeStyle = 'rgba(255,255,255,0.68)';
          ctx.lineWidth = 2;
          ctx.strokeRect(pad, pad, pw, ph);

          // Halfway line & center circle
          ctx.beginPath();
          ctx.moveTo(w / 2, pad);
          ctx.lineTo(w / 2, h - pad);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w / 2, h / 2, ph * 0.145, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, 3.6, 0, Math.PI * 2);
          ctx.fill();

          // Left & Right penalty areas + 6-yard boxes
          const boxW = pw * 0.155;
          const boxH = ph * 0.52;
          const smW = pw * 0.055;
          const smH = ph * 0.24;
          const penDist = pw * 0.105;
          const penArcR = ph * 0.115;

          ctx.strokeRect(pad, (h - boxH) / 2, boxW, boxH);
          ctx.strokeRect(pad, (h - smH) / 2, smW, smH);
          ctx.strokeRect(w - pad - boxW, (h - boxH) / 2, boxW, boxH);
          ctx.strokeRect(w - pad - smW, (h - smH) / 2, smW, smH);

          // Penalty spots
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.arc(pad + penDist, h / 2, 2.8, 0, Math.PI * 2);
          ctx.arc(w - pad - penDist, h / 2, 2.8, 0, Math.PI * 2);
          ctx.fill();

          // Penalty arcs (meia-lua)
          ctx.beginPath();
          ctx.arc(pad + penDist, h / 2, penArcR, -0.68, 0.68);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(w - pad - penDist, h / 2, penArcR, Math.PI - 0.68, Math.PI + 0.68);
          ctx.stroke();

          // Corner arcs
          const cR = 11;
          ctx.beginPath();
          ctx.arc(pad, pad, cR, 0, Math.PI * 0.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(w - pad, pad, cR, Math.PI * 0.5, Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(pad, h - pad, cR, -Math.PI * 0.5, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(w - pad, h - pad, cR, Math.PI, Math.PI * 1.5);
          ctx.stroke();

          // Deeper, broadcast-style goals with dynamic rippling mesh nets
          const goalH = ph * 0.155;
          const goalDepth = 20;
          drawNet(ctx, pad - goalDepth, (h - goalH) / 2, goalDepth, goalH, 'left');
          drawNet(ctx, w - pad, (h - goalH) / 2, goalDepth, goalH, 'right');

          // VAR Offside Lines Overlay on Pitch (offside/goal checks only)
          if (m.varReview && (m.varReview.reason === 'impedimento' || m.varReview.reason === 'gol_duvidoso')) {
            const defLinePx = pad + (m.varReview.lineX / 100) * pw;
            const attLinePx = pad + (m.varReview.attackerX / 100) * pw;
            const minX = Math.min(defLinePx, attLinePx);
            const bandW = Math.max(2, Math.abs(attLinePx - defLinePx));
            const isCancelled = m.varReview.decision === 'cancelled';
            const isConfirmed = m.varReview.decision === 'confirmed';

            // Shaded slice between lines
            ctx.fillStyle = isCancelled
              ? 'rgba(244,63,94,0.28)'
              : isConfirmed
              ? 'rgba(16,185,129,0.24)'
              : 'rgba(245,158,11,0.22)';
            ctx.fillRect(minX, pad, bandW, ph);

            // Defender Blue Line
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.moveTo(defLinePx, pad);
            ctx.lineTo(defLinePx, h - pad);
            ctx.stroke();

            // Attacker Line (amber checking / emerald legal / red offside)
            const attColor = isCancelled ? '#fb7185' : isConfirmed ? '#34d399' : '#fbbf24';
            ctx.strokeStyle = attColor;
            ctx.lineWidth = 2.5;
            ctx.shadowColor = attColor;
            ctx.shadowBlur = 8;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(attLinePx, pad);
            ctx.lineTo(attLinePx, h - pad);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            // Top line badges
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            ctx.fillStyle = '#0284c7';
            ctx.fillRect(defLinePx - 16, pad + 6, 32, 14);
            ctx.fillStyle = '#ffffff';
            ctx.fillText('DEF', defLinePx, pad + 13.5);

            ctx.fillStyle = isCancelled ? '#e11d48' : isConfirmed ? '#059669' : '#d97706';
            ctx.fillRect(attLinePx - 16, pad + 24, 32, 14);
            ctx.fillStyle = '#ffffff';
            ctx.fillText('ATA', attLinePx, pad + 31.5);
          } else if (m.offsideFlash) {
            const offPx = pad + (m.offsideFlash.lineX / 100) * pw;
            ctx.save();
            ctx.strokeStyle = 'rgba(251,146,60,0.9)';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(offPx, pad);
            ctx.lineTo(offPx, h - pad);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(234,88,12,0.9)';
            ctx.fillRect(offPx - 36, pad + 6, 72, 15);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('IMPEDIMENTO', offPx, pad + 13.5);
            ctx.restore();
          }

          // Highlight active corner arc with pulsing yellow ring & tag
          if (m.cornerFlash && !m.varReview) {
            const cf = m.cornerFlash;
            const cx = pad + (cf.cornerX / 100) * pw;
            const cy = pad + (cf.cornerY / 100) * ph;
            ctx.save();
            ctx.strokeStyle = 'rgba(251,191,36,0.9)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(cx, cy, 10 + Math.sin(pulseRef.current * 3.5) * 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(15,23,42,0.88)';
            const labelX = cf.cornerX > 50 ? cx - 64 : cx + 8;
            const labelY = cf.cornerY < 50 ? cy + 8 : cy - 22;
            ctx.fillRect(labelX, labelY, 58, 14);
            ctx.strokeStyle = 'rgba(251,191,36,0.75)';
            ctx.lineWidth = 1;
            ctx.strokeRect(labelX, labelY, 58, 14);
            ctx.fillStyle = '#fde68a';
            ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('ESCANTEIO', labelX + 29, labelY + 7.5);
            ctx.restore();
          }

          // Highlight active penalty spot with pulsing ring during penalty kicks / shootout
          if (m.pendingPenalty || m.phase === 'penalties') {
            const penTeam = m.phase === 'penalties' ? 'home' : m.pendingPenalty!.team;
            const sx = pad + ((penTeam === 'home' ? 89.5 : 10.5) / 100) * pw;
            const sy = pad + 0.5 * ph;
            ctx.save();
            ctx.strokeStyle = 'rgba(250,204,21,0.85)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(sx, sy, 9 + Math.sin(pulseRef.current * 3) * 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Highlight active free kick spot, distance badge & curved wall-bypass preview
          if (m.pendingFreeKick && m.pendingFreeKick.status === 'awaiting_kick') {
            const fk = m.pendingFreeKick;
            const sx = pad + (fk.spotX / 100) * pw;
            const sy = pad + (fk.spotY / 100) * ph;
            const gx = pad + ((fk.team === 'home' ? 100 : 0) / 100) * pw;
            const gy = pad + 0.5 * ph;
            ctx.save();
            ctx.strokeStyle = 'rgba(251,191,36,0.9)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sx, sy, 8 + Math.sin(pulseRef.current * 3) * 2.5, 0, Math.PI * 2);
            ctx.stroke();

            // Subtle distance dashed arc toward goal
            const curveOff = (fk.spotY < 50 ? -1 : 1) * 34;
            const mx = (sx + gx) / 2;
            const my = (sy + gy) / 2 + curveOff;
            ctx.strokeStyle = 'rgba(56,189,248,0.68)';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(mx, my, gx, gy + (fk.spotY < 50 ? -14 : 14));
            ctx.stroke();
            ctx.setLineDash([]);

            // Distance tag
            ctx.fillStyle = 'rgba(15,23,42,0.88)';
            ctx.fillRect(sx - 18, sy - 23, 36, 14);
            ctx.strokeStyle = 'rgba(251,191,36,0.75)';
            ctx.lineWidth = 1;
            ctx.strokeRect(sx - 18, sy - 23, 36, 14);
            ctx.fillStyle = '#fde68a';
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${fk.distanceMeters}m`, sx, sy - 16);
            ctx.restore();
          }

          // Pass / Long Ball / Free Kick / Throw-in / Shot / Penalty Trajectory Vector Preview
          if (act && act.progress < 0.96 && !m.varReview) {
            const fx = pad + (act.fromX / 100) * pw;
            const fy = pad + (act.fromY / 100) * ph;
            const tx = pad + (act.toX / 100) * pw;
            const ty = pad + (act.toY / 100) * ph;
            const dx = tx - fx;
            const dy = ty - fy;
            const dLen = Math.max(0.1, Math.hypot(dx, dy));
            const nx = -dy / dLen;
            const ny = dx / dLen;
            const curvePx = ((act.curve || 0) / 100) * ph;

            ctx.save();
            const vecColor =
              act.type === 'penalty'
                ? 'rgba(250,204,21,0.82)'
                : act.type === 'goal'
                ? 'rgba(52,211,153,0.78)'
                : act.type === 'free_kick'
                ? 'rgba(251,191,36,0.72)'
                : act.type === 'throw_in'
                ? 'rgba(196,181,253,0.62)'
                : act.type === 'through_ball' || act.type === 'long_ball'
                ? 'rgba(56,189,248,0.58)'
                : act.type === 'corner'
                ? 'rgba(251,191,36,0.68)'
                : act.type === 'goal_kick'
                ? 'rgba(56,189,248,0.62)'
                : act.type === 'clearance'
                ? 'rgba(251,146,60,0.58)'
                : act.type === 'dribble' || act.type === 'carry'
                ? 'rgba(167,139,250,0.48)'
                : 'rgba(255,255,255,0.38)';
            ctx.strokeStyle = vecColor;
            ctx.lineWidth = act.isAir || act.type === 'goal' ? 2 : 1.4;
            ctx.setLineDash(act.type === 'carry' || act.type === 'dribble' ? [3, 4] : [6, 5]);
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            if (act.curve) {
              const mx = (fx + tx) / 2 + nx * curvePx;
              const my = (fy + ty) / 2 + ny * curvePx;
              ctx.quadraticCurveTo(mx, my, tx, ty);
            } else if (act.isAir) {
              const mx = (fx + tx) / 2;
              const my = (fy + ty) / 2 - 20;
              ctx.quadraticCurveTo(mx, my, tx, ty);
            } else {
              ctx.lineTo(tx, ty);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            // Subtle target ring at destination (skip outside net center)
            if (act.type !== 'goal') {
              ctx.strokeStyle = vecColor;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(tx, ty, 6 + Math.sin(pulseRef.current * 2) * 1.5, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Compute exact current ball action position BEFORE drawing players so dribble carrier runs WITH the ball!
          let ballLiftZ = 0;
          let trailColor = 'rgba(255,255,255,0.55)';
          let dribbleCarrierX: number | null = null;
          let dribbleCarrierY: number | null = null;
          let activeDribbleId: string | null = null;

          if (act && act.progress < 1) {
            if (!isPaused) {
              act.progress = Math.min(1, act.progress + act.speed * dtScale * Math.max(0.75, motionMult));
            }
            const t = act.progress;
            const eased =
              act.type === 'dribble' || act.type === 'carry'
                ? t
                : act.isAir
                ? t * t * (3 - 2 * t)
                : 1 - Math.pow(1 - t, 2.05);

            const dx = act.toX - act.fromX;
            const dy = act.toY - act.fromY;
            const dLen = Math.max(0.1, Math.hypot(dx, dy));
            const ux = dx / dLen;
            const uy = dy / dLen;
            const nx = -uy;
            const ny = ux;

            let curX = act.fromX + dx * eased;
            let curY = act.fromY + dy * eased;

            // Curved bezier trajectory for free kicks, curled shots & long passes
            if (act.curve) {
              const bend = 2 * (1 - eased) * eased * act.curve;
              curX += nx * bend;
              curY += ny * bend;
            }

            // Lateral S-curve weave for authentic dribbling feints!
            if (act.type === 'dribble' || act.type === 'carry') {
              const swayAmp = act.sway || 0;
              const freq = act.type === 'dribble' ? Math.PI * 2.5 : Math.PI;
              const lateral = Math.sin(t * freq) * swayAmp * Math.sin(t * Math.PI);
              curX += nx * lateral;
              curY += ny * lateral;

              // Carrier stays tethered right behind the ball at their feet!
              const footGap = act.type === 'dribble' ? 1.15 + Math.abs(Math.sin(t * Math.PI * 6)) * 0.55 : 1.0;
              dribbleCarrierX = curX - ux * footGap;
              dribbleCarrierY = curY - uy * footGap;
              activeDribbleId = act.carrierId || m.ballCarrierId || null;

              // Tiny foot-tap ring when dribbling fast
              if (act.type === 'dribble' && !isPaused && Math.random() < 0.08) {
                ringsRef.current.push({
                  x: pad + (curX / 100) * pw,
                  y: pad + (curY / 100) * ph,
                  r: 3,
                  life: 0.75,
                  color: 'rgba(196,181,253,0.65)',
                });
              }
            }

            m.ballX = curX;
            m.ballY = curY;

            // Vertical loft arc
            if (act.isAir) {
              const amp =
                act.arcHeight ??
                (act.type === 'through_ball' || act.type === 'long_ball' || act.type === 'corner'
                  ? 22
                  : 12);
              ballLiftZ = Math.sin(t * Math.PI) * amp;
              if (act.isGoalNet && t > 0.78) {
                // Ball dips slightly down as it settles inside the goal net
                ballLiftZ = Math.max(2, ballLiftZ * 0.55);
              }
            }

            // Trigger spectacular goal-net ripple, net swish audio, confetti sparks & camera micro-shake!
            const netKey = `${act.team}|${act.fromX.toFixed(1)}|${act.toX.toFixed(1)}|${act.toY.toFixed(1)}`;
            if (
              act.isGoalNet &&
              (curX >= 99.2 || curX <= 0.8) &&
              netTriggeredForActionRef.current !== netKey
            ) {
              netTriggeredForActionRef.current = netKey;
              const side: 'left' | 'right' = curX >= 99.2 ? 'right' : 'left';
              const goalTopY = 50 - 7.75;
              const normY = Math.max(0.08, Math.min(0.92, (curY - goalTopY) / 15.5));
              netImpactRef.current = { side, y: normY, timer: 1.0, power: 1.25 };
              shakeRef.current = 1.8;
              sound.playNetSwish();
              const hitPx = side === 'right' ? w - pad + 10 : pad - 10;
              const hitPy = pad + (curY / 100) * ph;
              const sparkCol = act.team === 'home' ? '#34d399' : '#38bdf8';
              for (let k = 0; k < 22; k++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.1 + Math.random() * 3.2;
                particlesRef.current.push({
                  x: hitPx,
                  y: hitPy,
                  vx: Math.cos(ang) * spd * (side === 'right' ? 0.8 : -0.8),
                  vy: Math.sin(ang) * spd,
                  life: 0.7 + Math.random() * 0.5,
                  color: k % 3 === 0 ? '#fef08a' : k % 2 === 0 ? '#ffffff' : sparkCol,
                });
              }
              ringsRef.current.push({
                x: hitPx,
                y: hitPy,
                r: 6,
                life: 1,
                color: sparkCol,
              });
            }

            // Woodwork post/crossbar hit sparks & metallic clang!
            if (
              act.type === 'woodwork' &&
              t >= 0.92 &&
              netTriggeredForActionRef.current !== netKey
            ) {
              netTriggeredForActionRef.current = netKey;
              shakeRef.current = 1.6;
              sound.playPostClang();
              const hitPx = pad + (curX / 100) * pw;
              const hitPy = pad + (curY / 100) * ph;
              for (let k = 0; k < 16; k++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.0 + Math.random() * 2.8;
                particlesRef.current.push({
                  x: hitPx,
                  y: hitPy,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  life: 0.55 + Math.random() * 0.35,
                  color: k % 2 === 0 ? '#fef08a' : '#ffffff',
                });
              }
              ringsRef.current.push({
                x: hitPx,
                y: hitPy,
                r: 5,
                life: 1,
                color: '#fbbf24',
              });
            }

            if (act.type === 'goal') trailColor = 'rgba(52,211,153,0.85)';
            else if (act.type === 'woodwork') trailColor = 'rgba(251,191,36,0.9)';
            else if (act.type === 'free_kick') trailColor = 'rgba(251,191,36,0.78)';
            else if (act.type === 'cross' || act.type === 'header') trailColor = 'rgba(34,211,238,0.72)';
            else if (act.type === 'one_two') trailColor = 'rgba(244,114,182,0.72)';
            else if (act.type === 'tackle') trailColor = 'rgba(251,146,60,0.68)';
            else if (act.type === 'throw_in') trailColor = 'rgba(196,181,253,0.72)';
            else if (act.type === 'through_ball' || act.type === 'long_ball' || act.type === 'goal_kick') trailColor = 'rgba(56,189,248,0.68)';
            else if (act.type === 'corner') trailColor = 'rgba(251,191,36,0.75)';
            else if (act.type === 'clearance') trailColor = 'rgba(251,146,60,0.68)';
            else if (act.type === 'dribble') trailColor = 'rgba(167,139,250,0.68)';
            else if (act.type === 'penalty') trailColor = 'rgba(250,204,21,0.78)';

            // Seamlessly advance to the next step in chained multi-touch plays (dribble -> shot, cross -> header, corner -> duel, shot -> goal kick!)
            if (!isPaused && act.progress >= 1 && m.queuedActions && m.queuedActions.length > 0) {
              const nextStep = m.queuedActions.shift()!;
              m.ballAction = { ...nextStep, progress: 0 };
              m.ballActionLabel = nextStep.label || m.ballActionLabel;
              if (
                nextStep.type === 'goal' ||
                nextStep.type === 'shot' ||
                nextStep.type === 'save' ||
                nextStep.type === 'woodwork' ||
                nextStep.type === 'header' ||
                nextStep.type === 'goal_kick' ||
                nextStep.type === 'clearance'
              ) {
                sound.playKick('hard');
              } else {
                sound.playKick('soft');
              }
            }
          } else if (!isPaused) {
            m.ballX += (m.ballTargetX - m.ballX) * Math.min(0.45, 0.14 * dtScale);
            m.ballY += (m.ballTargetY - m.ballY) * Math.min(0.45, 0.14 * dtScale);
          }

          // Advance & Draw Players smoothly
          m.dots.forEach((d) => {
            if (d.red) return;
            const isCarrier = d.playerId === (activeDribbleId || m.ballCarrierId);
            if (!isPaused) {
              if (d.playerId === activeDribbleId && dribbleCarrierX !== null && dribbleCarrierY !== null) {
                // Smoothly lock dribbler right behind the ball!
                const prevX = d.x;
                const prevY = d.y;
                d.x += (dribbleCarrierX - d.x) * Math.min(0.65, 0.36 * dtScale);
                d.y += (dribbleCarrierY - d.y) * Math.min(0.65, 0.36 * dtScale);
                d.vx = d.x - prevX;
                d.vy = d.y - prevY;
              } else {
                const lerp = (isCarrier ? 0.11 : 0.082) * Math.min(1.8, dtScale * Math.max(0.75, motionMult * 0.72));
                const prevX = d.x;
                const prevY = d.y;
                d.x += (d.targetX - d.x) * Math.min(0.45, lerp);
                d.y += (d.targetY - d.y) * Math.min(0.45, lerp);
                d.vx = d.x - prevX;
                d.vy = d.y - prevY;
              }
            }

            const px = pad + (d.x / 100) * pw;
            const py = pad + (d.y / 100) * ph;

            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.36)';
            ctx.beginPath();
            ctx.ellipse(px, py + 4, 10.5, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Sprint / movement direction wedge under fast-moving players
            const spd = Math.hypot(d.vx || 0, d.vy || 0);
            if (spd > 0.06 && !isPaused) {
              const ang = Math.atan2(d.vy || 0, d.vx || 0);
              const tipX = px + Math.cos(ang) * 15;
              const tipY = py + Math.sin(ang) * 15;
              ctx.strokeStyle = 'rgba(255,255,255,0.42)';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(px + Math.cos(ang) * 10, py + Math.sin(ang) * 10);
              ctx.lineTo(tipX, tipY);
              ctx.stroke();
            }

            // Injured player pulsing red cross halo until substituted
            if (d.injured) {
              const pulseR = 14 + Math.sin(pulseRef.current * 4) * 2.5;
              ctx.save();
              ctx.strokeStyle = '#fb7185';
              ctx.lineWidth = 2.4;
              ctx.shadowColor = '#f43f5e';
              ctx.shadowBlur = 12;
              ctx.beginPath();
              ctx.arc(px, py, pulseR, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = '#e11d48';
              ctx.fillRect(px + 6, py - 14, 10, 10);
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(px + 10, py - 12.5, 2, 7);
              ctx.fillRect(px + 7.5, py - 10, 7, 2);
              ctx.restore();
            } else if (isCarrier) {
              const pulseR = 14 + Math.sin(pulseRef.current * 2.4) * 2;
              ctx.save();
              ctx.strokeStyle = d.team === 'home' ? '#34d399' : '#38bdf8';
              ctx.lineWidth = 2.2;
              ctx.shadowColor = d.team === 'home' ? '#34d399' : '#38bdf8';
              ctx.shadowBlur = 10;
              ctx.beginPath();
              ctx.arc(px, py, pulseR, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Jersey circle
            const fill = d.isGK
              ? d.team === 'home'
                ? '#f59e0b'
                : '#10b981'
              : d.team === 'home'
              ? homeClub.primaryColor
              : awayClub.primaryColor === homeClub.primaryColor
              ? '#e2e8f0'
              : awayClub.primaryColor;

            const textCol =
              fill.toLowerCase() === '#ffffff' || fill.toLowerCase() === '#e2e8f0'
                ? '#0f172a'
                : '#ffffff';

            ctx.fillStyle = fill;
            ctx.strokeStyle = d.yellow ? '#facc15' : isCarrier ? '#fef08a' : '#ffffff';
            ctx.lineWidth = d.yellow || isCarrier ? 2.6 : 1.7;
            ctx.beginPath();
            ctx.arc(px, py, 10.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = textCol;
            ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(d.number), px, py + 0.5);

            // Surname tag pill
            const lastName = d.name.split(' ').slice(-1)[0].slice(0, 9);
            ctx.fillStyle = isCarrier ? 'rgba(15,23,42,0.92)' : 'rgba(8,13,23,0.74)';
            ctx.fillRect(px - 23, py + 12.5, 46, 11);
            if (isCarrier) {
              ctx.strokeStyle = 'rgba(250,204,21,0.75)';
              ctx.lineWidth = 0.8;
              ctx.strokeRect(px - 23, py + 12.5, 46, 11);
            }
            ctx.fillStyle = isCarrier ? '#fef08a' : 'rgba(241,245,249,0.92)';
            ctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(lastName, px, py + 18);
          });

          // Render expanding turf ripple rings (foot taps / goal burst)
          if (ringsRef.current.length > 0) {
            ringsRef.current = ringsRef.current.filter((rg) => rg.life > 0.04);
            for (const rg of ringsRef.current) {
              rg.r += 0.9 * dtScale;
              rg.life -= 0.032 * dtScale;
              ctx.save();
              ctx.globalAlpha = Math.max(0, rg.life);
              ctx.strokeStyle = rg.color;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Render goal-net celebration spark / confetti particles
          if (particlesRef.current.length > 0) {
            particlesRef.current = particlesRef.current.filter((pt) => pt.life > 0.03);
            for (const pt of particlesRef.current) {
              pt.x += pt.vx * dtScale;
              pt.y += pt.vy * dtScale;
              pt.vx *= Math.pow(0.95, dtScale);
              pt.vy *= Math.pow(0.95, dtScale);
              pt.life -= 0.022 * dtScale;
              ctx.save();
              ctx.globalAlpha = Math.max(0, pt.life);
              ctx.fillStyle = pt.color;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          const bx = pad + (m.ballX / 100) * pw;
          const by = pad + (m.ballY / 100) * ph;
          const visualBy = by - ballLiftZ * 0.78;
          const ballRadius = 6.2 + ballLiftZ * 0.2;

          // Update ball spin dynamically from speed & curve
          if (!isPaused) {
            const spinRate = act
              ? (act.type === 'free_kick' ? 0.36 : act.type === 'goal' ? 0.42 : 0.24) *
                (act.curve ? Math.sign(act.curve) : 1)
              : 0.06;
            ballSpinRef.current = (ballSpinRef.current + spinRate * dtScale) % (Math.PI * 2);
          }

          // Update fading ball trail
          if (!isPaused) {
            const last = trailRef.current[trailRef.current.length - 1];
            if (!last || Math.hypot(bx - last.x, visualBy - last.y) > 1.8) {
              trailRef.current.push({ x: bx, y: visualBy, color: trailColor });
              if (trailRef.current.length > 13) trailRef.current.shift();
            }
          }

          // Render smooth tapered velocity ribbon trail
          if (trailRef.current.length > 1) {
            for (let i = 1; i < trailRef.current.length; i++) {
              const pt = trailRef.current[i];
              const prev = trailRef.current[i - 1];
              const ratio = i / trailRef.current.length;
              ctx.save();
              ctx.globalAlpha = ratio * 0.72;
              ctx.strokeStyle = pt.color;
              ctx.lineWidth = 1.4 + ratio * 4.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(pt.x, pt.y);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Dynamic soft ground shadow (shifts away & softens as ball climbs in the air)
          ctx.fillStyle = ballLiftZ > 2 ? 'rgba(0,0,0,0.24)' : 'rgba(0,0,0,0.48)';
          const shadowR = Math.max(3.6, 6.4 - ballLiftZ * 0.09);
          ctx.beginPath();
          ctx.ellipse(
            bx + 1.5 + ballLiftZ * 0.38,
            by + 2.8 + ballLiftZ * 0.56,
            shadowR,
            shadowR * 0.62,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();

          // Subtle broadcast locator halo around ball during high-speed action / goal net
          if (act?.isGoalNet || ballLiftZ > 8) {
            ctx.save();
            ctx.strokeStyle = act?.isGoalNet ? 'rgba(52,211,153,0.75)' : 'rgba(255,255,255,0.42)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(bx, visualBy, ballRadius + 3.2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Upgraded 3D-feel Soccer Ball with Radial Shading + Clipped Multi-Pentagon Panels!
          ctx.save();
          ctx.beginPath();
          ctx.arc(bx, visualBy, ballRadius, 0, Math.PI * 2);
          const ballGrad = ctx.createRadialGradient(
            bx - ballRadius * 0.34,
            visualBy - ballRadius * 0.36,
            ballRadius * 0.1,
            bx,
            visualBy,
            ballRadius
          );
          ballGrad.addColorStop(0, '#ffffff');
          ballGrad.addColorStop(0.68, '#f1f5f9');
          ballGrad.addColorStop(1, '#94a3b8');
          ctx.fillStyle = ballGrad;
          ctx.fill();

          // Clip panels strictly inside sphere
          ctx.clip();
          const spin = ballSpinRef.current;
          ctx.fillStyle = '#0f172a';
          // Central spinning pentagon patch
          ctx.beginPath();
          const cx = bx + Math.cos(spin) * ballRadius * 0.22;
          const cy = visualBy + Math.sin(spin) * ballRadius * 0.22;
          for (let p = 0; p < 5; p++) {
            const ang = spin + (p * Math.PI * 2) / 5;
            const px = cx + Math.cos(ang) * ballRadius * 0.34;
            const py = cy + Math.sin(ang) * ballRadius * 0.34;
            if (p === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();

          // Orbiting outer panels for unmistakable soccer ball rotation
          for (let p = 0; p < 5; p++) {
            const ang = spin + (p * Math.PI * 2) / 5 + 0.3;
            const ox = bx + Math.cos(ang) * ballRadius * 0.86;
            const oy = visualBy + Math.sin(ang) * ballRadius * 0.86;
            ctx.beginPath();
            ctx.arc(ox, oy, ballRadius * 0.28, 0, Math.PI * 2);
            ctx.fill();
          }

          // Subtle glossy specular dot
          ctx.fillStyle = 'rgba(255,255,255,0.62)';
          ctx.beginPath();
          ctx.ellipse(
            bx - ballRadius * 0.3,
            visualBy - ballRadius * 0.34,
            ballRadius * 0.28,
            ballRadius * 0.16,
            -0.5,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();

          // Crisp outer ball edge
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(bx, visualBy, ballRadius, 0, Math.PI * 2);
          ctx.stroke();

          // Subtle broadcast rain streaks when match weather is rainy
          if (m.weather === 'Chuva Leve' || m.weather === 'Chuva Forte') {
            const count = m.weather === 'Chuva Forte' ? 48 : 22;
            const drift = (now * 0.42) % 1000;
            ctx.save();
            ctx.strokeStyle = m.weather === 'Chuva Forte' ? 'rgba(186,230,253,0.22)' : 'rgba(186,230,253,0.14)';
            ctx.lineWidth = m.weather === 'Chuva Forte' ? 1.2 : 0.9;
            ctx.beginPath();
            for (let i = 0; i < count; i++) {
              const rx = ((i * 97 + drift * 0.65) % (w + 80)) - 40;
              const ry = ((i * 61 + drift * 1.35) % (h + 60)) - 30;
              ctx.moveTo(rx, ry);
              ctx.lineTo(rx - 6, ry + 14);
            }
            ctx.stroke();
            ctx.restore();
          }

          ctx.restore(); // End camera shake transform
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [homeClub.primaryColor, awayClub.primaryColor]);

  const cloneLiveState = (prev: LiveMatchState): LiveMatchState => ({
    ...prev,
    dots: prev.dots.map((d) => ({ ...d })),
    subLog: prev.subLog ? prev.subLog.map((s) => ({ ...s, outDot: { ...s.outDot } })) : [],
    events: [...prev.events],
    stats: { ...prev.stats },
    homeLineup: [...prev.homeLineup],
    homeBench: [...prev.homeBench],
    awayLineup: [...prev.awayLineup],
    awayBench: [...prev.awayBench],
    ballTrail: prev.ballTrail ? [...prev.ballTrail] : [],
    ballAction: prev.ballAction ? { ...prev.ballAction } : null,
    queuedActions: prev.queuedActions ? prev.queuedActions.map((q) => ({ ...q })) : [],
    momentumTimeline: prev.momentumTimeline ? prev.momentumTimeline.map((pt) => ({ ...pt })) : [],
    assistantTip: prev.assistantTip ? { ...prev.assistantTip } : null,
    goalFlash: prev.goalFlash ? { ...prev.goalFlash } : null,
    offsideFlash: prev.offsideFlash ? { ...prev.offsideFlash } : null,
    cornerFlash: prev.cornerFlash ? { ...prev.cornerFlash } : null,
    varReview: prev.varReview ? { ...prev.varReview } : null,
    pendingVarGoal: prev.pendingVarGoal ? { ...prev.pendingVarGoal } : null,
    pendingPenalty: prev.pendingPenalty ? { ...prev.pendingPenalty } : null,
    pendingFreeKick: prev.pendingFreeKick ? { ...prev.pendingFreeKick } : null,
    pendingInjury: prev.pendingInjury ? { ...prev.pendingInjury } : null,
    injuriesLog: prev.injuriesLog ? prev.injuriesLog.map((x) => ({ ...x })) : [],
    penaltyShootout: prev.penaltyShootout
      ? {
          ...prev.penaltyShootout,
          homeOrder: [...prev.penaltyShootout.homeOrder],
          awayOrder: [...prev.penaltyShootout.awayOrder],
          kicks: prev.penaltyShootout.kicks.map((k) => ({ ...k })),
          lastKick: prev.penaltyShootout.lastKick ? { ...prev.penaltyShootout.lastKick } : null,
          animatingKick: prev.penaltyShootout.animatingKick
            ? { ...prev.penaltyShootout.animatingKick }
            : null,
        }
      : null,
  });

  // Simulation minute tick timer
  const awaitingUserPenalty =
    live.pendingPenalty?.status === 'awaiting_kick' && live.pendingPenalty.team === userTeam;
  const awaitingUserFreeKick =
    live.pendingFreeKick?.status === 'awaiting_kick' && live.pendingFreeKick.team === userTeam;
  const awaitingUserInjury = Boolean(live.pendingInjury);

  // Auto-select best matching bench replacement when an injury modal opens
  useEffect(() => {
    if (!live.pendingInjury) {
      setInjurySubInId('');
      return;
    }
    const injPos = live.pendingInjury.position;
    const benchPlayers = (userIsHome ? live.homeBench : live.awayBench)
      .map((id) => state.players[id])
      .filter(Boolean);
    const samePos = benchPlayers.find((p) => p.position === injPos);
    const outfield = benchPlayers.find((p) => p.position !== 'GOL');
    const pick = samePos || outfield || benchPlayers[0];
    setInjurySubInId(pick?.id || '');
  }, [live.pendingInjury?.playerId, live.homeBench, live.awayBench, userIsHome, state.players]);

  // Escape key closes the simulate confirmation modal
  useEffect(() => {
    if (!showSimulateConfirm) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSimulateConfirm(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [showSimulateConfirm]);

  useEffect(() => {
    if (
      speed === 0 ||
      showSimulateConfirm ||
      awaitingUserPenalty ||
      awaitingUserFreeKick ||
      awaitingUserInjury ||
      live.phase === 'halftime' ||
      live.phase === 'pre_extra_time' ||
      live.phase === 'extra_halftime' ||
      live.phase === 'penalties' ||
      live.phase === 'fulltime'
    ) {
      return;
    }
    if (live.phase === 'pre' && !preTalkDone) return;
    if (live.phase === 'pre') {
      sound.playWhistle(false);
      sound.playCrowdChant('normal');
    }
    const intervalMs =
      highlightMode === 'gols'
        ? 95
        : highlightMode === 'chances'
        ? 165
        : speed === 1
        ? 750
        : speed === 2
        ? 380
        : 180;
    const id = window.setInterval(() => {
      setLive((prev) => {
        const clone = cloneLiveState(prev);
        const res = tickLiveMatch(clone, state);
        if (
          (highlightModeRef.current === 'chances' && res.isHighlightMoment) ||
          (highlightModeRef.current === 'gols' && (res.scored || res.varEvent === 'checking' || res.penaltyEvent === 'awarded'))
        ) {
          setSpeed((s) => (s > 1 ? 1 : s));
        }
        if (
          res.varEvent === 'checking' ||
          res.penaltyEvent === 'awarded' ||
          res.freeKickEvent === 'awarded' ||
          res.offsideEvent ||
          res.foulWhistleEvent ||
          res.injuryEvent ||
          res.extraTimeStart ||
          res.extraHalfTime ||
          res.shootoutStart
        ) {
          sound.playWhistle(false);
        }
        if (res.injuryEvent) {
          sound.playCrowdOoh();
        }
        if (res.varEvent === 'cancelled' || res.foulBooEvent) {
          sound.playCrowdBoo();
        }
        if (res.freeKickEvent === 'awarded' || res.cornerEvent) {
          sound.playCrowdChant('normal');
        }
        if (
          res.shotMissEvent ||
          res.saveEvent ||
          res.freeKickEvent === 'missed' ||
          res.freeKickEvent === 'saved' ||
          res.freeKickEvent === 'wall' ||
          res.penaltyEvent === 'missed' ||
          res.penaltyEvent === 'saved'
        ) {
          sound.playCrowdOoh();
        }
        if (res.woodworkEvent) {
          sound.playCrowdOoh();
        }
        if (res.tackleEvent) {
          sound.playTackle();
        }
        if (res.kickEvent && !res.scored) {
          sound.playKick(res.kickEvent);
        }
        if (res.extraTimeStart || res.extraHalfTime || res.shootoutStart) {
          trailRef.current = [];
        }
        if (res.scored || res.penaltyEvent === 'scored' || res.freeKickEvent === 'scored') {
          sound.playGoalCheer();
        }
        if (res.halfTime) {
          setHtTalkDone(false);
          setTalkFeedback(null);
          sound.playWhistle(false);
        }
        if (res.finished) sound.playWhistle(true);
        return clone;
      });
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [
    speed,
    highlightMode,
    showSimulateConfirm,
    live.phase,
    state,
    preTalkDone,
    awaitingUserPenalty,
    awaitingUserFreeKick,
    awaitingUserInjury,
  ]);

  const handleTeamTalk = (tone: TeamTalkTone, phase: 'pre' | 'halftime') => {
    sound.playClick();
    setLive((prev) => {
      const clone = cloneLiveState(prev);
      const res = applyTeamTalk(clone, tone, userIsHome, phase);
      setTalkFeedback({ headline: res.headline, positive: res.delta >= 0 });
      if (phase === 'pre') {
        setPreTalkDone(true);
        sound.playWhistle(false);
      } else {
        setHtTalkDone(true);
      }
      return clone;
    });
  };

  const handleResumeSecondHalf = () => {
    sound.playWhistle(false);
    trailRef.current = [];
    setLive((prev) => ({
      ...prev,
      phase: 'second_half',
      minute: 45,
      ballAction: null,
      queuedActions: [],
      ballActionLabel: null,
      offsideFlash: null,
      cornerFlash: null,
      varReview: null,
      events: [
        { minute: 46, type: 'kickoff', text: 'Rola a bola para o segundo tempo!' },
        ...prev.events,
      ],
    }));
  };

  const handleStartExtraTime = () => {
    sound.playWhistle(false);
    trailRef.current = [];
    setSpeed((prev) => (prev === 0 ? 1 : prev));
    setLive((prev) => ({
      ...prev,
      phase: 'extra_first',
      wentToExtraTime: true,
      minute: 90,
      addedTime: 0,
      ballAction: null,
      queuedActions: [],
      ballActionLabel: null,
      cornerFlash: null,
      events: [
        { minute: 91, type: 'extra_time', text: 'Rola a bola para o 1º tempo da prorrogação!', isHighlight: true },
        ...prev.events,
      ],
    }));
  };

  const handleResumeExtraSecond = () => {
    sound.playWhistle(false);
    trailRef.current = [];
    setSpeed((prev) => (prev === 0 ? 1 : prev));
    setLive((prev) => ({
      ...prev,
      phase: 'extra_second',
      minute: 105,
      addedTime: 0,
      ballAction: null,
      queuedActions: [],
      ballActionLabel: null,
      cornerFlash: null,
      events: [
        { minute: 106, type: 'extra_time', text: 'Começa o 2º tempo da prorrogação! Últimos 15 minutos antes dos pênaltis!', isHighlight: true },
        ...prev.events,
      ],
    }));
  };

  const handleTakeInMatchPenalty = () => {
    setLive((prev) => {
      if (!prev.pendingPenalty || prev.pendingPenalty.status !== 'awaiting_kick') return prev;
      const clone = cloneLiveState(prev);
      const override = clone.pendingPenalty!.team === userTeam ? penTakerId : undefined;
      sound.playKick('hard');
      const outcome = resolveInMatchPenalty(clone, state, override);
      if (outcome === 'scored') sound.playGoalCheer();
      else sound.playCrowdOoh();
      return clone;
    });
  };

  const handleTakeInMatchFreeKick = () => {
    setLive((prev) => {
      if (!prev.pendingFreeKick || prev.pendingFreeKick.status !== 'awaiting_kick') return prev;
      const clone = cloneLiveState(prev);
      const override = clone.pendingFreeKick!.team === userTeam ? fkTakerId : undefined;
      const chosen = clone.pendingFreeKick!.team === userTeam ? fkStyle : undefined;
      sound.playKick('hard');
      const outcome = resolveInMatchFreeKick(clone, state, override, chosen);
      if (outcome === 'scored') sound.playGoalCheer();
      else sound.playCrowdOoh();
      return clone;
    });
  };

  const handleNextShootoutKick = () => {
    trailRef.current = [];
    netTriggeredForActionRef.current = null;
    sound.playKick('hard');
    setLive((prev) => {
      const clone = cloneLiveState(prev);
      if (!clone.penaltyShootout) initPenaltyShootout(clone, state);
      const res = takeNextShootoutKick(clone, state);
      if (res?.record.outcome === 'scored') sound.playGoalCheer();
      else sound.playCrowdOoh();
      if (res?.finished) sound.playWhistle(true);
      return clone;
    });
  };

  const handleFinishShootout = () => {
    trailRef.current = [];
    setLive((prev) => {
      const clone = cloneLiveState(prev);
      simulateRemainingShootout(clone, state);
      sound.playWhistle(true);
      return clone;
    });
  };

  const handleSwapShootoutOrder = (idxA: number, idxB: number) => {
    sound.playClick();
    setLive((prev) => {
      const clone = cloneLiveState(prev);
      swapShootoutOrder(clone, userTeam, idxA, idxB);
      return clone;
    });
  };

  const handleConfirmInjurySub = () => {
    if (!live.pendingInjury) return;
    sound.playClick();
    setLive((prev) => {
      if (!prev.pendingInjury) return prev;
      const clone = cloneLiveState(prev);
      const inj = clone.pendingInjury!;
      if (injurySubInId) {
        applyLiveSubstitution(clone, state, inj.team, inj.playerId, injurySubInId);
      } else {
        removeInjuredPlayerWithoutSub(clone, state);
      }
      return clone;
    });
    setInjurySubInId('');
  };

  const handleContinueWithoutInjurySub = () => {
    sound.playClick();
    setLive((prev) => {
      if (!prev.pendingInjury) return prev;
      const clone = cloneLiveState(prev);
      removeInjuredPlayerWithoutSub(clone, state);
      return clone;
    });
    setInjurySubInId('');
  };

  const handleSimulateRest = () => {
    setShowSimulateConfirm(false);
    setSpeed(0);
    setLive((prev) => {
      const clone = cloneLiveState(prev);
      clone.goalFlash = null;
      clone.offsideFlash = null;
      clone.cornerFlash = null;
      const resolvePendingInjuryAuto = () => {
        if (!clone.pendingInjury) return;
        const inj = clone.pendingInjury;
        const bench = inj.team === 'home' ? clone.homeBench : clone.awayBench;
        const subsUsed = inj.team === 'home' ? clone.homeSubsUsed : clone.awaySubsUsed;
        const subId =
          bench.find((id) => state.players[id]?.position === inj.position) ||
          bench.find((id) => state.players[id] && state.players[id].position !== 'GOL') ||
          bench[0];
        if (subsUsed < getMaxSubsAllowed(clone) && subId) {
          applyLiveSubstitution(clone, state, inj.team, inj.playerId, subId);
        } else {
          removeInjuredPlayerWithoutSub(clone, state);
        }
      };

      resolvePendingInjuryAuto();
      if (clone.pendingPenalty?.status === 'awaiting_kick') {
        resolveInMatchPenalty(clone, state);
      }
      if (clone.pendingFreeKick?.status === 'awaiting_kick') {
        resolveInMatchFreeKick(clone, state);
      }
      if (clone.phase === 'halftime') clone.phase = 'second_half';
      let guard = 0;
      while (clone.phase !== 'fulltime' && clone.phase !== 'penalties' && guard < 360) {
        guard++;
        if (clone.phase === 'pre_extra_time') {
          clone.wentToExtraTime = true;
          clone.phase = 'extra_first';
          continue;
        }
        if (clone.phase === 'extra_halftime') {
          clone.phase = 'extra_second';
          continue;
        }
        const res = tickLiveMatch(clone, state);
        if (res.halfTime) clone.phase = 'second_half';
        if (res.injuryEvent) resolvePendingInjuryAuto();
        if (res.penaltyEvent === 'awarded') {
          resolveInMatchPenalty(clone, state);
        }
        if (res.freeKickEvent === 'awarded') {
          resolveInMatchFreeKick(clone, state);
        }
      }
      if (clone.phase === 'penalties') {
        simulateRemainingShootout(clone, state);
      }
      sound.playWhistle(true);
      return clone;
    });
  };

  const handleShout = (shout: 'encorajar' | 'cobrar' | 'focar' | 'tranquilizar') => {
    sound.playClick();
    sound.playCrowdChant(shout === 'cobrar' || shout === 'encorajar' ? 'loud' : 'normal');
    setLive((prev) => {
      const clone: LiveMatchState = { ...prev, events: [...prev.events] };
      applyTouchlineShout(clone, shout, userIsHome);
      return clone;
    });
  };

  const handleMentality = (m: Mentality) => {
    setLive((prev) => {
      const clone: LiveMatchState = {
        ...prev,
        homeMentality: userIsHome ? m : prev.homeMentality,
        awayMentality: userIsHome ? prev.awayMentality : m,
        events: [
          {
            minute: prev.minute,
            type: 'tactic',
            text: `Ajuste tático: mentalidade alterada para ${m.replace('_', ' ')}.`,
          },
          ...prev.events,
        ],
      };
      return clone;
    });
  };

  const handleDoSub = () => {
    if (!subOutId || !subInId) return;
    setLive((prev) => {
      const clone: LiveMatchState = {
        ...prev,
        dots: prev.dots.map((d) => ({ ...d })),
        subLog: prev.subLog ? prev.subLog.map((s) => ({ ...s, outDot: { ...s.outDot } })) : [],
        events: [...prev.events],
        homeLineup: [...prev.homeLineup],
        homeBench: [...prev.homeBench],
        awayLineup: [...prev.awayLineup],
        awayBench: [...prev.awayBench],
      };
      applyLiveSubstitution(clone, state, userTeam, subOutId, subInId);
      return clone;
    });
    setSubOutId('');
    setSubInId('');
    setShowSubs(false);
  };

  const userDots = live.dots.filter((d) => d.team === userTeam && !d.red);
  const userBench = (userIsHome ? live.homeBench : live.awayBench)
    .map((id) => state.players[id])
    .filter(Boolean);
  const subsUsed = userIsHome ? live.homeSubsUsed : live.awaySubsUsed;
  const maxSubs = getMaxSubsAllowed(live);
  const currentMentality = userIsHome ? live.homeMentality : live.awayMentality;

  const statBar = (label: string, left: number, right: number, fmt?: (v: number) => string) => {
    const total = Math.max(0.01, left + right);
    const lPct = Math.round((left / total) * 100);
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono-num text-white font-semibold">{fmt ? fmt(left) : left}</span>
          <span className="text-slate-400">{label}</span>
          <span className="font-mono-num text-white font-semibold">{fmt ? fmt(right) : right}</span>
        </div>
        <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-slate-800 gap-0.5">
          <div className="bg-emerald-500 h-full" style={{ width: `${lPct}%` }} />
          <div className="bg-sky-500 h-full" style={{ width: `${100 - lPct}%` }} />
        </div>
      </div>
    );
  };

  const so = live.penaltyShootout || null;
  const clockLabel =
    live.phase === 'fulltime'
      ? so?.winner
        ? 'FIM (PÊN)'
        : live.wentToExtraTime
        ? 'FIM (PRO)'
        : 'FIM'
      : live.phase === 'penalties'
      ? 'PÊNALTIS'
      : live.phase === 'pre_extra_time'
      ? 'PRORR.'
      : live.phase === 'extra_halftime'
      ? 'INT PR'
      : live.phase === 'halftime'
      ? 'INT'
      : `${live.minute}'${
          live.addedTime > 0 &&
          ((live.minute >= 45 && live.phase === 'first_half') ||
            (live.minute >= 90 && live.phase === 'second_half') ||
            (live.minute >= 105 && live.phase === 'extra_first') ||
            (live.minute >= 120 && live.phase === 'extra_second'))
            ? `+${live.addedTime}`
            : ''
        }`;

  const motm = [...live.dots].sort((a, b) => b.rating - a.rating)[0];
  const isBreakPhase =
    live.phase === 'halftime' ||
    live.phase === 'pre_extra_time' ||
    live.phase === 'extra_halftime' ||
    live.phase === 'penalties' ||
    live.phase === 'fulltime';

  return (
    <div className="fixed inset-0 z-40 bg-[#070b14] text-slate-100 flex flex-col overflow-hidden">
      {/* Broadcast Scoreboard Header */}
      <header className="bg-[#0b1220] border-b border-slate-800 px-6 py-3 flex items-center justify-between gap-4 shrink-0">
        <div className="hidden lg:flex flex-col gap-0.5 min-w-0 max-w-[260px]">
          <div className="text-xs text-slate-300 truncate flex items-center gap-1.5">
            {live.isDerby && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] font-bold text-amber-300 uppercase shrink-0">
                Clássico
              </span>
            )}
            <span className="truncate">{getCompetitionName(fixture.competition)} · {fixture.roundLabel}</span>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-2 truncate">
            <span className="truncate">{homeClub.stadium}</span>
            {live.attendance && (
              <span className="inline-flex items-center gap-0.5 font-mono-num shrink-0">
                <Users className="w-2.5 h-2.5" />
                {live.attendance.toLocaleString('pt-BR')}
              </span>
            )}
            {live.weather && (
              <span className="inline-flex items-center gap-0.5 shrink-0">
                {(live.weather === 'Chuva Leve' || live.weather === 'Chuva Forte') && (
                  <CloudRain className="w-2.5 h-2.5 text-sky-400" />
                )}
                {live.weather}
              </span>
            )}
            {live.referee && (
              <span className="hidden lg:inline-flex items-center gap-1 shrink-0 text-slate-400">
                · Árb. {live.referee.name} ({live.referee.label})
              </span>
            )}
          </div>
        </div>

        {/* Score center */}
        <div className="flex items-center gap-4 mx-auto">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl font-bold text-white hidden sm:inline">
              {homeClub.shortName}
            </span>
            <ClubCrest
              clubId={homeClub.id}
              size={34}
              primaryColor={homeClub.primaryColor}
              secondaryColor={homeClub.secondaryColor}
              accentColor={homeClub.accentColor}
              abbr={homeClub.abbr}
              pattern={homeClub.crestPattern}
            />
          </div>

          <div className="px-4 py-1.5 rounded-md bg-[#080d17] border border-slate-700/80 flex items-center gap-3">
            <span className="font-mono-num text-2xl font-bold text-white">{live.homeGoals}</span>
            <div className="flex flex-col items-center">
              <span className="font-mono-num text-xs font-semibold text-emerald-400 min-w-[54px] text-center leading-tight">
                {clockLabel}
              </span>
              {so && (
                <span className="font-mono-num text-[10px] font-bold text-amber-300 leading-tight">
                  PÊN {so.homeScore}–{so.awayScore}
                </span>
              )}
            </div>
            <span className="font-mono-num text-2xl font-bold text-white">{live.awayGoals}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <ClubCrest
              clubId={awayClub.id}
              size={34}
              primaryColor={awayClub.primaryColor}
              secondaryColor={awayClub.secondaryColor}
              accentColor={awayClub.accentColor}
              abbr={awayClub.abbr}
              pattern={awayClub.crestPattern}
            />
            <span className="font-display text-xl font-bold text-white hidden sm:inline">
              {awayClub.shortName}
            </span>
          </div>
        </div>

        {/* Speed & Audio controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleToggleMute}
            className={`p-2 rounded cursor-pointer transition-colors ${
              muted
                ? 'bg-rose-900/50 text-rose-300 hover:bg-rose-800/60'
                : 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
            }`}
            title={muted ? 'Ativar som e torcida' : 'Silenciar estádio'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {!isBreakPhase && (
            <>
              <div className="hidden md:flex items-center rounded overflow-hidden border border-slate-700 mr-1">
                {([
                  ['completo', 'Completo'],
                  ['chances', 'Chances'],
                  ['gols', 'Só Gols'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setHighlightMode(mode);
                      if (speed === 0) setSpeed(1);
                    }}
                    className={`px-2 py-1.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                      highlightMode === mode
                        ? 'bg-sky-500 text-[#080d17]'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setSpeed(speed === 0 ? 1 : 0)}
                className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title={speed === 0 ? 'Continuar' : 'Pausar'}
              >
                {speed === 0 ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              {([1, 2, 4] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => {
                    setHighlightMode('completo');
                    setSpeed(sp);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-mono-num rounded cursor-pointer ${
                    highlightMode === 'completo' && speed === sp
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {sp}x
                </button>
              ))}
              <button
                onClick={() => setShowSimulateConfirm(true)}
                className="ml-1 flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 rounded cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                Simular
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Match Area */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-4 overflow-y-auto">
        {/* Left: Live 2D Pitch Canvas + Touchline controls */}
        <div className="xl:col-span-8 flex flex-col gap-3">
          <div className="relative bg-[#093e23] rounded-lg overflow-hidden border border-emerald-900/60 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={920}
              height={540}
              className="w-full h-auto block max-h-[58vh] object-contain"
            />

            {/* Live Action Badge (Top-Left) */}
            {live.ballActionLabel && !isBreakPhase && !live.varReview && (
              <div className="absolute top-3 left-3 pointer-events-none">
                <div
                  className={`px-2.5 py-1 rounded text-[10px] font-mono-num font-bold tracking-wider uppercase shadow-md border ${
                    live.ballActionLabel === 'LESÃO!' || live.ballActionLabel === 'GOL CONTRA!'
                      ? 'bg-rose-600/95 border-rose-300/80 text-white'
                      : live.ballActionLabel === 'NA TRAVE!' || live.ballActionLabel === 'NO TRAVESSÃO!'
                      ? 'bg-amber-500/95 border-yellow-200 text-[#080d17]'
                      : live.ballActionLabel === 'PÊNALTI!' ||
                        live.ballActionLabel === 'GOL DE PÊNALTI!' ||
                        live.ballActionLabel === 'ESCANTEIO' ||
                        live.ballActionLabel === 'GOL OLÍMPICO!' ||
                        live.ballActionLabel === 'GOL DE CABEÇA!'
                      ? 'bg-amber-600/95 border-amber-300/80 text-white'
                      : live.ballActionLabel.startsWith('FALTA') || live.ballActionLabel === 'COBRANÇA RÁPIDA'
                      ? 'bg-amber-600/90 border-amber-300/70 text-white'
                      : live.ballActionLabel === 'DESARME!' || live.ballActionLabel === 'AFASTA A ZAGA!'
                      ? 'bg-orange-600/90 border-orange-300/70 text-white'
                      : live.ballActionLabel === 'CRUZAMENTO' || live.ballActionLabel === 'CABEÇADA!' || live.ballActionLabel === 'CABEÇADA'
                      ? 'bg-cyan-600/90 border-cyan-300/70 text-white'
                      : live.ballActionLabel === 'TABELA!' || live.ballActionLabel === 'UM-DOIS!'
                      ? 'bg-pink-600/90 border-pink-300/70 text-white'
                      : live.ballActionLabel === 'LATERAL'
                      ? 'bg-purple-600/85 border-purple-300/60 text-white'
                      : live.ballActionLabel === 'IMPEDIMENTO'
                      ? 'bg-orange-600/90 border-orange-300/60 text-white'
                      : live.ballActionLabel === 'LANÇAMENTO' || live.ballActionLabel === 'TIRO DE META'
                      ? 'bg-sky-600/90 border-sky-300/60 text-white'
                      : live.ballActionLabel === 'VANTAGEM!'
                      ? 'bg-teal-600/90 border-teal-300/60 text-white'
                      : live.ballActionLabel === 'PEDALADA!' ||
                        live.ballActionLabel === 'ELÁSTICO!' ||
                        live.ballActionLabel === 'CANETA!' ||
                        live.ballActionLabel === 'CHAPÉU!' ||
                        live.ballActionLabel === 'GIRO 360°!' ||
                        live.ballActionLabel === 'DRIBLE DA VACA!' ||
                        live.ballActionLabel === 'CORTE!' ||
                        live.ballActionLabel === 'ARRANCADA!' ||
                        live.ballActionLabel === 'DRIBLE!' ||
                        live.ballActionLabel === 'DRIBLE'
                      ? 'bg-indigo-600/90 border-indigo-300/60 text-white'
                      : live.ballActionLabel.includes('GOLAÇO') || live.ballActionLabel === 'FINALIZAÇÃO'
                      ? 'bg-emerald-600/90 border-emerald-300/60 text-white'
                      : 'bg-[#080d17]/85 border-slate-600/70 text-slate-100'
                  }`}
                >
                  {live.ballActionLabel}
                </div>
              </div>
            )}

            {/* VAR Review Broadcast Banner */}
            {live.varReview && (
              <div className="absolute inset-x-0 top-5 flex justify-center pointer-events-none px-4">
                <div
                  className={`px-6 py-2.5 rounded-md border-2 shadow-2xl flex flex-col items-center text-center ${
                    live.varReview.decision === 'checking'
                      ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                      : live.varReview.decision === 'confirmed'
                      ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                      : 'bg-rose-950/95 border-rose-400 text-rose-100'
                  }`}
                >
                  <div className="font-display text-lg font-bold tracking-wider flex items-center gap-2">
                    <span
                      className={`inline-block w-2.5 h-2.5 rounded-full ${
                        live.varReview.decision === 'checking'
                          ? 'bg-amber-400 animate-pulse'
                          : live.varReview.decision === 'confirmed'
                          ? 'bg-emerald-400'
                          : 'bg-rose-400'
                      }`}
                    />
                    {live.varReview.reason === 'penalti'
                      ? live.varReview.decision === 'checking'
                        ? 'VAR · REVISANDO PÊNALTI'
                        : live.varReview.decision === 'confirmed'
                        ? 'PÊNALTI CONFIRMADO PELO VAR'
                        : 'PÊNALTI ANULADO PELO VAR'
                      : live.varReview.reason === 'vermelho'
                      ? live.varReview.decision === 'checking'
                        ? 'VAR · REVISANDO EXPULSÃO'
                        : live.varReview.decision === 'confirmed'
                        ? 'VERMELHO MANTIDO PELO VAR'
                        : 'VERMELHO RETIRADO · AMARELO'
                      : live.varReview.decision === 'checking'
                      ? 'VAR · REVISANDO IMPEDIMENTO'
                      : live.varReview.decision === 'confirmed'
                      ? 'GOL CONFIRMADO PELO VAR'
                      : 'GOL ANULADO · IMPEDIMENTO'}
                  </div>
                  <div className="text-[11px] font-medium opacity-90 mt-0.5">
                    {live.varReview.playerName}
                    {live.varReview.reason === 'penalti'
                      ? live.varReview.decision === 'checking'
                        ? ' · Árbitro analisa lance na área no monitor...'
                        : live.varReview.decision === 'confirmed'
                        ? ' · Marcação confirmada!'
                        : ' · Sem falta para pênalti'
                      : live.varReview.reason === 'vermelho'
                      ? live.varReview.decision === 'checking'
                        ? ' · Checando intensidade do lance...'
                        : live.varReview.decision === 'confirmed'
                        ? ' · Jogador permanece expulso'
                        : ' · Punido apenas com amarelo'
                      : live.varReview.decision === 'checking'
                      ? ' · Traçando linhas de impedimento...'
                      : live.varReview.decision === 'confirmed'
                      ? ' · Posição legal confirmada!'
                      : ' · Posição irregular na origem da jogada'}
                  </div>
                </div>
              </div>
            )}

            {/* Offside Flash Overlay */}
            {live.offsideFlash && !live.varReview && (
              <div className="absolute inset-x-0 top-6 flex justify-center pointer-events-none">
                <div className="px-5 py-2 rounded-md bg-orange-600/95 border border-orange-300/70 text-white font-display text-lg font-bold tracking-wide shadow-xl">
                  IMPEDIMENTO · {live.offsideFlash.playerName.split(' ').slice(-1)[0].toUpperCase()}
                </div>
              </div>
            )}

            {/* Goal Flash Overlay */}
            {live.goalFlash && !live.varReview && (
              <div className="absolute inset-x-0 top-6 flex justify-center pointer-events-none">
                <div className="px-6 py-2.5 rounded-md bg-emerald-600 border border-emerald-300/70 text-white font-display text-2xl font-bold tracking-wide shadow-xl">
                  GOL · {live.goalFlash.scorer.toUpperCase()}
                </div>
              </div>
            )}

            {/* In-Match Penalty Kick Banner (Bottom-Center so pitch & spot stay visible!) */}
            {live.pendingPenalty && live.pendingPenalty.status === 'awaiting_kick' && !isBreakPhase && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                <div className="bg-[#080d17]/95 border-2 border-amber-400/80 rounded-lg px-4 py-3 shadow-2xl max-w-xl w-full flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Target className="w-3.5 h-3.5" />
                      Pênalti · {(live.pendingPenalty.team === 'home' ? homeClub : awayClub).shortName}
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5 truncate">
                      {live.pendingPenalty.takerName} contra {live.pendingPenalty.gkName}
                    </div>
                  </div>
                  {live.pendingPenalty.team === userTeam ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={penTakerId || live.pendingPenalty.takerId}
                        onChange={(e) => setPenTakerId(e.target.value)}
                        className="px-2.5 py-1.5 bg-[#0e1625] border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-amber-400"
                      >
                        {userDots.map((d) => {
                          const pl = state.players[d.playerId];
                          return (
                            <option key={d.playerId} value={d.playerId}>
                              #{d.number} {d.name} (BP {pl?.attributes.setPieces ?? 10} · Fin {pl?.attributes.finishing ?? 10})
                            </option>
                          );
                        })}
                      </select>
                      <button
                        onClick={handleTakeInMatchPenalty}
                        className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#080d17] text-xs font-bold rounded transition-colors cursor-pointer"
                      >
                        Cobrar Pênalti
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleTakeInMatchPenalty}
                      className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold rounded cursor-pointer"
                    >
                      Acompanhar Cobrança
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* In-Match Direct Free Kick Banner */}
            {live.pendingFreeKick && live.pendingFreeKick.status === 'awaiting_kick' && !live.pendingPenalty && !isBreakPhase && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                <div className="bg-[#080d17]/95 border-2 border-sky-400/80 rounded-lg px-4 py-3 shadow-2xl max-w-2xl w-full flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      <Target className="w-3.5 h-3.5" />
                      Falta Direta · {live.pendingFreeKick.distanceMeters}m ·{' '}
                      {(live.pendingFreeKick.team === 'home' ? homeClub : awayClub).shortName}
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5 truncate">
                      {live.pendingFreeKick.takerName} contra barreira e {live.pendingFreeKick.gkName}
                    </div>
                  </div>
                  {live.pendingFreeKick.team === userTeam ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={fkTakerId || live.pendingFreeKick.takerId}
                        onChange={(e) => setFkTakerId(e.target.value)}
                        className="px-2 py-1.5 bg-[#0e1625] border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-sky-400"
                      >
                        {userDots
                          .filter((d) => !d.isGK)
                          .map((d) => {
                            const pl = state.players[d.playerId];
                            return (
                              <option key={d.playerId} value={d.playerId}>
                                #{d.number} {d.name} (BP {pl?.attributes.setPieces ?? 10})
                              </option>
                            );
                          })}
                      </select>
                      <div className="flex items-center rounded overflow-hidden border border-slate-700">
                        {([
                          ['colocada', 'Colocada'],
                          ['forte', 'Forte'],
                          ['baixa', 'Por Baixo'],
                        ] as [FreeKickStyle, string][]).map(([st, label]) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setFkStyle(st)}
                            className={`px-2 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                              fkStyle === st
                                ? 'bg-sky-500 text-[#080d17] font-bold'
                                : 'bg-[#0e1625] text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={handleTakeInMatchFreeKick}
                        className="px-4 py-1.5 bg-sky-400 hover:bg-sky-300 text-[#080d17] text-xs font-bold rounded transition-colors cursor-pointer"
                      >
                        Cobrar Falta
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleTakeInMatchFreeKick}
                      className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold rounded cursor-pointer"
                    >
                      Acompanhar Falta
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Pre-Match Team Talk Overlay */}
            {live.phase === 'pre' && !preTalkDone && (
              <div className="absolute inset-0 bg-[#080d17]/82 backdrop-blur-xs flex flex-col items-center justify-center gap-4 p-6">
                <div className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider">
                  Palestra Pré-Jogo · Vestiário
                </div>
                <div className="font-display text-3xl font-bold text-white text-center">
                  {homeClub.shortName} × {awayClub.shortName}
                </div>
                <p className="text-xs text-slate-300 text-center max-w-md">
                  Defina o tom da sua conversa antes da bola rolar para motivar o elenco e influenciar o ímpeto inicial.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
                  {([
                    ['inspirar', 'Inspirar o Grupo'],
                    ['exigir', 'Exigir Vitória'],
                    ['elogiar', 'Mostrar Confiança'],
                    ['tranquilizar', 'Tirar Pressão'],
                    ['foco_defensivo', 'Foco Defensivo'],
                  ] as [TeamTalkTone, string][]).map(([tone, label]) => (
                    <button
                      key={tone}
                      onClick={() => handleTeamTalk(tone, 'pre')}
                      className="px-3.5 py-2 bg-[#121e33] hover:bg-emerald-600/30 border border-slate-700 hover:border-emerald-500/50 text-xs font-medium text-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    sound.playWhistle(false);
                    setPreTalkDone(true);
                  }}
                  className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Ir direto para o apito inicial
                </button>
              </div>
            )}

            {/* Halftime Overlay with Team Talk */}
            {live.phase === 'halftime' && (
              <div className="absolute inset-0 bg-[#080d17]/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3.5 p-6">
                <div className="text-xs text-emerald-400 font-semibold uppercase tracking-wider">Intervalo · Vestiário</div>
                <div className="font-display text-4xl font-bold text-white">
                  {homeClub.shortName} {live.homeGoals} × {live.awayGoals} {awayClub.shortName}
                </div>

                {!htTalkDone ? (
                  <>
                    <p className="text-xs text-slate-300 text-center max-w-md">
                      Fale com os jogadores no vestiário antes do segundo tempo:
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
                      {([
                        ['inspirar', 'Inspirar Virada'],
                        ['exigir', 'Cobrar Mais'],
                        ['elogiar', 'Elogiar 1º Tempo'],
                        ['tranquilizar', 'Pedir Calma'],
                        ['foco_defensivo', 'Segurar o Resultado'],
                      ] as [TeamTalkTone, string][]).map(([tone, label]) => (
                        <button
                          key={tone}
                          onClick={() => handleTeamTalk(tone, 'halftime')}
                          className="px-3 py-1.5 bg-[#121e33] hover:bg-emerald-600/30 border border-slate-700 hover:border-emerald-500/50 text-xs font-medium text-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : talkFeedback ? (
                  <div
                    className={`text-xs px-4 py-2 rounded-md border max-w-md text-center ${
                      talkFeedback.positive
                        ? 'bg-emerald-600/18 border-emerald-500/40 text-emerald-200'
                        : 'bg-amber-600/18 border-amber-500/40 text-amber-200'
                    }`}
                  >
                    {talkFeedback.headline}
                  </div>
                ) : null}

                <div className="flex items-center gap-3 mt-1">
                  <button
                    onClick={handleResumeSecondHalf}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    Iniciar 2º Tempo
                  </button>
                  <button
                    onClick={() => setShowSubs(true)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-md cursor-pointer"
                  >
                    Substituições ({subsUsed}/{maxSubs})
                  </button>
                </div>
              </div>
            )}

            {/* Pre Extra Time Overlay (90' ended tied in knockout) */}
            {live.phase === 'pre_extra_time' && (
              <div className="absolute inset-0 bg-[#080d17]/84 backdrop-blur-xs flex flex-col items-center justify-center gap-4 p-6">
                <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
                  Prorrogação · 2×15 minutos
                </div>
                <div className="font-display text-4xl font-bold text-white">
                  {homeClub.shortName} {live.homeGoals} × {live.awayGoals} {awayClub.shortName}
                </div>
                <p className="text-xs text-slate-300 text-center max-w-md">
                  Empate persistiu nos 90 minutos. Mais uma substituição foi liberada ({subsUsed}/6). Se seguir empatado aos 120', teremos disputa de pênaltis.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleStartExtraTime}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    Iniciar Prorrogação
                  </button>
                  <button
                    onClick={() => setShowSubs(true)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-md cursor-pointer"
                  >
                    Substituições ({subsUsed}/{maxSubs})
                  </button>
                </div>
              </div>
            )}

            {/* Extra Time Halftime Overlay (105') */}
            {live.phase === 'extra_halftime' && (
              <div className="absolute inset-0 bg-[#080d17]/82 backdrop-blur-xs flex flex-col items-center justify-center gap-3.5 p-6">
                <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
                  Intervalo da Prorrogação · 105'
                </div>
                <div className="font-display text-4xl font-bold text-white">
                  {homeClub.shortName} {live.homeGoals} × {live.awayGoals} {awayClub.shortName}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleResumeExtraSecond}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    Iniciar 2º Tempo da Prorrogação
                  </button>
                  <button
                    onClick={() => setShowSubs(true)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-md cursor-pointer"
                  >
                    Substituições ({subsUsed}/{maxSubs})
                  </button>
                </div>
              </div>
            )}

            {/* Live Penalty Shootout Bottom Bar (keeps pitch animation clear!) */}
            {live.phase === 'penalties' && so && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                <div className="bg-[#080d17]/95 border-2 border-amber-400/75 rounded-lg px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3 max-w-xl w-full">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {so.isSuddenDeath ? 'Pênaltis · Morte Súbita' : 'Disputa de Pênaltis'}
                    </div>
                    <div className="text-xs text-slate-100 font-medium truncate">
                      {so.lastKick
                        ? `Último: ${so.lastKick.takerName} (${
                            so.lastKick.outcome === 'scored'
                              ? 'Gol'
                              : so.lastKick.outcome === 'saved'
                              ? 'Defesa'
                              : 'Fora'
                          })`
                        : `Próximo: ${(so.nextTeam === 'home' ? homeClub : awayClub).shortName}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleNextShootoutKick}
                      className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#080d17] text-xs font-bold rounded cursor-pointer"
                    >
                      Cobrar Próximo
                    </button>
                    <button
                      onClick={handleFinishShootout}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded cursor-pointer"
                    >
                      Simular Tudo
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Fulltime Summary Overlay */}
            {live.phase === 'fulltime' && (
              <div className="absolute inset-0 bg-[#080d17]/88 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6">
                <div className="text-xs text-emerald-400 font-semibold">
                  {so?.winner
                    ? 'Fim de Jogo · Decisão nos Pênaltis'
                    : live.wentToExtraTime
                    ? 'Fim de Jogo · Após Prorrogação'
                    : 'Fim de Jogo'}
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex flex-col items-center">
                    <ClubCrest
                      clubId={homeClub.id}
                      size={52}
                      primaryColor={homeClub.primaryColor}
                      secondaryColor={homeClub.secondaryColor}
                      accentColor={homeClub.accentColor}
                      abbr={homeClub.abbr}
                      pattern={homeClub.crestPattern}
                    />
                    <span className="font-display text-xl font-bold text-white mt-1">{homeClub.shortName}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="font-mono-num text-5xl font-bold text-white">
                      {live.homeGoals} – {live.awayGoals}
                    </div>
                    {so?.winner && (
                      <div className="font-mono-num text-sm font-bold text-amber-300 mt-1">
                        Pênaltis: {so.homeScore} × {so.awayScore} ({(so.winner === 'home' ? homeClub : awayClub).shortName})
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-center">
                    <ClubCrest
                      clubId={awayClub.id}
                      size={52}
                      primaryColor={awayClub.primaryColor}
                      secondaryColor={awayClub.secondaryColor}
                      accentColor={awayClub.accentColor}
                      abbr={awayClub.abbr}
                      pattern={awayClub.crestPattern}
                    />
                    <span className="font-display text-xl font-bold text-white mt-1">{awayClub.shortName}</span>
                  </div>
                </div>
                <div className="text-xs text-slate-300">
                  Craque da Partida: <span className="text-amber-300 font-semibold">{motm?.name}</span>{' '}
                  (nota <span className="font-mono-num">{motm?.rating.toFixed(1)}</span>)
                </div>
                <div className="text-xs text-slate-400 font-mono-num">
                  xG {live.stats.homeXg.toFixed(2)} – {live.stats.awayXg.toFixed(2)} · Posse {live.stats.homePossession}% – {100 - live.stats.homePossession}% · Chutes {live.stats.homeShots} – {live.stats.awayShots}
                </div>
                <button
                  onClick={() => onMatchFinished(live)}
                  className="mt-2 px-7 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Confirmar Resultado e Voltar
                </button>
              </div>
            )}
          </div>

          {/* FM Momentum Graph + Assistant Manager Advice */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-7 bg-[#0e1625] border border-slate-800 rounded-lg px-3.5 py-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold text-emerald-400">{homeClub.abbr}</span>
                <span className="uppercase tracking-wider text-slate-400 font-semibold">Momento da Partida</span>
                <span className="font-semibold text-sky-400">{awayClub.abbr}</span>
              </div>
              <div className="h-9 w-full flex items-center gap-[2px] bg-[#080d17] rounded px-1.5 relative overflow-hidden">
                <div className="absolute inset-x-0 top-1/2 h-px bg-slate-700/70" />
                {(live.momentumTimeline || []).length === 0 ? (
                  <span className="text-[10px] text-slate-500 mx-auto">Aguardando bola rolar...</span>
                ) : (
                  (live.momentumTimeline || []).slice(-65).map((pt, i) => {
                    const pct = Math.min(100, Math.max(12, Math.abs(pt.value) * 2.1));
                    const isHome = pt.value >= 0;
                    return (
                      <div
                        key={`${pt.minute}-${i}`}
                        title={`${pt.minute}' · Momento ${isHome ? homeClub.abbr : awayClub.abbr}`}
                        className="flex-1 h-full flex flex-col justify-center relative"
                      >
                        <div
                          className={`w-full rounded-[1px] ${
                            pt.event === 'goal_home' || pt.event === 'goal_away'
                              ? 'bg-amber-400'
                              : pt.event === 'red'
                              ? 'bg-rose-500'
                              : isHome
                              ? 'bg-emerald-500/85'
                              : 'bg-sky-500/85'
                          }`}
                          style={{
                            height: `${pct / 2}%`,
                            transform: isHome ? 'translateY(-50%)' : 'translateY(50%)',
                          }}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="md:col-span-5 bg-[#0e1625] border border-slate-800 rounded-lg px-3.5 py-2 flex items-center gap-2.5">
              <div
                className={`p-1.5 rounded-md shrink-0 ${
                  live.assistantTip?.severity === 'warn'
                    ? 'bg-amber-500/15 text-amber-300'
                    : live.assistantTip?.severity === 'good'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-sky-500/15 text-sky-300'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Auxiliar Técnico
                </div>
                <div className="text-[11px] text-slate-200 leading-snug line-clamp-2">
                  {live.assistantTip?.text || 'Equipe organizada dentro do plano de jogo. Siga acompanhando o cansaço.'}
                </div>
              </div>
              {live.assistantTip?.actionLabel === 'Substituir' && subsUsed < maxSubs && (
                <button
                  type="button"
                  onClick={() => {
                    setShowTactics(false);
                    setShowSubs(true);
                  }}
                  className="px-2 py-1 text-[10px] font-bold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 rounded shrink-0 cursor-pointer"
                >
                  Trocar
                </button>
              )}
            </div>
          </div>

          {/* Touchline controls bar */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-400 mr-1">Beira de campo:</span>
              {([
                ['encorajar', 'Encorajar'],
                ['cobrar', 'Cobrar Mais'],
                ['focar', 'Focar'],
                ['tranquilizar', 'Calma'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  disabled={live.shoutCooldown > 0 || live.phase === 'fulltime'}
                  onClick={() => handleShout(key)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-emerald-600/30 disabled:opacity-40 text-slate-200 text-xs font-medium rounded transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {label}
                </button>
              ))}
              {live.shoutCooldown > 0 && (
                <span className="font-mono-num text-[11px] text-slate-500">({live.shoutCooldown}m)</span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={currentMentality}
                onChange={(e) => handleMentality(e.target.value as Mentality)}
                className="px-3 py-1.5 bg-[#080d17] border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="muito_defensiva">Muito Defensiva</option>
                <option value="defensiva">Defensiva</option>
                <option value="equilibrada">Equilibrada</option>
                <option value="ofensiva">Ofensiva</option>
                <option value="muito_ofensiva">Muito Ofensiva</option>
              </select>

              <button
                onClick={() => {
                  setShowSubs(false);
                  setShowTactics(!showTactics);
                }}
                disabled={live.phase === 'fulltime' || live.phase === 'penalties'}
                className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium rounded cursor-pointer transition-colors disabled:opacity-40 ${
                  showTactics
                    ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Tática
              </button>

              <button
                onClick={() => {
                  setShowTactics(false);
                  setShowSubs(!showSubs);
                }}
                disabled={subsUsed >= maxSubs || live.phase === 'fulltime' || live.phase === 'penalties'}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 disabled:opacity-40 text-emerald-300 text-xs font-medium rounded cursor-pointer"
                title={`Paradas de substituição: ${userIsHome ? (live.homeSubWindowsUsed || 0) : (live.awaySubWindowsUsed || 0)}/${getMaxSubWindowsAllowed(live)}`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Subs ({subsUsed}/{maxSubs} · {userIsHome ? (live.homeSubWindowsUsed || 0) : (live.awaySubWindowsUsed || 0)}/{getMaxSubWindowsAllowed(live)}p)
              </button>
            </div>
          </div>

          {/* Live FM Tactical Instructions Drawer */}
          {showTactics && (
            <div className="bg-[#0e1625] border border-sky-500/40 rounded-lg p-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
              {([
                {
                  key: 'passing' as const,
                  label: 'Estilo de Passe',
                  value: userIsHome ? (live.homePassing || 'misto') : (live.awayPassing || 'misto'),
                  options: [
                    ['curto', 'Curto (Posse)'],
                    ['misto', 'Misto'],
                    ['direto', 'Direto (Rápido)'],
                  ],
                },
                {
                  key: 'pressing' as const,
                  label: 'Pressão',
                  value: userIsHome ? (live.homePressing || 'media') : (live.awayPressing || 'media'),
                  options: [
                    ['baixa', 'Baixa (Poupar)'],
                    ['media', 'Média'],
                    ['alta', 'Alta (Gegenpress)'],
                  ],
                },
                {
                  key: 'defLine' as const,
                  label: 'Linha Defensiva',
                  value: userIsHome ? (live.homeDefLine || 'normal') : (live.awayDefLine || 'normal'),
                  options: [
                    ['recuada', 'Recuada'],
                    ['normal', 'Normal'],
                    ['alta', 'Alta (Imped.)'],
                  ],
                },
                {
                  key: 'tempo' as const,
                  label: 'Ritmo de Jogo',
                  value: userIsHome ? (live.homeTempo || 'normal') : (live.awayTempo || 'normal'),
                  options: [
                    ['cadenciado', 'Cadenciado'],
                    ['normal', 'Normal'],
                    ['intenso', 'Intenso'],
                  ],
                },
              ]).map((ctrl) => (
                <div key={ctrl.key}>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    {ctrl.label}
                  </label>
                  <select
                    value={ctrl.value}
                    onChange={(e) => {
                      const val = e.target.value as PassingStyle | PressingIntensity | DefensiveLine | Tempo;
                      sound.playClick();
                      setLive((prev) => {
                        const clone = cloneLiveState(prev);
                        applyLiveTacticInstruction(clone, userIsHome, ctrl.key, val);
                        return clone;
                      });
                    }}
                    className="w-full px-2.5 py-1.5 bg-[#080d17] border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-sky-400"
                  >
                    {ctrl.options.map(([v, lbl]) => (
                      <option key={v} value={v}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Inline Substitutions Panel */}
          {showSubs && (
            <div className="bg-[#0e1625] border border-emerald-500/40 rounded-lg p-4 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] text-slate-400 mb-1">Sai (em campo)</label>
                <select
                  value={subOutId}
                  onChange={(e) => setSubOutId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080d17] border border-slate-700 rounded text-xs text-white"
                >
                  <option value="">Selecione quem sai...</option>
                  {userDots.map((d) => (
                    <option key={d.playerId} value={d.playerId}>
                      #{d.number} {d.name} (Cond. {Math.round(d.condition)}% · Nota {d.rating.toFixed(1)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] text-slate-400 mb-1">Entra (banco)</label>
                <select
                  value={subInId}
                  onChange={(e) => setSubInId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080d17] border border-slate-700 rounded text-xs text-white"
                >
                  <option value="">Selecione quem entra...</option>
                  {userBench.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.number} {p.name} ({p.position} · OVR {p.overall})
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleDoSub}
                disabled={!subOutId || !subInId}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold rounded cursor-pointer"
              >
                Confirmar Troca
              </button>
              <button
                onClick={() => setShowSubs(false)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded cursor-pointer"
              >
                Fechar
              </button>
            </div>
          )}
        </div>

        {/* Right: Lateral Penalty Shootout Panel (when active), Stats, Commentary, Ratings */}
        <div className="xl:col-span-4 flex flex-col gap-3 max-h-[calc(100vh-92px)]">
          {/* Lateral Penalty Shootout Panel */}
          {so && (
            <div className="bg-[#0e1625] border border-amber-500/50 rounded-lg p-3.5 space-y-3 shrink-0">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display text-sm font-bold text-white">
                    Disputa de Pênaltis
                  </h3>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  {so.winner ? 'Encerrada' : so.isSuddenDeath ? 'Morte Súbita' : `Série de 5`}
                </span>
              </div>

              {/* Side-by-side scoreboard + 5-dot visual tracker */}
              {(['home', 'away'] as const).map((side) => {
                const club = side === 'home' ? homeClub : awayClub;
                const sideScore = side === 'home' ? so.homeScore : so.awayScore;
                const sideKicks = so.kicks.filter((k) => k.team === side);
                const slotCount = Math.max(5, sideKicks.length + (so.nextTeam === side && !so.winner ? 1 : 0));
                return (
                  <div key={side} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubCrest
                          clubId={club.id}
                          size={18}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          accentColor={club.accentColor}
                          abbr={club.abbr}
                          pattern={club.crestPattern}
                        />
                        <span className={`font-semibold truncate ${so.nextTeam === side && !so.winner ? 'text-amber-300' : 'text-slate-100'}`}>
                          {club.shortName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center gap-1">
                          {Array.from({ length: slotCount }).map((_, idx) => {
                            const rec = sideKicks[idx];
                            const isNext = !rec && idx === sideKicks.length && so.nextTeam === side && !so.winner;
                            return (
                              <span
                                key={idx}
                                title={
                                  rec
                                    ? `${rec.round}º: ${rec.takerName} (${rec.outcome === 'scored' ? 'Gol' : rec.outcome === 'saved' ? 'Defesa' : 'Fora'})`
                                    : `${idx + 1}º pênalti`
                                }
                                className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold border ${
                                  rec?.outcome === 'scored'
                                    ? 'bg-emerald-600 border-emerald-400 text-white'
                                    : rec
                                    ? 'bg-rose-600 border-rose-400 text-white'
                                    : isNext
                                    ? 'border-amber-400 bg-amber-500/20 animate-pulse'
                                    : 'border-slate-700 bg-[#080d17]'
                                }`}
                              >
                                {rec?.outcome === 'scored' ? (
                                  <Check className="w-2.5 h-2.5" />
                                ) : rec ? (
                                  <X className="w-2.5 h-2.5" />
                                ) : null}
                              </span>
                            );
                          })}
                        </div>
                        <span className="font-mono-num text-sm font-bold text-white w-5 text-right">
                          {sideScore}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Kick-by-kick recent list */}
              {so.kicks.length > 0 && (
                <div className="max-h-[115px] overflow-y-auto border-t border-slate-800/80 pt-2 space-y-1 text-[11px]">
                  {[...so.kicks].reverse().map((k, idx) => (
                    <div key={`${k.team}-${k.round}-${idx}`} className="flex items-center justify-between gap-2 px-1.5 py-0.5 rounded bg-[#0b1220]">
                      <span className="text-slate-300 truncate">
                        <span className="font-mono-num text-slate-500 mr-1">#{k.round}</span>
                        <span className="text-slate-400 mr-1">{(k.team === 'home' ? homeClub : awayClub).abbr}</span>
                        {k.takerName.split(' ').slice(-1)[0]}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          k.outcome === 'scored' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {k.outcome === 'scored' ? 'Gol' : k.outcome === 'saved' ? 'Defesa' : 'Fora'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Upcoming Shootout Order (reorderable for User Club) */}
              {!so.winner && (
                <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Ordem de Cobrança ({(userIsHome ? homeClub : awayClub).shortName})
                  </div>
                  <div className="max-h-[108px] overflow-y-auto space-y-1">
                    {(userIsHome ? so.homeOrder : so.awayOrder).map((pid, idx) => {
                      const taken = userIsHome ? so.homeTaken : so.awayTaken;
                      if (idx < taken || idx >= taken + 4) return null;
                      const dot = live.dots.find((d) => d.playerId === pid);
                      const pl = state.players[pid];
                      return (
                        <div key={pid} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#080d17] text-[11px]">
                          <span className="truncate text-slate-200">
                            <span className="font-mono-num text-amber-300 mr-1.5">{idx + 1}º</span>
                            {dot?.name || pl?.name || 'Jogador'}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx <= taken}
                              onClick={() => handleSwapShootoutOrder(idx, idx - 1)}
                              className="p-0.5 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                              title="Subir na ordem"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx >= (userIsHome ? so.homeOrder : so.awayOrder).length - 1}
                              onClick={() => handleSwapShootoutOrder(idx, idx + 1)}
                              className="p-0.5 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                              title="Descer na ordem"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Live Match Stats */}
          {!live.penaltyShootout && (
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between text-xs font-semibold pb-1.5 border-b border-slate-800">
              <span className="text-emerald-400">{homeClub.abbr}</span>
              <span className="text-slate-300">Estatísticas ao Vivo</span>
              <span className="text-sky-400">{awayClub.abbr}</span>
            </div>
            {statBar('Posse de Bola', live.stats.homePossession, 100 - live.stats.homePossession, (v) => `${v}%`)}
            {statBar('Gols Esperados (xG)', live.stats.homeXg, live.stats.awayXg, (v) => v.toFixed(2))}
            {statBar('Finalizações', live.stats.homeShots, live.stats.awayShots)}
            {statBar('No Alvo', live.stats.homeOnTarget, live.stats.awayOnTarget)}
            {statBar('Passes', live.stats.homePasses, live.stats.awayPasses)}
            {statBar('Dribles', live.stats.homeDribbles, live.stats.awayDribbles)}
            {statBar('Desarmes', live.stats.homeTackles || 0, live.stats.awayTackles || 0)}
            {statBar('Cruzamentos', live.stats.homeCrosses || 0, live.stats.awayCrosses || 0)}
            {statBar('Escanteios', live.stats.homeCorners, live.stats.awayCorners)}
            {statBar('Faltas Perigosas', live.stats.homeFreeKicks || 0, live.stats.awayFreeKicks || 0)}
            {statBar('Laterais', live.stats.homeThrowIns || 0, live.stats.awayThrowIns || 0)}
            {statBar('Tiros de Meta', live.stats.homeGoalKicks || 0, live.stats.awayGoalKicks || 0)}
            {((live.stats.homeWoodwork || 0) + (live.stats.awayWoodwork || 0)) > 0 &&
              statBar('Bolas na Trave', live.stats.homeWoodwork || 0, live.stats.awayWoodwork || 0)}
            {statBar('Impedimentos', live.stats.homeOffsides, live.stats.awayOffsides)}
            {statBar('Defesas', live.stats.homeSaves, live.stats.awaySaves)}
            {statBar('Faltas', live.stats.homeFouls, live.stats.awayFouls)}
            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800/70">
              <span className="font-mono-num text-slate-200 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-0.5"><span className="inline-block w-2 h-2.5 rounded-[1px] bg-amber-400" />{live.stats.homeYellows}</span>
                <span className="inline-flex items-center gap-0.5"><span className="inline-block w-2 h-2.5 rounded-[1px] bg-rose-500" />{live.stats.homeReds}</span>
              </span>
              <span className="text-slate-400">Cartões</span>
              <span className="font-mono-num text-slate-200 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-0.5"><span className="inline-block w-2 h-2.5 rounded-[1px] bg-amber-400" />{live.stats.awayYellows}</span>
                <span className="inline-flex items-center gap-0.5"><span className="inline-block w-2 h-2.5 rounded-[1px] bg-rose-500" />{live.stats.awayReds}</span>
              </span>
            </div>
          </div>
          )}

          {/* Live Play-by-play Commentary */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg flex flex-col flex-1 min-h-[200px] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Narração em Tempo Real</h3>
              <span className="text-[11px] text-slate-500">{live.events.length} lances</span>
            </div>
            <div className="overflow-y-auto p-3 space-y-2 flex-1">
              {live.events.map((ev, idx) => (
                <div
                  key={`${ev.minute}-${idx}`}
                  className={`text-xs leading-relaxed px-3 py-2 rounded ${
                    ev.type === 'goal' || ev.type === 'penalty_goal'
                      ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 font-medium'
                      : ev.type === 'penalty_miss'
                      ? 'bg-rose-600/18 border border-rose-500/45 text-rose-200 font-medium'
                      : ev.type === 'extra_time' || ev.type === 'penalties'
                      ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200 font-medium'
                      : ev.type === 'var_review'
                      ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200 font-medium'
                      : ev.type === 'var_confirm'
                      ? 'bg-emerald-500/18 border border-emerald-400/50 text-emerald-200 font-medium'
                      : ev.type === 'var_cancel'
                      ? 'bg-rose-600/22 border border-rose-500/60 text-rose-200 font-medium'
                      : ev.type === 'offside'
                      ? 'bg-orange-500/18 border border-orange-400/45 text-orange-200'
                      : ev.type === 'free_kick'
                      ? 'bg-sky-500/18 border border-sky-400/45 text-sky-200 font-medium'
                      : ev.type === 'throw_in'
                      ? 'bg-purple-500/12 border border-purple-500/25 text-purple-200'
                      : ev.type === 'through_ball'
                      ? 'bg-sky-500/12 border border-sky-500/25 text-sky-200'
                      : ev.type === 'woodwork'
                      ? 'bg-amber-500/22 border border-amber-300/60 text-amber-200 font-medium'
                      : ev.type === 'one_two'
                      ? 'bg-pink-500/14 border border-pink-400/35 text-pink-200'
                      : ev.type === 'possession'
                      ? 'bg-teal-500/12 border border-teal-400/30 text-teal-200'
                      : ev.type === 'header' || ev.type === 'cross'
                      ? 'bg-cyan-500/14 border border-cyan-400/35 text-cyan-200'
                      : ev.type === 'own_goal'
                      ? 'bg-rose-600/24 border border-amber-400/55 text-rose-100 font-medium'
                      : ev.type === 'corner'
                      ? 'bg-amber-500/14 border border-amber-400/35 text-amber-200'
                      : ev.type === 'goal_kick'
                      ? 'bg-sky-500/10 border border-sky-400/25 text-sky-200'
                      : ev.type === 'advantage'
                      ? 'bg-teal-500/14 border border-teal-400/35 text-teal-200'
                      : ev.type === 'tackle'
                      ? 'bg-orange-500/14 border border-orange-400/35 text-orange-200'
                      : ev.type === 'dribble'
                      ? 'bg-indigo-500/16 border border-indigo-400/35 text-indigo-200'
                      : ev.type === 'injury'
                      ? 'bg-rose-600/22 border border-rose-500/50 text-rose-200 font-medium'
                      : ev.type === 'red'
                      ? 'bg-rose-600/20 border border-rose-500/40 text-rose-200'
                      : ev.type === 'yellow'
                      ? 'bg-amber-500/12 text-amber-200'
                      : ev.type === 'shot_saved'
                      ? 'bg-sky-500/12 text-sky-200'
                      : 'bg-[#0b1220] text-slate-300'
                  }`}
                >
                  <span className="font-mono-num text-[11px] text-slate-400 mr-2">
                    {ev.minute}'{ev.addedTime ? `+${ev.addedTime}` : ''}
                  </span>
                  {ev.text}
                </div>
              ))}
            </div>
          </div>

          {/* Live Player Ratings (User Club) */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-3 max-h-[200px] overflow-y-auto shrink-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-[11px] font-semibold text-slate-400">
                Notas em Campo · {userIsHome ? homeClub.shortName : awayClub.shortName}
              </div>
              {subsUsed < maxSubs && live.phase !== 'fulltime' && live.phase !== 'penalties' && (
                <span className="text-[10px] text-slate-500">Clique para substituir</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {live.dots
                .filter((d) => d.team === userTeam)
                .map((d) => {
                  const cond = Math.round(d.condition);
                  const condColor =
                    cond < 65 ? 'text-rose-400' : cond < 78 ? 'text-amber-400' : 'text-slate-500';
                  const goalCount = live.events.filter(
                    (ev) =>
                      (ev.type === 'goal' || ev.type === 'penalty_goal') &&
                      ev.playerId === d.playerId
                  ).length;
                  const canSub = !d.red && subsUsed < maxSubs && live.phase !== 'fulltime' && live.phase !== 'penalties';
                  return (
                    <button
                      key={d.playerId}
                      type="button"
                      disabled={!canSub}
                      onClick={() => {
                        setSubOutId(d.playerId);
                        setShowSubs(true);
                      }}
                      title={
                        d.red
                          ? `${d.name} (Expulso)`
                          : `${d.name} · Condição ${cond}% · Nota ${d.rating.toFixed(1)}`
                      }
                      className={`flex items-center justify-between gap-1.5 px-1.5 py-1 rounded text-left transition-colors ${
                        d.red
                          ? 'opacity-50 cursor-default'
                          : canSub
                          ? 'hover:bg-[#152238] cursor-pointer'
                          : 'cursor-default'
                      }`}
                    >
                      <span className="text-slate-300 truncate flex items-center gap-1 min-w-0">
                        <span className="truncate">
                          #{d.number} {d.name.split(' ').slice(-1)[0]}
                        </span>
                        {goalCount > 0 && (
                          <span className="text-[9px] font-bold text-emerald-400 shrink-0">
                            ●{goalCount > 1 ? goalCount : ''}
                          </span>
                        )}
                        {d.red ? (
                          <span className="inline-block w-2 h-2.5 rounded-[1px] bg-rose-500 shrink-0" title="Vermelho" />
                        ) : d.yellow ? (
                          <span className="inline-block w-2 h-2.5 rounded-[1px] bg-amber-400 shrink-0" title="Amarelo" />
                        ) : null}
                        {!d.red && d.mood && d.mood !== 'focado' && (
                          <span
                            className={`text-[9px] font-semibold shrink-0 ${
                              d.mood === 'inspirado'
                                ? 'text-emerald-400'
                                : d.mood === 'confiante'
                                ? 'text-sky-400'
                                : d.mood === 'nervoso' || d.mood === 'cansado'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                            }`}
                            title={`Linguagem corporal: ${d.mood}`}
                          >
                            {d.mood === 'inspirado'
                              ? '★'
                              : d.mood === 'confiante'
                              ? '↑'
                              : d.mood === 'cansado'
                              ? '!'
                              : d.mood === 'nervoso'
                              ? '~'
                              : '↓'}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 font-mono-num">
                        {!d.red && (
                          <span className="flex items-center gap-1">
                            <span className="w-6 h-1 rounded-full bg-slate-800 overflow-hidden inline-block">
                              <span
                                className={`block h-full ${
                                  cond < 65 ? 'bg-rose-500' : cond < 78 ? 'bg-amber-400' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.max(10, Math.min(100, cond))}%` }}
                              />
                            </span>
                            <span className={`text-[10px] ${condColor}`}>{cond}%</span>
                          </span>
                        )}
                        <span className={getRatingColorClass(d.rating)}>
                          {d.rating.toFixed(1)}
                        </span>
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </div>

      {/* Simulate Remaining Match Confirmation Modal */}
      {showSimulateConfirm && (
        <div
          className="fixed inset-0 z-50 bg-[#04070e]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowSimulateConfirm(false)}
        >
          <div
            className="w-full max-w-md bg-[#0e1625] border border-slate-700 rounded-xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold text-white">Simular restante da partida?</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  O placar atual ({homeClub.shortName} {live.homeGoals} × {live.awayGoals} {awayClub.shortName},{' '}
                  {clockLabel}) será simulado instantaneamente até o apito final. Substituições por lesão e bolas
                  paradas serão decididas automaticamente.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowSimulateConfirm(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer"
              >
                Voltar ao Jogo
              </button>
              <button
                type="button"
                onClick={handleSimulateRest}
                className="px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#080d17] rounded-md flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                Simular Restante
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory In-Match Injury Substitution Modal */}
      {live.pendingInjury && (
        <div className="fixed inset-0 z-50 bg-[#04070e]/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0e1625] border-2 border-rose-500/60 rounded-xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/45 text-rose-300 shrink-0 animate-pulse">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                    Lesão em Campo · {live.pendingInjury.minute}'
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white leading-tight">
                    #{live.pendingInjury.number} {live.pendingInjury.playerName}
                  </h3>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {live.pendingInjury.position} · Condição {live.pendingInjury.condition}%
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase border shrink-0 ${
                  live.pendingInjury.severity === 'grave'
                    ? 'bg-rose-600/25 border-rose-500/50 text-rose-300'
                    : live.pendingInjury.severity === 'moderada'
                    ? 'bg-amber-600/25 border-amber-500/50 text-amber-300'
                    : 'bg-sky-600/20 border-sky-500/40 text-sky-300'
                }`}
              >
                {live.pendingInjury.severity}
              </span>
            </div>

            <div className="rounded-lg bg-[#080d17] border border-slate-800 px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Diagnóstico Inicial</div>
                <div className="font-semibold text-white mt-0.5">{live.pendingInjury.injuryName}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Tempo Estimado</div>
                <div className="font-mono-num font-bold text-rose-400 mt-0.5">
                  {live.pendingInjury.injuryDays} dia(s) fora
                </div>
              </div>
            </div>

            {subsUsed < maxSubs && userBench.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">Escolha o substituto no banco</span>
                  <span className="text-slate-400 font-mono-num">
                    Substituições: {subsUsed}/{maxSubs}
                  </span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {[...userBench]
                    .sort((a, b) => {
                      const aSame = a.position === live.pendingInjury?.position ? 1 : 0;
                      const bSame = b.position === live.pendingInjury?.position ? 1 : 0;
                      if (aSame !== bSame) return bSame - aSame;
                      return b.overall - a.overall;
                    })
                    .map((pl) => {
                      const selected = injurySubInId === pl.id;
                      const samePos = pl.position === live.pendingInjury?.position;
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => setInjurySubInId(pl.id)}
                          className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                            selected
                              ? 'bg-emerald-600/20 border-emerald-400 text-white'
                              : 'bg-[#0b1220] border-slate-800 hover:border-slate-600 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`font-mono-num font-bold text-[10px] w-8 text-center py-0.5 rounded ${
                                samePos
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {pl.position}
                            </span>
                            <span className="font-medium truncate">
                              #{pl.number} {pl.name}
                            </span>
                            {samePos && (
                              <span className="text-[10px] text-emerald-400 font-semibold shrink-0">
                                Mesma pos.
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 font-mono-num shrink-0">
                            <span className="text-slate-400">{Math.round(pl.condition)}%</span>
                            <span className="font-bold text-white">OVR {pl.overall}</span>
                          </div>
                        </button>
                      );
                    })}
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={handleContinueWithoutInjurySub}
                    className="px-3 py-2 text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    Seguir com 1 menos
                  </button>
                  <button
                    type="button"
                    disabled={!injurySubInId}
                    onClick={handleConfirmInjurySub}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold rounded-md cursor-pointer"
                  >
                    Confirmar Substituição
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg p-3">
                  Você não possui substituições disponíveis no momento. {live.pendingInjury.playerName} precisará
                  deixar o gramado e sua equipe continuará com um jogador a menos.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleContinueWithoutInjurySub}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-md cursor-pointer"
                  >
                    Retomar Partida com 1 Menos
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
