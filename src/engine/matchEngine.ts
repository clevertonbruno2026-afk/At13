import {
  BallActionVisual,
  DefensiveLine,
  Fixture,
  FreeKickStyle,
  LiveMatchState,
  Mentality,
  PassingStyle,
  PenaltyKickRecord,
  PenaltyShootoutState,
  PitchDot,
  Player,
  PressingIntensity,
  RefereeProfile,
  SaveState,
  Tempo,
} from '../types/fm';
import { clamp, FORMATIONS } from './attributes';
import { checkAndAdvanceCupRounds, getTeamStrength, pickBestLineup } from './season';
import { evaluateUserBoardConfidence } from './jobMarket';
import { getStaffBonuses } from './staff';

const MENTALITY_MOD: Record<Mentality, number> = {
  muito_defensiva: -0.28,
  defensiva: -0.14,
  equilibrada: 0,
  ofensiva: 0.14,
  muito_ofensiva: 0.28,
};

const DEF_LINE_SHIFT: Record<DefensiveLine, number> = {
  recuada: -6,
  normal: 0,
  alta: 6.5,
};

const PRESSING_DRAIN: Record<PressingIntensity, number> = {
  baixa: 0.85,
  media: 1.0,
  alta: 1.28,
};

const TEMPO_DRAIN: Record<Tempo, number> = {
  cadenciado: 0.88,
  normal: 1.0,
  intenso: 1.22,
};

function buildDotsForSide(
  clubId: string,
  team: 'home' | 'away',
  state: SaveState,
  lineupIds: string[]
): PitchDot[] {
  const tac = state.tactics[clubId];
  const formation = tac?.formation || '4-3-3';
  const slots = FORMATIONS[formation];

  return lineupIds.slice(0, 11).map((pid, idx) => {
    const p = state.players[pid];
    const slot = slots[idx] || slots[0];
    const baseX = team === 'home' ? slot.matchX : 100 - slot.matchX;
    const baseY = team === 'home' ? slot.matchY : 100 - slot.matchY;
    return {
      playerId: pid,
      name: p?.name || `Jogador ${idx + 1}`,
      number: p?.number || idx + 1,
      team,
      isGK: idx === 0,
      baseX,
      baseY,
      x: team === 'home' ? Math.min(46, baseX) : Math.max(54, baseX),
      y: baseY,
      targetX: baseX,
      targetY: baseY,
      vx: 0,
      vy: 0,
      rating: 6.7,
      yellow: false,
      red: false,
      condition: p?.condition ?? 95,
      mood: 'focado',
    };
  });
}

export function createLiveMatch(fixture: Fixture, state: SaveState): LiveMatchState {
  const homeTac = state.tactics[fixture.homeClubId];
  const awayTac = state.tactics[fixture.awayClubId];

  const homePick =
    homeTac?.startingXI?.length === 11
      ? { startingXI: homeTac.startingXI, bench: homeTac.bench }
      : pickBestLineup(fixture.homeClubId, homeTac?.formation || '4-3-3', state.players);
  const awayPick =
    awayTac?.startingXI?.length === 11
      ? { startingXI: awayTac.startingXI, bench: awayTac.bench }
      : pickBestLineup(fixture.awayClubId, awayTac?.formation || '4-3-3', state.players);

  const dots = [
    ...buildDotsForSide(fixture.homeClubId, 'home', state, homePick.startingXI),
    ...buildDotsForSide(fixture.awayClubId, 'away', state, awayPick.startingXI),
  ];

  const homeClub = state.clubs[fixture.homeClubId];
  const awayClub = state.clubs[fixture.awayClubId];
  const kickoffDot = dots.find((d) => d.team === 'home' && !d.isGK) || dots[0];

  const needsExtraTime = fixture.stage === 'knockout' || fixture.competition === 'copa_mundial';

  const isDerby =
    homeClub?.rivalId === awayClub?.id || awayClub?.rivalId === homeClub?.id;
  const capacity = homeClub?.stadiumCapacity || 32000;
  const repAvg = ((homeClub?.reputation || 65) + (awayClub?.reputation || 65)) / 2;
  const fillPct = clamp(
    (0.56 + (repAvg - 55) * 0.008 + (isDerby ? 0.22 : 0) + (fixture.stage === 'knockout' ? 0.14 : 0) + (Math.random() - 0.5) * 0.08) * 100,
    42,
    99
  ) / 100;
  const attendance = Math.round(capacity * fillPct);
  const weatherPool: NonNullable<LiveMatchState['weather']>[] = [
    'Ensolarado',
    'Noite Limpa',
    'Noite Limpa',
    'Nublado',
    'Nublado',
    'Chuva Leve',
    'Chuva Forte',
  ];
  const weather = weatherPool[Math.floor(Math.random() * weatherPool.length)];
  const isBrazilComp =
    fixture.competition === 'brasileirao' ||
    fixture.competition === 'serie_b' ||
    fixture.competition === 'serie_c' ||
    fixture.competition === 'serie_d' ||
    fixture.competition === 'copa_brasil' ||
    fixture.competition === 'supercopa_brasil' ||
    fixture.competition.startsWith('est_');
  const brRefs = [
    'Anderson Daronco', 'Raphael Claus', 'Wilton Pereira Sampaio', 'Bráulio da Silva Machado',
    'Flávio Rodrigues de Souza', 'Ramon Abatti Abel', 'Rafael Rodrigo Klein', 'Marcelo de Lima Henrique',
    'Sávio Pereira Sampaio', 'Felipe Fernandes de Lima',
  ];
  const intlRefs = [
    'Szymon Marciniak', 'Daniele Orsato', 'Anthony Taylor', 'Michael Oliver',
    'Clément Turpin', 'Jesús Gil Manzano', 'Facundo Tello', 'Darío Herrera',
    'Wilmar Roldán', 'Esteban Ostojich',
  ];
  const refPool = isBrazilComp ? brRefs : intlRefs;
  const refRoll = Math.random();
  const referee: RefereeProfile = {
    name: refPool[Math.floor(Math.random() * refPool.length)],
    label: refRoll < 0.3 ? 'Rigoroso' : refRoll < 0.72 ? 'Equilibrado' : 'Permissivo',
    strictness: refRoll < 0.3 ? 1.18 + Math.random() * 0.14 : refRoll < 0.72 ? 0.94 + Math.random() * 0.12 : 0.78 + Math.random() * 0.12,
    penTendency: refRoll < 0.3 ? 1.08 + Math.random() * 0.14 : refRoll < 0.72 ? 0.94 + Math.random() * 0.12 : 0.84 + Math.random() * 0.1,
  };
  const homeCapPlayer = homeTac?.captainId ? state.players[homeTac.captainId] : undefined;
  const awayCapPlayer = awayTac?.captainId ? state.players[awayTac.captainId] : undefined;
  const homeCaptainLeadership = homeCapPlayer?.attributes.leadership ?? 11;
  const awayCaptainLeadership = awayCapPlayer?.attributes.leadership ?? 11;
  const isInternationalTrip =
    fixture.competition === 'libertadores' ||
    fixture.competition === 'sulamericana' ||
    fixture.competition === 'champions_league' ||
    fixture.competition === 'europa_league' ||
    fixture.competition === 'conference_league' ||
    fixture.competition === 'copa_mundial';

  return {
    fixtureId: fixture.id,
    homeClubId: fixture.homeClubId,
    awayClubId: fixture.awayClubId,
    minute: 0,
    addedTime: 0,
    phase: 'pre',
    needsExtraTime,
    wentToExtraTime: false,
    homeGoals: 0,
    awayGoals: 0,
    homeMentality: homeTac?.mentality || 'equilibrada',
    awayMentality: awayTac?.mentality || 'equilibrada',
    homePassing: homeTac?.passingStyle || 'misto',
    awayPassing: awayTac?.passingStyle || 'misto',
    homePressing: homeTac?.outOfPossessionPressing || homeTac?.pressing || 'media',
    awayPressing: awayTac?.outOfPossessionPressing || awayTac?.pressing || 'media',
    homeDefLine: homeTac?.outOfPossessionLine || homeTac?.defensiveLine || 'normal',
    awayDefLine: awayTac?.outOfPossessionLine || awayTac?.defensiveLine || 'normal',
    homeTempo: homeTac?.tempo || 'normal',
    awayTempo: awayTac?.tempo || 'normal',
    homeFamiliarity: homeTac?.familiarity ?? 68,
    awayFamiliarity: awayTac?.familiarity ?? 68,
    isDerby,
    attendance,
    weather,
    momentumTimeline: [],
    assistantTip: null,
    homeSubWindowsUsed: 0,
    awaySubWindowsUsed: 0,
    homeMomentum: isDerby ? 8 : 6,
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeLineup: [...homePick.startingXI],
    homeBench: [...homePick.bench],
    awayLineup: [...awayPick.startingXI],
    awayBench: [...awayPick.bench],
    ballX: 50,
    ballY: 50,
    ballTargetX: 50,
    ballTargetY: 50,
    ballOwnerTeam: 'home',
    ballCarrierId: kickoffDot?.playerId || null,
    ballTrail: [],
    ballAction: null,
    queuedActions: [],
    ballActionLabel: null,
    offsideFlash: null,
    cornerFlash: null,
    varReview: null,
    pendingVarGoal: null,
    pendingVarPenalty: null,
    pendingVarRed: null,
    pendingPenalty: null,
    pendingFreeKick: null,
    pendingInjury: null,
    referee,
    homeCaptainLeadership,
    awayCaptainLeadership,
    isInternationalTrip,
    injuriesLog: [],
    penaltyShootout: null,
    dots,
    events: [
      {
        minute: 0,
        type: 'kickoff',
        text: `Tudo pronto no ${homeClub?.stadium || 'estádio'} (${attendance.toLocaleString('pt-BR')} torcedores · ${weather} · Árbitro: ${referee.name} [${referee.label}])! ${
          isDerby ? 'DIA DE CLÁSSICO! ' : ''
        }${homeClub?.shortName} e ${awayClub?.shortName} entram em campo.`,
      },
    ],
    stats: {
      homePossession: 50,
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homeXg: 0,
      awayXg: 0,
      homeCorners: 0,
      awayCorners: 0,
      homeFouls: 0,
      awayFouls: 0,
      homeYellows: 0,
      awayYellows: 0,
      homeReds: 0,
      awayReds: 0,
      homeSaves: 0,
      awaySaves: 0,
      homeOffsides: 0,
      awayOffsides: 0,
      homePasses: 0,
      awayPasses: 0,
      homeDribbles: 0,
      awayDribbles: 0,
      homeFreeKicks: 0,
      awayFreeKicks: 0,
      homeThrowIns: 0,
      awayThrowIns: 0,
      homeTackles: 0,
      awayTackles: 0,
      homeCrosses: 0,
      awayCrosses: 0,
      homeWoodwork: 0,
      awayWoodwork: 0,
      homeGoalKicks: 0,
      awayGoalKicks: 0,
    },
    goalFlash: null,
    shoutCooldown: 0,
  };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function pickRandomFieldDot(
  dots: PitchDot[],
  team: 'home' | 'away',
  preferAttack = false,
  excludeId?: string
): PitchDot {
  const pool = dots.filter((d) => d.team === team && !d.isGK && !d.red && d.playerId !== excludeId);
  if (!pool.length) return dots.find((d) => d.team === team && !d.red) || dots[0];
  if (!preferAttack) return pool[Math.floor(Math.random() * pool.length)];

  const weighted = pool.map((d) => {
    const attackPos = team === 'home' ? d.baseX : 100 - d.baseX;
    return { d, w: Math.max(1, (attackPos - 15) * 0.14) };
  });
  const total = weighted.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const x of weighted) {
    r -= x.w;
    if (r <= 0) return x.d;
  }
  return pool[pool.length - 1];
}

function getLastDefenderX(dots: PitchDot[], defTeam: 'home' | 'away'): number {
  const defenders = dots.filter((d) => d.team === defTeam && !d.isGK && !d.red);
  if (defenders.length === 0) return defTeam === 'home' ? 12 : 88;
  // Home defends left (low X), Away defends right (high X)
  if (defTeam === 'home') {
    const sorted = [...defenders].sort((a, b) => a.x - b.x);
    return clamp(sorted[0]?.x ?? 18, 12, 50);
  }
  const sorted = [...defenders].sort((a, b) => b.x - a.x);
  return clamp(sorted[0]?.x ?? 82, 50, 88);
}

function setBallAction(
  live: LiveMatchState,
  action: Omit<BallActionVisual, 'progress'>,
  queue: Omit<BallActionVisual, 'progress'>[] = []
): void {
  live.ballAction = { ...action, progress: 0 };
  live.queuedActions = queue.map((q) => ({ ...q }));
  const finalStep = queue.length > 0 ? queue[queue.length - 1] : action;
  live.ballTargetX = finalStep.toX;
  live.ballTargetY = finalStep.toY;
  live.ballActionLabel = action.label || null;
}

function positionTeamShape(
  live: LiveMatchState,
  carrier: PitchDot,
  attTeam: 'home' | 'away',
  defTeam: 'home' | 'away'
): void {
  const ballShiftX = (live.ballTargetX - 50) * 0.46;
  const ballShiftY = (live.ballTargetY - 50) * 0.28;

  // Find 2 nearest defenders to press the ball carrier
  const defField = live.dots
    .filter((d) => d.team === defTeam && !d.isGK && !d.red)
    .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
  const presser1 = defField[0]?.playerId;
  const presser2 = defField[1]?.playerId;

  // Pick 2 attacking teammates making dynamic off-the-ball runs ahead of the ball
  const attField = live.dots
    .filter((d) => d.team === attTeam && !d.isGK && !d.red && d.playerId !== carrier.playerId)
    .sort((a, b) => {
      const aa = attTeam === 'home' ? a.baseX : 100 - a.baseX;
      const bb = attTeam === 'home' ? b.baseX : 100 - b.baseX;
      return bb - aa;
    });
  const runner1 = attField[0]?.playerId;
  const runner2 = attField[1]?.playerId;

  const defGoalX = defTeam === 'home' ? 3 : 97;

  live.dots.forEach((d) => {
    if (d.red) return;
    const dPress = d.team === 'home' ? (live.homePressing || 'media') : (live.awayPressing || 'media');
    const dTempo = d.team === 'home' ? (live.homeTempo || 'normal') : (live.awayTempo || 'normal');
    const rainDrain = live.weather === 'Chuva Forte' ? 1.1 : 1.0;
    const drain = (0.31 + Math.random() * 0.14) * PRESSING_DRAIN[dPress] * TEMPO_DRAIN[dTempo] * rainDrain;
    d.condition = Math.max(46, d.condition - drain);

    if (d.isGK) {
      d.targetX = d.team === 'home' ? 5.2 : 94.8;
      // GK shifts vertically toward ball angle
      d.targetY = clamp(50 + (live.ballTargetY - 50) * 0.28, 37, 63);
      return;
    }

    const dLineMod = DEF_LINE_SHIFT[d.team === 'home' ? (live.homeDefLine || 'normal') : (live.awayDefLine || 'normal')];
    const mentalityShift =
      d.team === 'home'
        ? MENTALITY_MOD[live.homeMentality] * 17 + dLineMod * 0.65
        : -MENTALITY_MOD[live.awayMentality] * 17 - dLineMod * 0.65;

    if (d.playerId === carrier.playerId) {
      // Ball carrier moves directly to the target point of action
      d.targetX = clamp(live.ballTargetX, 10, 90);
      d.targetY = clamp(live.ballTargetY, 8, 92);
      return;
    }

    if (d.playerId === presser1) {
      // Primary defender closes down between carrier and goal
      d.targetX = clamp(carrier.targetX * 0.8 + defGoalX * 0.2, 10, 90);
      d.targetY = clamp(carrier.targetY + (50 - carrier.targetY) * 0.08 + (Math.random() - 0.5) * 3, 10, 90);
      return;
    }

    if (d.playerId === presser2) {
      // Secondary defender covers inside passing lane
      d.targetX = clamp(carrier.targetX * 0.65 + defGoalX * 0.35 + (d.team === 'home' ? -3 : 3), 10, 90);
      d.targetY = clamp(carrier.targetY * 0.6 + 50 * 0.4 + (Math.random() - 0.5) * 12, 10, 90);
      return;
    }

    if (d.playerId === runner1 || d.playerId === runner2) {
      // Dynamic forward runs into space to receive through-balls
      const surge = attTeam === 'home' ? 10 + Math.random() * 8 : -(10 + Math.random() * 8);
      d.targetX = clamp(d.baseX + ballShiftX * 0.85 + surge + mentalityShift, 12, 91);
      d.targetY = clamp(d.baseY + (Math.random() - 0.5) * 16, 10, 90);
      return;
    }

    const spreadX = (Math.random() - 0.5) * 6;
    const spreadY = (Math.random() - 0.5) * 7;
    const compactPush = d.team === attTeam ? (attTeam === 'home' ? 4 : -4) : 0;
    d.targetX = clamp(d.baseX + ballShiftX * 0.72 + mentalityShift + compactPush + spreadX, 11, 89);
    d.targetY = clamp(d.baseY + ballShiftY + spreadY, 8, 92);
  });
}

function finalizeGoal(
  live: LiveMatchState,
  state: SaveState,
  team: 'home' | 'away',
  scorerId: string,
  scorerName: string,
  assistName: string | undefined,
  gkId: string | undefined,
  minDisplay: number,
  added: number | undefined,
  fromVar: boolean
): void {
  const clubId = team === 'home' ? live.homeClubId : live.awayClubId;
  const club = state.clubs[clubId];
  const shooterDot = live.dots.find((d) => d.playerId === scorerId);
  const assisterDot = assistName ? live.dots.find((d) => d.name === assistName) : undefined;
  const gkDot = gkId ? live.dots.find((d) => d.playerId === gkId) : live.dots.find((d) => d.team !== team && d.isGK);

  if (team === 'home') {
    live.homeGoals += 1;
    live.homeMomentum = clamp(live.homeMomentum + 12, -50, 50);
  } else {
    live.awayGoals += 1;
    live.homeMomentum = clamp(live.homeMomentum - 12, -50, 50);
  }

  if (shooterDot) shooterDot.rating = clamp((shooterDot.rating + 0.9) * 10, 50, 100) / 10;
  if (assisterDot && assisterDot.playerId !== scorerId) {
    assisterDot.rating = clamp((assisterDot.rating + 0.45) * 10, 50, 100) / 10;
  }
  if (gkDot) gkDot.rating = clamp((gkDot.rating - 0.3) * 10, 50, 100) / 10;

  live.goalFlash = { team, scorer: scorerName, timer: 4 };

  const phrases = [
    `GOLAÇO! ${scorerName}${assistName ? ` recebe de ${assistName},` : ''} limpa a marcação e manda no ângulo!`,
    `GOL DO ${club?.shortName.toUpperCase()}! ${scorerName} finaliza de primeira sem chance para ${gkDot?.name || 'o goleiro'}!`,
    `É REDE! Grande jogada coletiva terminando nos pés de ${scorerName}, que empurra para o gol!`,
    `GOOOL! ${scorerName} bate colocado com categoria e explode a torcida!`,
  ];

  live.events.unshift({
    minute: minDisplay,
    addedTime: added,
    type: 'goal',
    teamId: clubId,
    playerId: scorerId,
    playerName: scorerName,
    assistName: assisterDot && assisterDot.playerId !== scorerId ? assistName : undefined,
    text: fromVar
      ? `GOL CONFIRMADO PELO VAR! Posição legal de ${scorerName} — vale o gol do ${club?.shortName}!`
      : phrases[Math.floor(Math.random() * phrases.length)],
    isHighlight: true,
  });

  if (fromVar) {
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'var_confirm',
      teamId: clubId,
      playerName: scorerName,
      text: `VAR: Checagem concluída — não houve impedimento no lance de ${scorerName}.`,
      isHighlight: true,
    });
  }

  // Send ball back to center circle after goal
  live.ballTargetX = 50;
  live.ballTargetY = 50;
}

export function getMaxSubsAllowed(live: LiveMatchState): number {
  if (
    live.wentToExtraTime ||
    live.phase === 'pre_extra_time' ||
    live.phase === 'extra_first' ||
    live.phase === 'extra_halftime' ||
    live.phase === 'extra_second' ||
    live.phase === 'penalties'
  ) {
    return 6;
  }
  return 5;
}

export function getMaxSubWindowsAllowed(live: LiveMatchState): number {
  if (
    live.wentToExtraTime ||
    live.phase === 'pre_extra_time' ||
    live.phase === 'extra_first' ||
    live.phase === 'extra_halftime' ||
    live.phase === 'extra_second' ||
    live.phase === 'penalties'
  ) {
    return 4;
  }
  return 3;
}

export function applyLiveTacticInstruction(
  live: LiveMatchState,
  userIsHome: boolean,
  key: 'passing' | 'pressing' | 'defLine' | 'tempo',
  value: PassingStyle | PressingIntensity | DefensiveLine | Tempo
): void {
  if (key === 'passing') {
    if (userIsHome) live.homePassing = value as PassingStyle;
    else live.awayPassing = value as PassingStyle;
  } else if (key === 'pressing') {
    if (userIsHome) live.homePressing = value as PressingIntensity;
    else live.awayPressing = value as PressingIntensity;
  } else if (key === 'defLine') {
    if (userIsHome) live.homeDefLine = value as DefensiveLine;
    else live.awayDefLine = value as DefensiveLine;
  } else {
    if (userIsHome) live.homeTempo = value as Tempo;
    else live.awayTempo = value as Tempo;
  }

  const labelMap: Record<string, string> = {
    passing: `Estilo de passe alterado para ${value}`,
    pressing: `Pressão alterada para ${value}`,
    defLine: `Linha defensiva ajustada para ${value}`,
    tempo: `Ritmo de jogo ajustado para ${value}`,
  };
  live.events.unshift({
    minute: live.minute,
    type: 'tactic',
    text: `Instrução do banco: ${labelMap[key]}.`,
  });
}

function updatePlayerMoods(live: LiveMatchState): void {
  const goalDiffHome = live.homeGoals - live.awayGoals;
  live.dots.forEach((d) => {
    if (d.red) return;
    const diff = d.team === 'home' ? goalDiffHome : -goalDiffHome;
    if (d.condition < 64) {
      d.mood = 'cansado';
    } else if (d.rating >= 7.8) {
      d.mood = 'inspirado';
    } else if (d.yellow) {
      d.mood = 'nervoso';
    } else if (d.rating >= 7.1 || diff > 0) {
      d.mood = 'confiante';
    } else if (d.rating < 6.3 && diff < 0) {
      d.mood = 'frustrado';
    } else {
      d.mood = 'focado';
    }
  });
}

function computeAssistantTip(
  live: LiveMatchState,
  state: SaveState,
  userIsHome: boolean
): LiveMatchState['assistantTip'] {
  const userTeam: 'home' | 'away' = userIsHome ? 'home' : 'away';
  const userDots = live.dots.filter((d) => d.team === userTeam && !d.red && !d.isGK);
  const subsUsed = userIsHome ? live.homeSubsUsed : live.awaySubsUsed;
  const maxSubs = getMaxSubsAllowed(live);
  const userGoals = userIsHome ? live.homeGoals : live.awayGoals;
  const oppGoals = userIsHome ? live.awayGoals : live.homeGoals;
  const userPoss = userIsHome ? live.stats.homePossession : 100 - live.stats.homePossession;
  const userOnTarget = userIsHome ? live.stats.homeOnTarget : live.stats.awayOnTarget;
  const userShots = userIsHome ? live.stats.homeShots : live.stats.awayShots;
  const oppName = state.clubs[userIsHome ? live.awayClubId : live.homeClubId]?.shortName || 'adversário';

  const exhausted = [...userDots].sort((a, b) => a.condition - b.condition)[0];
  if (exhausted && exhausted.condition < 65 && subsUsed < maxSubs) {
    return {
      text: `${exhausted.name} está visivelmente esgotado (${Math.round(exhausted.condition)}%). Vale renovar o fôlego nessa posição.`,
      severity: 'warn',
      actionLabel: 'Substituir',
    };
  }
  const booked = userDots.find((d) => d.yellow && (live.homePressing === 'alta' || live.minute > 60));
  if (booked && subsUsed < maxSubs && Math.random() < 0.45) {
    return {
      text: `${booked.name} já tem cartão amarelo e está exposto no combate. Considere reduzir a pressão ou substituí-lo.`,
      severity: 'warn',
    };
  }
  if (live.minute >= 74 && userGoals > oppGoals && userGoals - oppGoals === 1) {
    return {
      text: `Vantagem mínima na reta final. Recuar a linha defensiva e cadenciar o ritmo ajuda a segurar o ${oppName}.`,
      severity: 'info',
    };
  }
  if (live.minute >= 68 && userGoals < oppGoals) {
    return {
      text: `Precisamos reagir contra o ${oppName}. Suba a mentalidade, aumente a pressão ou busque um ritmo intenso.`,
      severity: 'warn',
    };
  }
  if (userPoss < 40 && live.minute >= 22) {
    return {
      text: `O ${oppName} está controlando a posse (${100 - userPoss}%). Aumente a pressão ou aposte em passe direto para contra-atacar.`,
      severity: 'info',
    };
  }
  if (userShots >= 6 && userOnTarget / userShots < 0.34) {
    return {
      text: `Finalizamos bastante, mas poucos chutes vão no alvo. Peça mais foco ou trabalhe passes curtos para infiltrar na área.`,
      severity: 'info',
    };
  }
  if (live.weather === 'Chuva Forte' && live.minute < 35) {
    return {
      text: `Gramado pesado com chuva forte! Passes longos e chutes de média distância costumam criar mais erros do goleiro.`,
      severity: 'info',
    };
  }
  if ((userIsHome ? live.homeMomentum : -live.homeMomentum) > 16) {
    return {
      text: `Excelente momento da equipe! Estamos empurrando o ${oppName} para o campo de defesa.`,
      severity: 'good',
    };
  }
  return null;
}

function runSmartAIManager(live: LiveMatchState, state: SaveState, userIsHome: boolean): void {
  const aiTeam: 'home' | 'away' = userIsHome ? 'away' : 'home';
  const aiGoals = aiTeam === 'home' ? live.homeGoals : live.awayGoals;
  const oppGoals = aiTeam === 'home' ? live.awayGoals : live.homeGoals;
  const diff = aiGoals - oppGoals;
  const aiClub = state.clubs[aiTeam === 'home' ? live.homeClubId : live.awayClubId];

  // Dynamic late & extra-time mentality adjustment
  if (live.minute === 65 || live.minute === 78 || live.minute === 105) {
    const nextMentality: Mentality =
      diff <= -2
        ? 'muito_ofensiva'
        : diff === -1
        ? 'ofensiva'
        : diff === 1 && live.minute >= 78
        ? 'defensiva'
        : diff >= 2 && live.minute >= 78
        ? 'muito_defensiva'
        : 'equilibrada';
    const cur = aiTeam === 'home' ? live.homeMentality : live.awayMentality;
    if (cur !== nextMentality) {
      if (aiTeam === 'home') {
        live.homeMentality = nextMentality;
        live.homePressing = diff < 0 ? 'alta' : diff > 0 ? 'baixa' : 'media';
        live.homeTempo = diff < 0 ? 'intenso' : diff > 0 ? 'cadenciado' : 'normal';
      } else {
        live.awayMentality = nextMentality;
        live.awayPressing = diff < 0 ? 'alta' : diff > 0 ? 'baixa' : 'media';
        live.awayTempo = diff < 0 ? 'intenso' : diff > 0 ? 'cadenciado' : 'normal';
      }
      live.events.unshift({
        minute: live.minute,
        type: 'tactic',
        teamId: aiClub?.id,
        text: `Ajuste do ${aiClub?.shortName}: técnico adversário muda a postura para ${nextMentality.replace('_', ' ')}.`,
      });
    }
  }

  // Smart AI substitutions for tired / yellow-carded outfield players (matching sector or game state)
  const subsUsed = aiTeam === 'home' ? live.homeSubsUsed : live.awaySubsUsed;
  const bench = aiTeam === 'home' ? live.homeBench : live.awayBench;
  if (
    live.minute >= 58 &&
    subsUsed < getMaxSubsAllowed(live) &&
    bench.length > 0 &&
    (live.minute === 58 || live.minute === 67 || live.minute === 76 || live.minute === 83 || live.minute === 100 || live.minute === 110)
  ) {
    const tired = live.dots
      .filter((d) => d.team === aiTeam && !d.isGK && !d.red)
      .sort((a, b) => a.condition - b.condition)[0];
    if (tired && (tired.condition < 74 || (tired.yellow && live.minute >= 67))) {
      const outfieldBench = bench
        .map((id) => state.players[id])
        .filter((p): p is NonNullable<typeof p> => Boolean(p && p.position !== 'GOL' && p.injuryDays <= 0 && p.suspendedMatches <= 0));
      const tiredPos = state.players[tired.playerId]?.position;
      const samePos = tiredPos ? outfieldBench.find((p) => p.position === tiredPos) : undefined;
      const isChasing = diff < 0 && live.minute >= 70;
      const isProtecting = diff > 0 && live.minute >= 76;
      const tacticalPick = isChasing
        ? outfieldBench.find((p) => ['ATA', 'PE', 'PD', 'MEI'].includes(p.position))
        : isProtecting
        ? outfieldBench.find((p) => ['ZAG', 'VOL', 'LE', 'LD'].includes(p.position))
        : undefined;
      const subPlayer = tacticalPick || samePos || outfieldBench.sort((a, b) => b.overall - a.overall)[0];
      if (subPlayer) {
        applyLiveSubstitution(live, state, aiTeam, tired.playerId, subPlayer.id);
      }
    }
  }
}

function getPenaltySkill(player: Player | undefined): number {
  if (!player) return 0.55;
  const sp = player.attributes.setPieces ?? 11;
  const fin = player.attributes.finishing ?? 11;
  const comp = player.attributes.composure ?? 11;
  return (sp * 0.4 + fin * 0.3 + comp * 0.3) / 20;
}

function getGkPenaltySkill(gk: Player | undefined): number {
  if (!gk) return 0.55;
  const ref = gk.attributes.reflexes ?? Math.round((gk.overall - 40) / 3);
  const one = gk.attributes.oneOnOnes ?? Math.round((gk.overall - 40) / 3);
  const comp = gk.attributes.composure ?? 12;
  return clamp(((ref * 0.55 + one * 0.3 + comp * 0.15) / 20) * 100, 35, 95) / 100;
}

function pickPenaltyTakerDot(
  live: LiveMatchState,
  state: SaveState,
  team: 'home' | 'away'
): PitchDot {
  const clubId = team === 'home' ? live.homeClubId : live.awayClubId;
  const designatedId = state.tactics[clubId]?.penaltyTakerId;
  const eligible = live.dots.filter((d) => d.team === team && !d.red);
  const designated = designatedId ? eligible.find((d) => d.playerId === designatedId) : undefined;
  if (designated) return designated;
  const outfield = eligible.filter((d) => !d.isGK);
  const pool = outfield.length > 0 ? outfield : eligible;
  return (
    [...pool].sort(
      (a, b) => getPenaltySkill(state.players[b.playerId]) - getPenaltySkill(state.players[a.playerId])
    )[0] || live.dots[0]
  );
}

function computePenaltyOutcome(
  taker: Player | undefined,
  gk: Player | undefined,
  condition = 85
): 'scored' | 'saved' | 'missed' {
  const takerSkill = getPenaltySkill(taker);
  const gkSkill = getGkPenaltySkill(gk);
  const fatiguePenalty = condition < 65 ? 0.04 : condition < 75 ? 0.02 : 0;
  // Real-world conversion rate ~76-79% scored (~16-17% saved, ~6% missed)
  const goalProb = clamp((0.82 + (takerSkill - gkSkill) * 0.22 - fatiguePenalty) * 100, 60, 92) / 100;
  const r = Math.random();
  if (r < goalProb) return 'scored';
  return r < goalProb + (1 - goalProb) * 0.73 ? 'saved' : 'missed';
}

export function positionForPenalty(
  live: LiveMatchState,
  team: 'home' | 'away',
  takerId: string
): void {
  const spotX = team === 'home' ? 89.5 : 10.5;
  const gkX = team === 'home' ? 96.4 : 3.6;
  const takerX = team === 'home' ? 86.2 : 13.8;
  const boxEdgeX = team === 'home' ? 79.5 : 20.5;
  let arcIdx = 0;

  live.dots.forEach((d) => {
    if (d.red) return;
    if (d.playerId === takerId) {
      d.x = takerX;
      d.y = 50;
      d.targetX = takerX;
      d.targetY = 50;
    } else if (d.isGK && d.team !== team) {
      d.x = gkX;
      d.y = 50;
      d.targetX = gkX;
      d.targetY = 50;
    } else if (d.isGK && d.team === team) {
      const ownX = team === 'home' ? 6 : 94;
      d.x = ownX;
      d.y = 50;
      d.targetX = ownX;
      d.targetY = 50;
    } else {
      const rowOffset = (arcIdx % 9) - 4;
      const spreadX = Math.floor(arcIdx / 9) * 3;
      const px = clamp(team === 'home' ? boxEdgeX - spreadX - Math.abs(rowOffset) * 0.5 : boxEdgeX + spreadX + Math.abs(rowOffset) * 0.5, 18, 82);
      const py = clamp(50 + rowOffset * 7.2, 16, 84);
      d.targetX = px;
      d.targetY = py;
      d.x = px;
      d.y = py;
      arcIdx++;
    }
  });

  live.ballX = spotX;
  live.ballY = 50;
  live.ballTargetX = spotX;
  live.ballTargetY = 50;
  live.ballOwnerTeam = team;
  live.ballCarrierId = takerId;
}

export function resolveInMatchPenalty(
  live: LiveMatchState,
  state: SaveState,
  overrideTakerId?: string
): 'scored' | 'saved' | 'missed' | null {
  const pen = live.pendingPenalty;
  if (!pen) return null;

  if (overrideTakerId) {
    const chosen = live.dots.find((d) => d.team === pen.team && !d.red && d.playerId === overrideTakerId);
    if (chosen) {
      pen.takerId = chosen.playerId;
      pen.takerName = chosen.name;
      positionForPenalty(live, pen.team, chosen.playerId);
    }
  }

  const takerDot = live.dots.find((d) => d.playerId === pen.takerId);
  const gkDot = pen.gkId
    ? live.dots.find((d) => d.playerId === pen.gkId)
    : live.dots.find((d) => d.team !== pen.team && d.isGK);
  const takerPlayer = state.players[pen.takerId];
  const gkPlayer = gkDot ? state.players[gkDot.playerId] : undefined;
  const clubId = pen.team === 'home' ? live.homeClubId : live.awayClubId;
  const club = state.clubs[clubId];
  const defClub = state.clubs[pen.team === 'home' ? live.awayClubId : live.homeClubId];

  const outcome = computePenaltyOutcome(takerPlayer, gkPlayer, takerDot?.condition ?? 85);
  const targetCornerY = Math.random() > 0.5 ? 43.8 + Math.random() * 2.2 : 54 + Math.random() * 2.2;
  const goalY =
    outcome === 'missed'
      ? Math.random() > 0.5
        ? 36 + Math.random() * 4
        : 60 + Math.random() * 4
      : targetCornerY;
  const gkDiveY =
    outcome === 'saved'
      ? goalY
      : outcome === 'scored'
      ? goalY > 50
        ? 45.5
        : 54.5
      : 50 + (Math.random() > 0.5 ? 4 : -4);

  pen.goalY = goalY;
  pen.gkDiveY = gkDiveY;
  pen.status = outcome;
  pen.timer = 3;

  const spotX = pen.team === 'home' ? 89.5 : 10.5;
  const goalLineX =
    outcome === 'scored'
      ? pen.team === 'home'
        ? 102.2
        : -2.2
      : outcome === 'missed'
      ? pen.team === 'home'
        ? 101.8
        : -1.8
      : pen.team === 'home'
      ? 96.0
      : 4.0;
  setBallAction(live, {
    type: outcome === 'scored' ? 'goal' : 'penalty',
    fromX: spotX,
    fromY: 50,
    toX: goalLineX,
    toY: goalY,
    speed: 0.085,
    isAir: true,
    arcHeight: 10,
    isGoalNet: outcome === 'scored',
    team: pen.team,
    label: outcome === 'scored' ? 'GOL DE PÊNALTI!' : outcome === 'saved' ? 'DEFENDEU!' : 'PRA FORA!',
  });

  if (gkDot) gkDot.targetY = gkDiveY;

  if (pen.team === 'home') {
    live.stats.homeShots += 1;
    live.stats.homeXg = Number((live.stats.homeXg + 0.79).toFixed(2));
    if (outcome !== 'missed') live.stats.homeOnTarget += 1;
  } else {
    live.stats.awayShots += 1;
    live.stats.awayXg = Number((live.stats.awayXg + 0.79).toFixed(2));
    if (outcome !== 'missed') live.stats.awayOnTarget += 1;
  }

  if (outcome === 'scored') {
    if (pen.team === 'home') {
      live.homeGoals += 1;
      live.homeMomentum = clamp(live.homeMomentum + 14, -50, 50);
    } else {
      live.awayGoals += 1;
      live.homeMomentum = clamp(live.homeMomentum - 14, -50, 50);
    }
    if (takerDot) takerDot.rating = clamp((takerDot.rating + 0.8) * 10, 50, 100) / 10;
    if (gkDot) gkDot.rating = clamp((gkDot.rating - 0.25) * 10, 50, 100) / 10;
    live.goalFlash = { team: pen.team, scorer: pen.takerName, timer: 4 };
    live.events.unshift({
      minute: pen.minDisplay,
      addedTime: pen.added,
      type: 'penalty_goal',
      teamId: clubId,
      playerId: pen.takerId,
      playerName: pen.takerName,
      text: `GOL DE PÊNALTI! ${pen.takerName} bate com categoria e converte para o ${club?.shortName}!`,
      isHighlight: true,
    });
  } else if (outcome === 'saved') {
    if (pen.team === 'home') live.stats.awaySaves += 1;
    else live.stats.homeSaves += 1;
    if (gkDot) gkDot.rating = clamp((gkDot.rating + 0.65) * 10, 50, 100) / 10;
    if (takerDot) takerDot.rating = clamp((takerDot.rating - 0.5) * 10, 50, 100) / 10;
    live.homeMomentum = clamp(live.homeMomentum + (pen.team === 'home' ? -10 : 10), -50, 50);
    live.events.unshift({
      minute: pen.minDisplay,
      addedTime: pen.added,
      type: 'penalty_miss',
      teamId: clubId,
      playerId: pen.takerId,
      playerName: pen.takerName,
      text: `DEFENDEU ${gkDot?.name.toUpperCase() || 'O GOLEIRO'}! Cobrança de ${pen.takerName} parada pelo goleiro do ${defClub?.shortName}!`,
      isHighlight: true,
    });
  } else {
    if (takerDot) takerDot.rating = clamp((takerDot.rating - 0.5) * 10, 50, 100) / 10;
    live.homeMomentum = clamp(live.homeMomentum + (pen.team === 'home' ? -9 : 9), -50, 50);
    live.events.unshift({
      minute: pen.minDisplay,
      addedTime: pen.added,
      type: 'penalty_miss',
      teamId: clubId,
      playerId: pen.takerId,
      playerName: pen.takerName,
      text: `PERDEU! ${pen.takerName} (${club?.shortName}) manda a cobrança de pênalti na trave/pra fora!`,
      isHighlight: true,
    });
  }

  return outcome;
}

function getFreeKickSkill(player: Player | undefined): number {
  if (!player) return 0.52;
  const sp = player.attributes.setPieces ?? 11;
  const pas = player.attributes.passing ?? 11;
  const fin = player.attributes.finishing ?? 11;
  const vis = player.attributes.vision ?? 11;
  return (sp * 0.48 + fin * 0.22 + pas * 0.16 + vis * 0.14) / 20;
}

function pickFreeKickTakerDot(
  live: LiveMatchState,
  state: SaveState,
  team: 'home' | 'away'
): PitchDot {
  const clubId = team === 'home' ? live.homeClubId : live.awayClubId;
  const designatedId = state.tactics[clubId]?.freeKickTakerId;
  const eligible = live.dots.filter((d) => d.team === team && !d.red && !d.isGK);
  const designated = designatedId ? eligible.find((d) => d.playerId === designatedId) : undefined;
  if (designated) return designated;
  return (
    [...eligible].sort(
      (a, b) => getFreeKickSkill(state.players[b.playerId]) - getFreeKickSkill(state.players[a.playerId])
    )[0] || live.dots[0]
  );
}

/** Positions attacking taker, defensive wall (3-4 players), keeper, and box runners for a direct free kick. */
export function positionForFreeKick(
  live: LiveMatchState,
  team: 'home' | 'away',
  takerId: string,
  spotX: number,
  spotY: number
): void {
  const defTeam: 'home' | 'away' = team === 'home' ? 'away' : 'home';
  const goalX = team === 'home' ? 100 : 0;
  const goalY = 50;
  const dx = goalX - spotX;
  const dy = goalY - spotY;
  const dLen = Math.max(0.1, Math.hypot(dx, dy));
  const ux = dx / dLen;
  const uy = dy / dLen;
  // Perpendicular vector for defensive wall spread
  const px = -uy;
  const py = ux;

  // Wall sits ~9.2% (~9.15m) from ball toward the goal
  const wallCenterX = clamp(spotX + ux * 9.2, 8, 92);
  const wallCenterY = clamp(spotY + uy * 9.2, 14, 86);

  const defField = live.dots
    .filter((d) => d.team === defTeam && !d.isGK && !d.red)
    .sort((a, b) => dist(a.x, a.y, wallCenterX, wallCenterY) - dist(b.x, b.y, wallCenterX, wallCenterY));
  const wallCount = dLen < 24 ? 4 : 3;
  const wallIds = new Set(defField.slice(0, wallCount).map((d) => d.playerId));

  let wallIdx = 0;
  let attIdx = 0;
  let defIdx = 0;

  live.dots.forEach((d) => {
    if (d.red) return;
    if (d.playerId === takerId) {
      const tx = clamp(spotX - ux * 2.8, 6, 94);
      const ty = clamp(spotY - uy * 2.8, 6, 94);
      d.x = tx;
      d.y = ty;
      d.targetX = tx;
      d.targetY = ty;
    } else if (d.isGK && d.team === defTeam) {
      const gx = team === 'home' ? 96.2 : 3.8;
      // Keeper positions slightly opposite the ball side
      const gy = clamp(50 + (spotY < 50 ? 2.6 : -2.6), 44, 56);
      d.x = gx;
      d.y = gy;
      d.targetX = gx;
      d.targetY = gy;
    } else if (d.isGK && d.team === team) {
      const ownX = team === 'home' ? 6 : 94;
      d.targetX = ownX;
      d.targetY = 50;
    } else if (wallIds.has(d.playerId)) {
      const offset = (wallIdx - (wallCount - 1) / 2) * 2.7;
      const wx = clamp(wallCenterX + px * offset, 8, 92);
      const wy = clamp(wallCenterY + py * offset, 12, 88);
      d.x = wx;
      d.y = wy;
      d.targetX = wx;
      d.targetY = wy;
      wallIdx++;
    } else if (d.team === team) {
      // Attackers line up along the edge of the penalty area for rebound / cross
      const boxEdgeX = team === 'home' ? 81 + (attIdx % 3) * 2.4 : 19 - (attIdx % 3) * 2.4;
      const spreadY = clamp(32 + (attIdx % 6) * 7.2, 24, 76);
      d.targetX = clamp(boxEdgeX, 12, 88);
      d.targetY = spreadY;
      attIdx++;
    } else {
      // Remaining defenders mark inside the box
      const defBoxX = team === 'home' ? 88 + (defIdx % 2) * 3 : 12 - (defIdx % 2) * 3;
      const spreadY = clamp(34 + (defIdx % 5) * 7.5, 25, 75);
      d.targetX = clamp(defBoxX, 10, 90);
      d.targetY = spreadY;
      defIdx++;
    }
  });

  live.ballX = spotX;
  live.ballY = spotY;
  live.ballTargetX = spotX;
  live.ballTargetY = spotY;
  live.ballOwnerTeam = team;
  live.ballCarrierId = takerId;
}

export function resolveInMatchFreeKick(
  live: LiveMatchState,
  state: SaveState,
  overrideTakerId?: string,
  chosenStyle?: FreeKickStyle
): 'scored' | 'saved' | 'wall' | 'missed' | null {
  const fk = live.pendingFreeKick;
  if (!fk) return null;

  if (overrideTakerId) {
    const chosen = live.dots.find(
      (d) => d.team === fk.team && !d.red && !d.isGK && d.playerId === overrideTakerId
    );
    if (chosen) {
      fk.takerId = chosen.playerId;
      fk.takerName = chosen.name;
      positionForFreeKick(live, fk.team, chosen.playerId, fk.spotX, fk.spotY);
    }
  }

  const style: FreeKickStyle = chosenStyle || fk.style || 'colocada';
  fk.style = style;

  const takerDot = live.dots.find((d) => d.playerId === fk.takerId);
  const gkDot = fk.gkId
    ? live.dots.find((d) => d.playerId === fk.gkId)
    : live.dots.find((d) => d.team !== fk.team && d.isGK);
  const takerPlayer = state.players[fk.takerId];
  const gkPlayer = gkDot ? state.players[gkDot.playerId] : undefined;
  const clubId = fk.team === 'home' ? live.homeClubId : live.awayClubId;
  const club = state.clubs[clubId];
  const defClub = state.clubs[fk.team === 'home' ? live.awayClubId : live.homeClubId];

  const skill = getFreeKickSkill(takerPlayer);
  const gkSkill = getGkPenaltySkill(gkPlayer);
  const distFactor = clamp(1 - (fk.distanceMeters - 18) * 0.025, 0.45, 1.15);

  const styleBonus =
    style === 'colocada' ? 0.035 : style === 'forte' ? 0.01 : -0.005;
  const goalChance = clamp(
    (0.11 + (skill - gkSkill * 0.55) * 0.24 * distFactor + styleBonus) * 100,
    7,
    34
  ) / 100;
  const wallChance = style === 'baixa' ? 0.22 : style === 'forte' ? 0.30 : 0.20;
  const saveChance = style === 'forte' ? 0.24 : 0.30;

  const roll = Math.random();
  const outcome: 'scored' | 'saved' | 'wall' | 'missed' =
    roll < goalChance
      ? 'scored'
      : roll < goalChance + wallChance
      ? 'wall'
      : roll < goalChance + wallChance + saveChance
      ? 'saved'
      : 'missed';

  // Pick realistic corner & curve around wall
  const nearPostY = fk.spotY < 50 ? 44.2 : 55.8;
  const farPostY = fk.spotY < 50 ? 55.4 : 44.6;
  const targetCornerY = style === 'colocada' ? nearPostY : Math.random() > 0.45 ? farPostY : nearPostY;
  const goalY =
    outcome === 'missed'
      ? Math.random() > 0.5
        ? 33 + Math.random() * 6
        : 61 + Math.random() * 6
      : targetCornerY;

  const curveSign = fk.spotY < 50 ? -1 : 1;
  const curve =
    style === 'colocada' ? curveSign * 9.5 : style === 'forte' ? curveSign * 4.5 : -curveSign * 2.5;

  // Wall deflection coordinates
  const goalX = fk.team === 'home' ? 100 : 0;
  const dx = goalX - fk.spotX;
  const dy = 50 - fk.spotY;
  const dLen = Math.max(0.1, Math.hypot(dx, dy));
  const wallX = clamp(fk.spotX + (dx / dLen) * 9.2, 8, 92);
  const wallY = clamp(fk.spotY + (dy / dLen) * 9.2, 12, 88);

  const toX =
    outcome === 'wall'
      ? wallX
      : outcome === 'saved'
      ? fk.team === 'home'
        ? 95.8
        : 4.2
      : outcome === 'scored'
      ? fk.team === 'home'
        ? 102.2
        : -2.2
      : fk.team === 'home'
      ? 101.8
      : -1.8;
  const toY = outcome === 'wall' ? wallY : goalY;

  const gkDiveY =
    outcome === 'saved'
      ? goalY
      : outcome === 'scored'
      ? goalY > 50
        ? 46
        : 54
      : 50;
  if (gkDot && outcome !== 'wall') gkDot.targetY = gkDiveY;

  fk.status = outcome;
  fk.targetY = toY;
  fk.gkDiveY = gkDiveY;
  fk.timer = 3;

  setBallAction(live, {
    type: outcome === 'scored' ? 'goal' : 'free_kick',
    fromX: fk.spotX,
    fromY: fk.spotY,
    toX,
    toY,
    speed: style === 'forte' ? 0.08 : 0.058,
    isAir: style !== 'baixa',
    curve,
    arcHeight: style === 'colocada' ? 26 : style === 'forte' ? 16 : 6,
    isGoalNet: outcome === 'scored',
    team: fk.team,
    label:
      outcome === 'scored'
        ? 'GOLAÇO DE FALTA!'
        : outcome === 'saved'
        ? 'DEFENDEU!'
        : outcome === 'wall'
        ? 'NA BARREIRA!'
        : 'PRA FORA!',
  });

  if (fk.team === 'home') {
    live.stats.homeShots += 1;
    live.stats.homeXg = Number((live.stats.homeXg + 0.09).toFixed(2));
    if (outcome === 'scored' || outcome === 'saved') live.stats.homeOnTarget += 1;
  } else {
    live.stats.awayShots += 1;
    live.stats.awayXg = Number((live.stats.awayXg + 0.09).toFixed(2));
    if (outcome === 'scored' || outcome === 'saved') live.stats.awayOnTarget += 1;
  }

  if (outcome === 'scored') {
    if (fk.team === 'home') {
      live.homeGoals += 1;
      live.homeMomentum = clamp(live.homeMomentum + 15, -50, 50);
    } else {
      live.awayGoals += 1;
      live.homeMomentum = clamp(live.homeMomentum - 15, -50, 50);
    }
    if (takerDot) takerDot.rating = clamp((takerDot.rating + 1.0) * 10, 50, 100) / 10;
    if (gkDot) gkDot.rating = clamp((gkDot.rating - 0.3) * 10, 50, 100) / 10;
    live.goalFlash = { team: fk.team, scorer: fk.takerName, timer: 4 };
    live.events.unshift({
      minute: fk.minDisplay,
      addedTime: fk.added,
      type: 'goal',
      teamId: clubId,
      playerId: fk.takerId,
      playerName: fk.takerName,
      text: `GOLAÇO DE FALTA! ${fk.takerName} (${club?.shortName}) manda uma pintura ${
        style === 'colocada' ? 'com efeito por cima da barreira' : style === 'forte' ? 'no ângulo' : 'rasteira no cantinho'
      } de ${fk.distanceMeters}m!`,
      isHighlight: true,
    });
  } else if (outcome === 'saved') {
    if (fk.team === 'home') live.stats.awaySaves += 1;
    else live.stats.homeSaves += 1;
    if (gkDot) gkDot.rating = clamp((gkDot.rating + 0.5) * 10, 50, 100) / 10;
    live.events.unshift({
      minute: fk.minDisplay,
      addedTime: fk.added,
      type: 'shot_saved',
      teamId: clubId,
      playerName: fk.takerName,
      text: `MILAGRE DE ${gkDot?.name.toUpperCase() || 'GOLEIRO'}! Buscou no ângulo a falta de ${fk.takerName} (${fk.distanceMeters}m)!`,
      isHighlight: true,
    });
  } else if (outcome === 'wall') {
    live.events.unshift({
      minute: fk.minDisplay,
      addedTime: fk.added,
      type: 'free_kick',
      teamId: clubId,
      playerName: fk.takerName,
      text: `A cobrança de falta de ${fk.takerName} (${club?.shortName}) explode na barreira do ${defClub?.shortName}!`,
    });
  } else {
    live.events.unshift({
      minute: fk.minDisplay,
      addedTime: fk.added,
      type: 'shot_miss',
      teamId: clubId,
      playerName: fk.takerName,
      text: `UUUH! ${fk.takerName} bate falta de ${fk.distanceMeters}m com perigo, mas a bola passa raspando a trave!`,
    });
  }

  return outcome;
}

function pickCornerTakerDot(
  live: LiveMatchState,
  state: SaveState,
  team: 'home' | 'away'
): PitchDot {
  const clubId = team === 'home' ? live.homeClubId : live.awayClubId;
  const designatedId = state.tactics[clubId]?.cornerTakerId;
  const eligible = live.dots.filter((d) => d.team === team && !d.red && !d.isGK);
  const designated = designatedId ? eligible.find((d) => d.playerId === designatedId) : undefined;
  if (designated) return designated;
  return (
    [...eligible].sort((a, b) => {
      const pa = state.players[a.playerId];
      const pb = state.players[b.playerId];
      const sa = (pa?.attributes.crossing ?? 10) * 0.5 + (pa?.attributes.setPieces ?? 10) * 0.5;
      const sb = (pb?.attributes.crossing ?? 10) * 0.5 + (pb?.attributes.setPieces ?? 10) * 0.5;
      return sb - sa;
    })[0] || live.dots[0]
  );
}

/** Crowds the penalty area realistically for an attacking corner kick. */
export function positionForCorner(
  live: LiveMatchState,
  team: 'home' | 'away',
  takerId: string,
  cornerX: number,
  cornerY: number
): void {
  const defTeam: 'home' | 'away' = team === 'home' ? 'away' : 'home';
  const boxCenterX = team === 'home' ? 91.5 : 8.5;
  let attIdx = 0;
  let defIdx = 0;

  live.dots.forEach((d) => {
    if (d.red) return;
    if (d.playerId === takerId) {
      d.x = cornerX;
      d.y = cornerY;
      d.targetX = cornerX;
      d.targetY = cornerY;
    } else if (d.isGK && d.team === defTeam) {
      const gx = team === 'home' ? 96.4 : 3.6;
      const gy = cornerY < 50 ? 46.5 : 53.5;
      d.targetX = gx;
      d.targetY = gy;
    } else if (d.isGK && d.team === team) {
      d.targetX = team === 'home' ? 6 : 94;
      d.targetY = 50;
    } else if (d.team === team) {
      if (attIdx < 5) {
        // 5 attackers attacking the near post, penalty spot, and far post
        const slotsX = [boxCenterX + (team === 'home' ? 1.5 : -1.5), boxCenterX - (team === 'home' ? 2.5 : -2.5), boxCenterX, boxCenterX - (team === 'home' ? 1 : -1), boxCenterX - (team === 'home' ? 4 : -4)];
        const slotsY = [38, 46, 54, 61, 49];
        d.targetX = clamp(slotsX[attIdx], 8, 92);
        d.targetY = clamp(slotsY[attIdx], 20, 80);
      } else if (attIdx < 7) {
        // Edge of the box for second-ball rebound
        d.targetX = clamp(team === 'home' ? 76 + (attIdx - 5) * 3 : 24 - (attIdx - 5) * 3, 18, 82);
        d.targetY = attIdx === 5 ? 36 : 64;
      } else {
        // Stay back near halfway line to stop counters
        d.targetX = team === 'home' ? 50 : 50;
        d.targetY = attIdx === 7 ? 38 : 62;
      }
      attIdx++;
    } else {
      if (defIdx < 7) {
        // Zonal + man-marking inside the box
        const offsetsY = [36, 42, 47, 52, 57, 63, 49];
        d.targetX = clamp(boxCenterX + (team === 'home' ? 2.2 - (defIdx % 3) * 2.1 : -2.2 + (defIdx % 3) * 2.1), 6, 94);
        d.targetY = offsetsY[defIdx];
      } else {
        // Outlet strikers ready for counter-attack
        d.targetX = team === 'home' ? 58 + (defIdx - 7) * 5 : 42 - (defIdx - 7) * 5;
        d.targetY = defIdx % 2 === 0 ? 32 : 68;
      }
      defIdx++;
    }
  });
}

function makeGoalKickAction(
  live: LiveMatchState,
  defTeam: 'home' | 'away'
): Omit<BallActionVisual, 'progress'> {
  const gk = live.dots.find((d) => d.team === defTeam && d.isGK);
  const receiver = pickRandomFieldDot(live.dots, defTeam, false, gk?.playerId);
  const fromX = defTeam === 'home' ? 5.5 : 94.5;
  const fromY = Math.random() < 0.5 ? 43 : 57;
  const toX = clamp(defTeam === 'home' ? 26 + Math.random() * 24 : 74 - Math.random() * 24, 16, 84);
  const toY = clamp(receiver.baseY + (Math.random() - 0.5) * 20, 14, 86);
  if (defTeam === 'home') live.stats.homeGoalKicks = (live.stats.homeGoalKicks || 0) + 1;
  else live.stats.awayGoalKicks = (live.stats.awayGoalKicks || 0) + 1;
  return {
    type: 'goal_kick',
    fromX,
    fromY,
    toX,
    toY,
    speed: 0.052,
    isAir: true,
    arcHeight: 20,
    team: defTeam,
    label: 'TIRO DE META',
  };
}

function finalizeOwnGoal(
  live: LiveMatchState,
  state: SaveState,
  benefitingTeam: 'home' | 'away',
  unluckyDot: PitchDot,
  minDisplay: number,
  added: number | undefined
): void {
  const attClubId = benefitingTeam === 'home' ? live.homeClubId : live.awayClubId;
  const defClubId = benefitingTeam === 'home' ? live.awayClubId : live.homeClubId;
  const attClub = state.clubs[attClubId];
  const defClub = state.clubs[defClubId];
  const gkDot = live.dots.find((d) => d.team !== benefitingTeam && d.isGK);

  if (benefitingTeam === 'home') {
    live.homeGoals += 1;
    live.homeMomentum = clamp(live.homeMomentum + 12, -50, 50);
  } else {
    live.awayGoals += 1;
    live.homeMomentum = clamp(live.homeMomentum - 12, -50, 50);
  }
  unluckyDot.rating = clamp((unluckyDot.rating - 0.7) * 10, 50, 100) / 10;
  if (gkDot) gkDot.rating = clamp((gkDot.rating - 0.15) * 10, 50, 100) / 10;

  live.goalFlash = { team: benefitingTeam, scorer: `${unluckyDot.name} (GC)`, timer: 4 };
  live.events.unshift({
    minute: minDisplay,
    addedTime: added,
    type: 'own_goal',
    teamId: attClubId,
    playerId: unluckyDot.playerId,
    playerName: unluckyDot.name,
    text: `GOL CONTRA!! Infelicidade de ${unluckyDot.name} (${defClub?.shortName}) tentando cortar e mandando contra o próprio patrimônio! Gol do ${attClub?.shortName}!`,
    isHighlight: true,
  });
  live.ballTargetX = 50;
  live.ballTargetY = 50;
}

function executeCornerSequence(
  live: LiveMatchState,
  state: SaveState,
  attTeam: 'home' | 'away',
  defTeam: 'home' | 'away',
  minDisplay: number,
  added: number | undefined
): { scored: 'home' | 'away' | null; outcome: 'goal' | 'own_goal' | 'save' | 'woodwork' | 'miss' | 'cleared' } {
  const attClubId = attTeam === 'home' ? live.homeClubId : live.awayClubId;
  const defClubId = attTeam === 'home' ? live.awayClubId : live.homeClubId;
  const attClub = state.clubs[attClubId];
  const defClub = state.clubs[defClubId];

  if (attTeam === 'home') live.stats.homeCorners += 1;
  else live.stats.awayCorners += 1;

  const takerDot = pickCornerTakerDot(live, state, attTeam);
  const targetDot = pickRandomFieldDot(live.dots, attTeam, true, takerDot.playerId);
  const defenderDot = pickRandomFieldDot(live.dots, defTeam, false);
  const gkDot = live.dots.find((d) => d.team === defTeam && d.isGK);

  const isTop = Math.random() < 0.5;
  const cornerX = attTeam === 'home' ? 98.4 : 1.6;
  const cornerY = isTop ? 2.6 : 97.4;
  const boxX = attTeam === 'home' ? 91.5 : 8.5;
  const boxY = 44 + Math.random() * 12;

  positionForCorner(live, attTeam, takerDot.playerId, cornerX, cornerY);
  targetDot.targetX = boxX;
  targetDot.targetY = boxY;
  defenderDot.targetX = boxX + (attTeam === 'home' ? 1.5 : -1.5);
  defenderDot.targetY = boxY;
  live.cornerFlash = { team: attTeam, cornerX, cornerY, takerName: takerDot.name, timer: 3 };

  const takerPlayer = state.players[takerDot.playerId];
  const headerPlayer = state.players[targetDot.playerId];
  const deliveryBonus = ((takerPlayer?.attributes.crossing ?? 11) + (takerPlayer?.attributes.setPieces ?? 11)) / 40;
  const headBonus = ((headerPlayer?.attributes.heading ?? 11) + (headerPlayer?.attributes.jumping ?? 11)) / 40;

  const curve = isTop ? (attTeam === 'home' ? -10 : 10) : (attTeam === 'home' ? 10 : -10);
  const cornerKickAction: Omit<BallActionVisual, 'progress'> = {
    type: 'corner',
    fromX: cornerX,
    fromY: cornerY,
    toX: boxX,
    toY: boxY,
    speed: 0.056,
    isAir: true,
    arcHeight: 26,
    curve,
    team: attTeam,
    label: 'ESCANTEIO',
  };

  const roll = Math.random();
  const goalThresh = 0.038 + deliveryBonus * 0.015 + headBonus * 0.015;

  if (roll < goalThresh) {
    // Goal from corner kick (header or rare Olympic goal!)
    const isOlympic = Math.random() < 0.08;
    const netX = attTeam === 'home' ? 102.2 : -2.2;
    const netY = 45 + Math.random() * 10;
    if (attTeam === 'home') {
      live.stats.homeShots += 1;
      live.stats.homeOnTarget += 1;
      live.stats.homeXg = Number((live.stats.homeXg + 0.16).toFixed(2));
    } else {
      live.stats.awayShots += 1;
      live.stats.awayOnTarget += 1;
      live.stats.awayXg = Number((live.stats.awayXg + 0.16).toFixed(2));
    }

    if (isOlympic) {
      setBallAction(live, {
        ...cornerKickAction,
        type: 'goal',
        toX: netX,
        toY: netY,
        isGoalNet: true,
        label: 'GOL OLÍMPICO!',
      });
      finalizeGoal(live, state, attTeam, takerDot.playerId, takerDot.name, undefined, gkDot?.playerId, minDisplay, added, false);
      if (live.events[0]?.type === 'goal') {
        live.events[0].text = `GOL OLÍMPICO HISTÓRICO!! ${takerDot.name} (${attClub?.shortName}) cobra escanteio com curva absurda direto para dentro do gol!`;
      }
    } else {
      setBallAction(live, cornerKickAction, [
        {
          type: 'goal',
          fromX: boxX,
          fromY: boxY,
          toX: netX,
          toY: netY,
          speed: 0.088,
          isAir: true,
          arcHeight: 12,
          isGoalNet: true,
          team: attTeam,
          label: 'GOL DE CABEÇA!',
        },
      ]);
      finalizeGoal(live, state, attTeam, targetDot.playerId, targetDot.name, takerDot.name, gkDot?.playerId, minDisplay, added, false);
      if (live.events[0]?.type === 'goal') {
        live.events[0].text = `GOL DE ESCANTEIO! ${takerDot.name} cobra na medida e ${targetDot.name} sobe mais que todo mundo para cabecear no fundo da rede do ${defClub?.shortName}!`;
      }
    }
    return { scored: attTeam, outcome: 'goal' };
  }

  if (roll < goalThresh + 0.0045) {
    // Own goal deflection from chaotic corner kick!
    const netX = attTeam === 'home' ? 102.2 : -2.2;
    setBallAction(live, cornerKickAction, [
      {
        type: 'goal',
        fromX: boxX,
        fromY: boxY,
        toX: netX,
        toY: 46 + Math.random() * 8,
        speed: 0.088,
        isAir: true,
        arcHeight: 10,
        isGoalNet: true,
        team: attTeam,
        label: 'GOL CONTRA!',
      },
    ]);
    finalizeOwnGoal(live, state, attTeam, defenderDot, minDisplay, added);
    return { scored: attTeam, outcome: 'own_goal' };
  }

  if (roll < goalThresh + 0.25) {
    // Saved header from corner
    if (attTeam === 'home') {
      live.stats.homeShots += 1;
      live.stats.homeOnTarget += 1;
      live.stats.awaySaves += 1;
      live.stats.homeXg = Number((live.stats.homeXg + 0.12).toFixed(2));
    } else {
      live.stats.awayShots += 1;
      live.stats.awayOnTarget += 1;
      live.stats.homeSaves += 1;
      live.stats.awayXg = Number((live.stats.awayXg + 0.12).toFixed(2));
    }
    if (gkDot) gkDot.rating = clamp((gkDot.rating + 0.35) * 10, 50, 100) / 10;
    setBallAction(live, cornerKickAction, [
      {
        type: 'save',
        fromX: boxX,
        fromY: boxY,
        toX: attTeam === 'home' ? 95.5 : 4.5,
        toY: boxY + (Math.random() > 0.5 ? 4 : -4),
        speed: 0.095,
        isAir: true,
        arcHeight: 12,
        team: attTeam,
        label: 'DEFESA!',
      },
    ]);
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'shot_saved',
      teamId: attClubId,
      playerName: targetDot.name,
      text: `ESCANTEIO PERIGOSO! ${takerDot.name} cruza na cabeça de ${targetDot.name}, mas ${gkDot?.name || 'o goleiro'} voa no canto e salva o ${defClub?.shortName}!`,
      isHighlight: true,
    });
    return { scored: null, outcome: 'save' };
  }

  if (roll < goalThresh + 0.32) {
    // Header hits the woodwork!
    const postY = Math.random() > 0.5 ? 42.4 : 57.6;
    if (attTeam === 'home') {
      live.stats.homeShots += 1;
      live.stats.homeWoodwork = (live.stats.homeWoodwork || 0) + 1;
      live.stats.homeXg = Number((live.stats.homeXg + 0.13).toFixed(2));
    } else {
      live.stats.awayShots += 1;
      live.stats.awayWoodwork = (live.stats.awayWoodwork || 0) + 1;
      live.stats.awayXg = Number((live.stats.awayXg + 0.13).toFixed(2));
    }
    setBallAction(live, cornerKickAction, [
      {
        type: 'woodwork',
        fromX: boxX,
        fromY: boxY,
        toX: attTeam === 'home' ? 99.6 : 0.4,
        toY: postY,
        speed: 0.09,
        isAir: true,
        arcHeight: 14,
        team: attTeam,
        label: 'NA TRAVE!',
      },
    ]);
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'woodwork',
      teamId: attClubId,
      playerName: targetDot.name,
      text: `NA TRAVE!! Após escanteio de ${takerDot.name}, a cabeçada de ${targetDot.name} explode no poste do ${defClub?.shortName}!`,
      isHighlight: true,
    });
    return { scored: null, outcome: 'woodwork' };
  }

  if (roll < goalThresh + 0.55) {
    // Header misses wide -> Goal kick restart!
    if (attTeam === 'home') {
      live.stats.homeShots += 1;
      live.stats.homeXg = Number((live.stats.homeXg + 0.08).toFixed(2));
    } else {
      live.stats.awayShots += 1;
      live.stats.awayXg = Number((live.stats.awayXg + 0.08).toFixed(2));
    }
    const goalKick = makeGoalKickAction(live, defTeam);
    setBallAction(live, cornerKickAction, [
      {
        type: 'header',
        fromX: boxX,
        fromY: boxY,
        toX: attTeam === 'home' ? 99.5 : 0.5,
        toY: Math.random() > 0.5 ? 34 : 66,
        speed: 0.092,
        isAir: true,
        arcHeight: 11,
        team: attTeam,
        label: 'CABEÇADA',
      },
      goalKick,
    ]);
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'corner',
      teamId: attClubId,
      playerName: targetDot.name,
      text: `Escanteio de ${takerDot.name}: ${targetDot.name} raspa de cabeça por cima do travessão! Tiro de meta para o ${defClub?.shortName}.`,
    });
    live.ballOwnerTeam = defTeam;
    live.ballCarrierId = gkDot?.playerId || null;
    return { scored: null, outcome: 'miss' };
  }

  // Defense clears the corner away
  const clearToX = clamp(attTeam === 'home' ? 62 + Math.random() * 14 : 38 - Math.random() * 14, 22, 78);
  const clearToY = clamp(24 + Math.random() * 52, 16, 84);
  setBallAction(live, cornerKickAction, [
    {
      type: 'clearance',
      fromX: boxX,
      fromY: boxY,
      toX: clearToX,
      toY: clearToY,
      speed: 0.072,
      isAir: true,
      arcHeight: 18,
      team: defTeam,
      label: 'AFASTA A ZAGA!',
    },
  ]);
  if (defTeam === 'home') live.stats.homeTackles = (live.stats.homeTackles || 0) + 1;
  else live.stats.awayTackles = (live.stats.awayTackles || 0) + 1;
  live.events.unshift({
    minute: minDisplay,
    addedTime: added,
    type: 'corner',
    teamId: attClubId,
    text: `Escanteio cobrado por ${takerDot.name}, mas ${defenderDot.name} sobe firme e afasta o perigo da área do ${defClub?.shortName}!`,
  });
  live.ballOwnerTeam = defTeam;
  live.ballCarrierId = defenderDot.playerId;
  return { scored: null, outcome: 'cleared' };
}

function buildShootoutOrder(live: LiveMatchState, state: SaveState, team: 'home' | 'away'): string[] {
  const clubId = team === 'home' ? live.homeClubId : live.awayClubId;
  const designatedId = state.tactics[clubId]?.penaltyTakerId;
  const active = live.dots.filter((d) => d.team === team && !d.red);
  const outfield = active
    .filter((d) => !d.isGK)
    .sort((a, b) => {
      if (a.playerId === designatedId) return -1;
      if (b.playerId === designatedId) return 1;
      return getPenaltySkill(state.players[b.playerId]) - getPenaltySkill(state.players[a.playerId]);
    });
  const gks = active.filter((d) => d.isGK);
  return [...outfield, ...gks].map((d) => d.playerId);
}

function positionForShootout(live: LiveMatchState, takerId: string, shooterTeam: 'home' | 'away'): void {
  const defTeam: 'home' | 'away' = shooterTeam === 'home' ? 'away' : 'home';
  const defGk = live.dots.find((d) => d.team === defTeam && d.isGK) || live.dots.find((d) => d.team === defTeam && !d.red);
  let waitIdx = 0;

  live.dots.forEach((d) => {
    if (d.red) return;
    if (d.playerId === takerId) {
      d.x = 86.2;
      d.y = 50;
      d.targetX = 86.2;
      d.targetY = 50;
    } else if (defGk && d.playerId === defGk.playerId) {
      d.x = 96.4;
      d.y = 50;
      d.targetX = 96.4;
      d.targetY = 50;
    } else {
      const col = waitIdx < 10 ? 45.5 : 53.5;
      const row = waitIdx % 10;
      const py = clamp(24 + row * 5.8, 22, 78);
      d.x = col;
      d.y = py;
      d.targetX = col;
      d.targetY = py;
      waitIdx++;
    }
  });

  live.ballX = 89.5;
  live.ballY = 50;
  live.ballTargetX = 89.5;
  live.ballTargetY = 50;
  live.ballOwnerTeam = shooterTeam;
  live.ballCarrierId = takerId;
}

export function initPenaltyShootout(live: LiveMatchState, state: SaveState): PenaltyShootoutState {
  const homeOrder = buildShootoutOrder(live, state, 'home');
  const awayOrder = buildShootoutOrder(live, state, 'away');
  const firstTeam: 'home' | 'away' = Math.random() < 0.5 ? 'home' : 'away';
  const firstTakerId = (firstTeam === 'home' ? homeOrder : awayOrder)[0] || '';

  const shootout: PenaltyShootoutState = {
    homeOrder,
    awayOrder,
    kicks: [],
    homeScore: 0,
    awayScore: 0,
    homeTaken: 0,
    awayTaken: 0,
    nextTeam: firstTeam,
    firstTeam,
    round: 1,
    isSuddenDeath: false,
    winner: null,
    lastKick: null,
    animatingKick: null,
  };

  live.penaltyShootout = shootout;
  live.phase = 'penalties';
  live.ballAction = null;
  live.ballActionLabel = 'PÊNALTIS';
  live.pendingPenalty = null;
  live.varReview = null;
  live.pendingVarGoal = null;
  live.offsideFlash = null;
  if (firstTakerId) positionForShootout(live, firstTakerId, firstTeam);

  const firstClub = state.clubs[firstTeam === 'home' ? live.homeClubId : live.awayClubId];
  live.events.unshift({
    minute: 120,
    type: 'penalties',
    text: `DISPUTA DE PÊNALTIS! Empate mantido após a prorrogação (${live.homeGoals} × ${live.awayGoals}). O ${firstClub?.shortName} abre as cobranças!`,
    isHighlight: true,
  });

  return shootout;
}

export function swapShootoutOrder(
  live: LiveMatchState,
  team: 'home' | 'away',
  idxA: number,
  idxB: number
): boolean {
  const so = live.penaltyShootout;
  if (!so || so.winner) return false;
  const order = team === 'home' ? so.homeOrder : so.awayOrder;
  const taken = team === 'home' ? so.homeTaken : so.awayTaken;
  if (idxA < taken || idxB < taken || idxA >= order.length || idxB >= order.length) return false;
  const tmp = order[idxA];
  order[idxA] = order[idxB];
  order[idxB] = tmp;
  if (so.nextTeam === team && (idxA === taken || idxB === taken)) {
    const newNextId = order[taken];
    if (newNextId) positionForShootout(live, newNextId, team);
  }
  return true;
}

export function takeNextShootoutKick(
  live: LiveMatchState,
  state: SaveState
): { record: PenaltyKickRecord; winner: 'home' | 'away' | null; finished: boolean } | null {
  const so = live.penaltyShootout;
  if (!so || so.winner) return null;

  const team = so.nextTeam;
  const order = team === 'home' ? so.homeOrder : so.awayOrder;
  const taken = team === 'home' ? so.homeTaken : so.awayTaken;
  const takerId = order[taken % Math.max(1, order.length)];
  const takerDot = live.dots.find((d) => d.playerId === takerId);
  const takerPlayer = state.players[takerId];
  const defTeam: 'home' | 'away' = team === 'home' ? 'away' : 'home';
  const gkDot = live.dots.find((d) => d.team === defTeam && d.isGK) || live.dots.find((d) => d.team === defTeam && !d.red);
  const gkPlayer = gkDot ? state.players[gkDot.playerId] : undefined;
  const club = state.clubs[team === 'home' ? live.homeClubId : live.awayClubId];

  positionForShootout(live, takerId, team);
  const outcome = computePenaltyOutcome(takerPlayer, gkPlayer, takerDot?.condition ?? 75);

  const cornerY = Math.random() > 0.5 ? 43.8 + Math.random() * 2.2 : 54 + Math.random() * 2.2;
  const goalY =
    outcome === 'missed'
      ? Math.random() > 0.5
        ? 36 + Math.random() * 4
        : 60 + Math.random() * 4
      : cornerY;
  const gkDiveY =
    outcome === 'saved'
      ? goalY
      : goalY > 50
      ? 45.2
      : 54.8;

  if (gkDot) gkDot.targetY = gkDiveY;
  setBallAction(live, {
    type: outcome === 'scored' ? 'goal' : 'penalty',
    fromX: 89.5,
    fromY: 50,
    toX: outcome === 'saved' ? 96.0 : outcome === 'scored' ? 102.2 : 101.8,
    toY: goalY,
    speed: 0.088,
    isAir: true,
    arcHeight: 10,
    isGoalNet: outcome === 'scored',
    team,
    label: outcome === 'scored' ? 'CONVERTEU!' : outcome === 'saved' ? 'DEFENDEU!' : 'PRA FORA!',
  });

  const kickRound = taken + 1;
  const record: PenaltyKickRecord = {
    round: kickRound,
    team,
    takerId,
    takerName: takerDot?.name || takerPlayer?.name || 'Cobrador',
    outcome,
  };

  so.kicks.push(record);
  so.lastKick = record;
  so.animatingKick = {
    team,
    takerName: record.takerName,
    outcome,
    goalY,
    gkDiveY,
    timer: 3,
  };

  if (team === 'home') {
    so.homeTaken += 1;
    if (outcome === 'scored') so.homeScore += 1;
  } else {
    so.awayTaken += 1;
    if (outcome === 'scored') so.awayScore += 1;
  }

  const labelRes =
    outcome === 'scored'
      ? 'converteu com firmeza!'
      : outcome === 'saved'
      ? `parou na defesa de ${gkDot?.name || 'o goleiro'}!`
      : 'mandou para fora / na trave!';

  live.events.unshift({
    minute: 120,
    type: outcome === 'scored' ? 'penalty_goal' : 'penalty_miss',
    teamId: club?.id,
    playerName: record.takerName,
    text: `Pênalti #${kickRound} (${club?.shortName}): ${record.takerName} ${labelRes} [${so.homeScore}–${so.awayScore}]`,
    isHighlight: true,
  });

  // Check FIFA early-clinch / sudden-death winner
  let winner: 'home' | 'away' | null = null;
  if (so.homeTaken <= 5 && so.awayTaken <= 5) {
    const homeRemaining = 5 - so.homeTaken;
    const awayRemaining = 5 - so.awayTaken;
    if (so.homeScore > so.awayScore + awayRemaining) winner = 'home';
    else if (so.awayScore > so.homeScore + homeRemaining) winner = 'away';
    else if (so.homeTaken === 5 && so.awayTaken === 5 && so.homeScore === so.awayScore) {
      so.isSuddenDeath = true;
    }
  } else if (so.homeTaken === so.awayTaken) {
    so.isSuddenDeath = true;
    if (so.homeScore > so.awayScore) winner = 'home';
    else if (so.awayScore > so.homeScore) winner = 'away';
  }

  so.round = Math.max(so.homeTaken, so.awayTaken) + (so.homeTaken === so.awayTaken ? 1 : 0);

  if (winner) {
    so.winner = winner;
    live.phase = 'fulltime';
    live.ballActionLabel = 'FIM NOS PÊNALTIS';
    const wClub = state.clubs[winner === 'home' ? live.homeClubId : live.awayClubId];
    live.events.unshift({
      minute: 120,
      type: 'fulltime',
      teamId: wClub?.id,
      text: `FIM DE JOGO NOS PÊNALTIS! ${wClub?.shortName} vence por ${so.homeScore} × ${so.awayScore} nas cobranças e avança!`,
      isHighlight: true,
    });
    return { record, winner, finished: true };
  }

  so.nextTeam = team === 'home' ? 'away' : 'home';
  const nextOrder = so.nextTeam === 'home' ? so.homeOrder : so.awayOrder;
  const nextTaken = so.nextTeam === 'home' ? so.homeTaken : so.awayTaken;
  const nextTakerId = nextOrder[nextTaken % Math.max(1, nextOrder.length)];
  if (nextTakerId) positionForShootout(live, nextTakerId, so.nextTeam);

  return { record, winner: null, finished: false };
}

export function simulateRemainingShootout(live: LiveMatchState, state: SaveState): void {
  if (!live.penaltyShootout) initPenaltyShootout(live, state);
  let guard = 0;
  while (live.penaltyShootout && !live.penaltyShootout.winner && guard < 40) {
    guard++;
    takeNextShootoutKick(live, state);
  }
}

/**
 * Advances live match by 1 simulated minute and mutates pitch targets, ball actions, offsides, VAR, penalties & extra time.
 */
export function tickLiveMatch(
  live: LiveMatchState,
  state: SaveState
): {
  scored: 'home' | 'away' | null;
  finished: boolean;
  halfTime: boolean;
  varEvent?: 'checking' | 'confirmed' | 'cancelled' | null;
  penaltyEvent?: 'awarded' | 'scored' | 'saved' | 'missed' | null;
  freeKickEvent?: 'awarded' | 'scored' | 'saved' | 'wall' | 'missed' | null;
  injuryEvent?: { team: 'home' | 'away'; playerName: string } | null;
  throwInEvent?: boolean;
  shotMissEvent?: boolean;
  saveEvent?: boolean;
  woodworkEvent?: boolean;
  tackleEvent?: boolean;
  cornerEvent?: boolean;
  goalKickEvent?: boolean;
  offsideEvent?: boolean;
  foulWhistleEvent?: boolean;
  foulBooEvent?: boolean;
  kickEvent?: 'soft' | 'hard';
  extraTimeStart?: boolean;
  extraHalfTime?: boolean;
  shootoutStart?: boolean;
  isHighlightMoment?: boolean;
} {
  if (live.phase === 'fulltime' || live.phase === 'penalties') {
    return { scored: null, finished: live.phase === 'fulltime', halfTime: false };
  }
  if (live.phase === 'pre_extra_time' || live.phase === 'extra_halftime') {
    return { scored: null, finished: false, halfTime: false };
  }

  if (live.phase === 'pre') {
    live.phase = 'first_half';
    live.events.unshift({
      minute: 1,
      type: 'kickoff',
      text: `Apita o árbitro! Rola a bola para o primeiro tempo!`,
    });
  }

  // Decay flashes
  if (live.goalFlash) {
    live.goalFlash.timer -= 1;
    if (live.goalFlash.timer <= 0) live.goalFlash = null;
  }
  if (live.offsideFlash) {
    live.offsideFlash.timer -= 1;
    if (live.offsideFlash.timer <= 0) live.offsideFlash = null;
  }
  if (live.cornerFlash) {
    live.cornerFlash.timer -= 1;
    if (live.cornerFlash.timer <= 0) live.cornerFlash = null;
  }

  // Handle active VAR review pause (before incrementing minute normally)
  if (live.varReview) {
    live.varReview.timer -= 1;
    if (live.varReview.decision === 'checking' && live.varReview.timer <= 0) {
      const pending = live.pendingVarGoal;
      if (pending) {
        if (pending.isValid) {
          live.varReview.decision = 'confirmed';
          live.varReview.timer = 2;
          finalizeGoal(
            live,
            state,
            pending.team,
            pending.scorerId,
            pending.scorerName,
            pending.assistName,
            pending.gkId,
            pending.minDisplay,
            pending.added,
            true
          );
          live.pendingVarGoal = null;
          return { scored: pending.team, finished: false, halfTime: false, varEvent: 'confirmed' };
        } else {
          live.varReview.decision = 'cancelled';
          live.varReview.timer = 3;
          if (pending.team === 'home') live.stats.homeOffsides += 1;
          else live.stats.awayOffsides += 1;
          const clubName =
            state.clubs[pending.team === 'home' ? live.homeClubId : live.awayClubId]?.shortName || 'clube';
          live.events.unshift({
            minute: pending.minDisplay,
            addedTime: pending.added,
            type: 'var_cancel',
            teamId: pending.team === 'home' ? live.homeClubId : live.awayClubId,
            playerName: pending.scorerName,
            text: `GOL ANULADO PELO VAR! ${pending.scorerName} (${clubName}) estava em posição de impedimento na origem da jogada.`,
            isHighlight: true,
          });
          live.offsideFlash = {
            team: pending.team,
            playerName: pending.scorerName,
            lineX: pending.lineX,
            timer: 3,
          };
          live.pendingVarGoal = null;
          // Reset ball to defending goalkeeper free kick
          const gk = live.dots.find((d) => d.team !== pending.team && d.isGK);
          live.ballOwnerTeam = pending.team === 'home' ? 'away' : 'home';
          live.ballCarrierId = gk?.playerId || null;
          live.ballTargetX = pending.team === 'home' ? 88 : 12;
          live.ballTargetY = 50;
          live.ballAction = null;
          return { scored: null, finished: false, halfTime: false, varEvent: 'cancelled' };
        }
      }
      const pendingPen = live.pendingVarPenalty;
      if (pendingPen) {
        const clubName =
          state.clubs[pendingPen.team === 'home' ? live.homeClubId : live.awayClubId]?.shortName || 'clube';
        if (pendingPen.isValid) {
          live.varReview.decision = 'confirmed';
          live.varReview.timer = 2;
          live.events.unshift({
            minute: pendingPen.minDisplay,
            addedTime: pendingPen.added,
            type: 'var_confirm',
            teamId: pendingPen.team === 'home' ? live.homeClubId : live.awayClubId,
            playerName: pendingPen.foulerName,
            text: `PÊNALTI CONFIRMADO PELO VAR! A falta dentro da área para o ${clubName} está mantida.`,
            isHighlight: true,
          });
          live.pendingVarPenalty = null;
          return { scored: null, finished: false, halfTime: false, varEvent: 'confirmed' };
        } else {
          live.varReview.decision = 'cancelled';
          live.varReview.timer = 2;
          live.pendingPenalty = null;
          live.ballAction = null;
          live.ballActionLabel = null;
          live.events.unshift({
            minute: pendingPen.minDisplay,
            addedTime: pendingPen.added,
            type: 'var_cancel',
            teamId: pendingPen.team === 'home' ? live.homeClubId : live.awayClubId,
            playerName: pendingPen.foulerName,
            text: `PÊNALTI ANULADO PELO VAR! Árbitro reviu o lance no monitor e cancelou a marcação para o ${clubName}.`,
            isHighlight: true,
          });
          live.pendingVarPenalty = null;
          return { scored: null, finished: false, halfTime: false, varEvent: 'cancelled' };
        }
      }
      const pendingRed = live.pendingVarRed;
      if (pendingRed) {
        const foulerDot = live.dots.find((d) => d.playerId === pendingRed.foulerId);
        const clubName =
          state.clubs[pendingRed.team === 'home' ? live.homeClubId : live.awayClubId]?.shortName || 'clube';
        if (pendingRed.confirmRed) {
          live.varReview.decision = 'confirmed';
          live.varReview.timer = 2;
          if (foulerDot) {
            foulerDot.red = true;
            if (pendingRed.team === 'home') {
              live.stats.homeReds += 1;
              live.homeMomentum = clamp(live.homeMomentum - 14, -50, 50);
            } else {
              live.stats.awayReds += 1;
              live.homeMomentum = clamp(live.homeMomentum + 14, -50, 50);
            }
          }
          live.events.unshift({
            minute: pendingRed.minDisplay,
            addedTime: pendingRed.added,
            type: 'var_confirm',
            teamId: pendingRed.team === 'home' ? live.homeClubId : live.awayClubId,
            playerName: pendingRed.foulerName,
            text: `VERMELHO MANTIDO PELO VAR! ${pendingRed.foulerName} (${clubName}) segue expulso após revisão.`,
            isHighlight: true,
          });
          live.pendingVarRed = null;
          return { scored: null, finished: false, halfTime: false, varEvent: 'confirmed' };
        } else {
          live.varReview.decision = 'cancelled';
          live.varReview.timer = 2;
          if (foulerDot && !foulerDot.yellow) {
            foulerDot.yellow = true;
            if (pendingRed.team === 'home') live.stats.homeYellows += 1;
            else live.stats.awayYellows += 1;
          }
          live.events.unshift({
            minute: pendingRed.minDisplay,
            addedTime: pendingRed.added,
            type: 'var_cancel',
            teamId: pendingRed.team === 'home' ? live.homeClubId : live.awayClubId,
            playerName: pendingRed.foulerName,
            text: `VERMELHO RETIRADO PELO VAR! Após revisão no vídeo, ${pendingRed.foulerName} (${clubName}) recebe apenas cartão amarelo.`,
            isHighlight: true,
          });
          live.pendingVarRed = null;
          return { scored: null, finished: false, halfTime: false, varEvent: 'cancelled' };
        }
      }
      live.varReview = null;
    } else if (live.varReview.decision !== 'checking' && live.varReview.timer <= 0) {
      live.varReview = null;
    }
    // Keep match clock ticking slowly only after checking ends
    return { scored: null, finished: false, halfTime: false };
  }

  // Handle active in-match penalty kick resolution / pause
  if (live.pendingPenalty) {
    const pen = live.pendingPenalty;
    if (pen.status === 'awaiting_kick') {
      pen.timer -= 1;
      if (pen.timer <= 0) {
        const outcome = resolveInMatchPenalty(live, state);
        return {
          scored: outcome === 'scored' ? pen.team : null,
          finished: false,
          halfTime: false,
          penaltyEvent: outcome,
        };
      }
      return { scored: null, finished: false, halfTime: false };
    } else {
      pen.timer -= 1;
      if (pen.timer <= 0) {
        live.pendingPenalty = null;
        live.ballAction = null;
        live.ballActionLabel = null;
        live.ballTargetX = 50;
        live.ballTargetY = 50;
      }
      return { scored: null, finished: false, halfTime: false };
    }
  }

  // Handle active in-match direct free kick resolution / pause
  if (live.pendingFreeKick) {
    const fk = live.pendingFreeKick;
    if (fk.status === 'awaiting_kick') {
      fk.timer -= 1;
      if (fk.timer <= 0) {
        const outcome = resolveInMatchFreeKick(live, state);
        return {
          scored: outcome === 'scored' ? fk.team : null,
          finished: false,
          halfTime: false,
          freeKickEvent: outcome,
        };
      }
      return { scored: null, finished: false, halfTime: false };
    } else {
      fk.timer -= 1;
      if (fk.timer <= 0) {
        live.pendingFreeKick = null;
        live.ballAction = null;
        live.ballActionLabel = null;
        if (fk.status === 'scored') {
          live.ballTargetX = 50;
          live.ballTargetY = 50;
        }
      }
      return { scored: null, finished: false, halfTime: false };
    }
  }

  // Pause match while awaiting user injury substitution decision
  if (live.pendingInjury) {
    return { scored: null, finished: false, halfTime: false };
  }

  live.minute += 1;
  if (live.shoutCooldown > 0) live.shoutCooldown -= 1;

  // Halftime check
  if (live.phase === 'first_half' && live.minute === 45) {
    live.addedTime = 2 + Math.floor(Math.random() * 3);
  }
  if (live.phase === 'first_half' && live.minute >= 45 + live.addedTime) {
    live.phase = 'halftime';
    live.minute = 45;
    live.ballAction = null;
    live.events.unshift({
      minute: 45,
      addedTime: live.addedTime,
      type: 'halftime',
      text: `Fim do primeiro tempo! Placar parcial: ${state.clubs[live.homeClubId]?.shortName} ${live.homeGoals} × ${live.awayGoals} ${state.clubs[live.awayClubId]?.shortName}.`,
      isHighlight: true,
    });
    return { scored: null, finished: false, halfTime: true };
  }

  // End of 90' (Fulltime or Extra Time for knockout ties)
  if (live.phase === 'second_half' && live.minute === 90) {
    live.addedTime = 3 + Math.floor(Math.random() * 4);
  }
  if (live.phase === 'second_half' && live.minute >= 90 + live.addedTime) {
    if (live.needsExtraTime && live.homeGoals === live.awayGoals) {
      live.phase = 'pre_extra_time';
      live.wentToExtraTime = true;
      live.minute = 90;
      live.addedTime = 0;
      live.ballAction = null;
      live.ballActionLabel = null;
      live.events.unshift({
        minute: 90,
        type: 'extra_time',
        text: `FIM DOS 90 MINUTOS! Tudo igual (${live.homeGoals} × ${live.awayGoals}) — vamos para a PRORROGAÇÃO! (+1 substituição liberada)`,
        isHighlight: true,
      });
      return { scored: null, finished: false, halfTime: false, extraTimeStart: true };
    }
    live.phase = 'fulltime';
    live.ballAction = null;
    live.events.unshift({
      minute: 90,
      addedTime: live.addedTime,
      type: 'fulltime',
      text: `FIM DE JOGO! Resultado final: ${state.clubs[live.homeClubId]?.shortName} ${live.homeGoals} × ${live.awayGoals} ${state.clubs[live.awayClubId]?.shortName}.`,
      isHighlight: true,
    });
    return { scored: null, finished: true, halfTime: false };
  }

  // Extra time 1st half end (105')
  if (live.phase === 'extra_first' && live.minute === 105) {
    live.addedTime = 1 + Math.floor(Math.random() * 2);
  }
  if (live.phase === 'extra_first' && live.minute >= 105 + live.addedTime) {
    live.phase = 'extra_halftime';
    live.minute = 105;
    live.addedTime = 0;
    live.ballAction = null;
    live.events.unshift({
      minute: 105,
      type: 'extra_time',
      text: `Intervalo da prorrogação! Placar: ${state.clubs[live.homeClubId]?.shortName} ${live.homeGoals} × ${live.awayGoals} ${state.clubs[live.awayClubId]?.shortName}.`,
      isHighlight: true,
    });
    return { scored: null, finished: false, halfTime: false, extraHalfTime: true };
  }

  // Extra time 2nd half end (120' -> Fulltime or Penalty Shootout)
  if (live.phase === 'extra_second' && live.minute === 120) {
    live.addedTime = 1 + Math.floor(Math.random() * 3);
  }
  if (live.phase === 'extra_second' && live.minute >= 120 + live.addedTime) {
    if (live.homeGoals === live.awayGoals) {
      initPenaltyShootout(live, state);
      return { scored: null, finished: false, halfTime: false, shootoutStart: true };
    }
    live.phase = 'fulltime';
    live.ballAction = null;
    live.events.unshift({
      minute: 120,
      addedTime: live.addedTime,
      type: 'fulltime',
      text: `FIM DA PRORROGAÇÃO! ${state.clubs[live.homeClubId]?.shortName} ${live.homeGoals} × ${live.awayGoals} ${state.clubs[live.awayClubId]?.shortName}.`,
      isHighlight: true,
    });
    return { scored: null, finished: true, halfTime: false };
  }

  // Strength & possession calculation (incorporating tactical familiarity, home crowd, passing style, tempo & pressing!)
  const userIsHome = state.manager.clubId === live.homeClubId;
  runSmartAIManager(live, state, userIsHome);

  const hs = getTeamStrength(live.homeClubId, state);
  const as = getTeamStrength(live.awayClubId, state);
  const famBonus = ((live.homeFamiliarity ?? 68) - (live.awayFamiliarity ?? 68)) * 0.0012;
  const homeCap = state.clubs[live.homeClubId]?.stadiumCapacity || 30000;
  const homeCrowdBonus = 0.025 + Math.min(0.035, (homeCap / 90000) * 0.035);
  const homePassBonus = live.homePassing === 'curto' ? 0.04 : live.homePassing === 'direto' ? -0.035 : 0;
  const awayPassBonus = live.awayPassing === 'curto' ? 0.04 : live.awayPassing === 'direto' ? -0.035 : 0;
  const homeTempoMod = live.homeTempo === 'cadenciado' ? 0.02 : live.homeTempo === 'intenso' ? -0.01 : 0;
  const awayTempoMod = live.awayTempo === 'cadenciado' ? 0.02 : live.awayTempo === 'intenso' ? -0.01 : 0;

  const homeAdv =
    (hs.overall - as.overall) * 0.015 +
    homeCrowdBonus +
    famBonus +
    (homePassBonus - awayPassBonus) +
    (homeTempoMod - awayTempoMod) +
    live.homeMomentum * 0.008 +
    (MENTALITY_MOD[live.homeMentality] - MENTALITY_MOD[live.awayMentality]) * 0.45;
  const homeShare = clamp((0.5 + homeAdv) * 100, 28, 74) / 100;

  const instPoss = homeShare * 100 + (Math.random() - 0.5) * 12;
  live.stats.homePossession = clamp(
    Math.round(live.stats.homePossession * 0.92 + instPoss * 0.08),
    26,
    74
  );

  // Decide team keeping possession (higher continuity so sequences feel like real football!)
  const keepChance = live.ballOwnerTeam === 'home' ? 0.52 + (homeShare - 0.5) * 0.5 : 0.52 + (0.5 - homeShare) * 0.5;
  const isHomeBall = Math.random() < keepChance ? live.ballOwnerTeam === 'home' : Math.random() < homeShare;
  live.ballOwnerTeam = isHomeBall ? 'home' : 'away';
  const attTeam: 'home' | 'away' = isHomeBall ? 'home' : 'away';
  const defTeam: 'home' | 'away' = isHomeBall ? 'away' : 'home';
  const attClubId = isHomeBall ? live.homeClubId : live.awayClubId;
  const defClubId = isHomeBall ? live.awayClubId : live.homeClubId;
  const attClub = state.clubs[attClubId];
  const defClub = state.clubs[defClubId];

  // Choose active carrier dot (try keeping current carrier if same team)
  let carrier = live.dots.find(
    (d) => d.playerId === live.ballCarrierId && d.team === attTeam && !d.red
  );
  if (!carrier) {
    carrier = pickRandomFieldDot(live.dots, attTeam, false);
    live.ballCarrierId = carrier.playerId;
  }

  // Event roll per minute (driven by tempo, pressing, defensive line exposure, derby intensity & rain)
  const attTempo = attTeam === 'home' ? (live.homeTempo || 'normal') : (live.awayTempo || 'normal');
  const defLine = defTeam === 'home' ? (live.homeDefLine || 'normal') : (live.awayDefLine || 'normal');
  const tempoBoost = attTempo === 'intenso' ? 0.025 : attTempo === 'cadenciado' ? -0.015 : 0;
  const defExposure = defLine === 'alta' ? 0.02 : defLine === 'recuada' ? -0.015 : 0;
  const derbyBoost = live.isDerby ? 0.015 : 0;

  const homeCapBonus = (live.homeCaptainLeadership ?? 11) >= 15 ? 0.008 : 0;
  const awayCapBonus = (live.awayCaptainLeadership ?? 11) >= 15 ? 0.008 : 0;
  const attProb = isHomeBall
    ? 0.145 + (hs.attack - as.defense) * 0.006 + MENTALITY_MOD[live.homeMentality] * 0.065 + live.homeMomentum * 0.0016 + tempoBoost + defExposure + derbyBoost + homeCapBonus
    : 0.125 + (as.attack - hs.defense) * 0.006 + MENTALITY_MOD[live.awayMentality] * 0.065 - live.homeMomentum * 0.0016 + tempoBoost + defExposure + derbyBoost + awayCapBonus;

  let scored: 'home' | 'away' | null = null;
  const r = Math.random();
  const minDisplay =
    live.phase === 'extra_second' && live.minute > 120
      ? 120
      : live.phase === 'extra_first' && live.minute > 105
      ? 105
      : live.phase === 'second_half' && live.minute > 90
      ? 90
      : live.phase === 'first_half' && live.minute > 45
      ? 45
      : live.minute;
  const added =
    live.phase === 'extra_second' && live.minute > 120
      ? live.minute - 120
      : live.phase === 'extra_first' && live.minute > 105
      ? live.minute - 105
      : live.phase === 'second_half' && live.minute > 90
      ? live.minute - 90
      : live.phase === 'first_half' && live.minute > 45
      ? live.minute - 45
      : undefined;

  // In-match Penalty Kick awarded (~0.28–0.31 penalties/match total, real-world rate × referee tendency)
  const penThreshold = 0.0031 * (live.referee?.penTendency ?? 1);
  if (r < penThreshold && !live.pendingPenalty && !live.pendingFreeKick && !live.varReview) {
    const takerDot = pickPenaltyTakerDot(live, state, attTeam);
    const gkDot = live.dots.find((d) => d.team === defTeam && d.isGK);
    const fouler = pickRandomFieldDot(live.dots, defTeam, false);
    if (defTeam === 'home') live.stats.homeFouls += 1;
    else live.stats.awayFouls += 1;
    if (!fouler.yellow && !fouler.red && Math.random() < 0.45) {
      fouler.yellow = true;
      if (defTeam === 'home') live.stats.homeYellows += 1;
      else live.stats.awayYellows += 1;
    }

    positionForPenalty(live, attTeam, takerDot.playerId);
    live.ballAction = null;
    live.ballActionLabel = 'PÊNALTI!';
    live.pendingPenalty = {
      team: attTeam,
      takerId: takerDot.playerId,
      takerName: takerDot.name,
      gkId: gkDot?.playerId,
      gkName: gkDot?.name || 'Goleiro',
      minDisplay,
      added,
      status: 'awaiting_kick',
      timer: 3,
    };
    if (Math.random() < 0.26) {
      const isValid = Math.random() < 0.8;
      live.varReview = {
        team: attTeam,
        reason: 'penalti',
        playerName: fouler.name,
        decision: 'checking',
        timer: 2,
        lineX: 50,
        attackerX: 50,
      };
      live.pendingVarPenalty = {
        team: attTeam,
        foulerId: fouler.playerId,
        foulerName: fouler.name,
        minDisplay,
        added,
        isValid,
      };
      live.events.unshift({
        minute: minDisplay,
        addedTime: added,
        type: 'var_review',
        teamId: attClubId,
        playerName: fouler.name,
        text: `VAR REVISANDO PÊNALTI! Falta de ${fouler.name} em lance para o ${attClub?.shortName} está sendo checada no monitor...`,
        isHighlight: true,
      });
      return { scored: null, finished: false, halfTime: false, varEvent: 'checking' };
    }
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'foul',
      teamId: attClubId,
      playerName: takerDot.name,
      text: `PÊNALTI PARA O ${attClub?.shortName.toUpperCase()}! Falta de ${fouler.name} dentro da área — ${takerDot.name} ajeita a bola na marca da cal!`,
      isHighlight: true,
    });
    return { scored: null, finished: false, halfTime: false, penaltyEvent: 'awarded' };
  }

  // Dangerous Direct Free Kick awarded outside the box (~3.35% chance per minute)
  if (
    r >= 0.0031 &&
    r < 0.0366 &&
    !live.pendingPenalty &&
    !live.pendingFreeKick &&
    !live.varReview
  ) {
    const takerDot = pickFreeKickTakerDot(live, state, attTeam);
    const gkDot = live.dots.find((d) => d.team === defTeam && d.isGK);
    const fouler = pickRandomFieldDot(live.dots, defTeam, false);
    if (defTeam === 'home') live.stats.homeFouls += 1;
    else live.stats.awayFouls += 1;
    if (attTeam === 'home') live.stats.homeFreeKicks = (live.stats.homeFreeKicks || 0) + 1;
    else live.stats.awayFreeKicks = (live.stats.awayFreeKicks || 0) + 1;

    if (!fouler.yellow && !fouler.red && Math.random() < 0.25) {
      fouler.yellow = true;
      if (defTeam === 'home') live.stats.homeYellows += 1;
      else live.stats.awayYellows += 1;
    }

    const spotX = attTeam === 'home' ? 71 + Math.random() * 11 : 18 + Math.random() * 11;
    const spotY = 24 + Math.random() * 52;
    const goalX = attTeam === 'home' ? 100 : 0;
    const distPct = Math.hypot(goalX - spotX, 50 - spotY);
    const distanceMeters = clamp(Math.round(distPct * 1.05), 18, 32);

    positionForFreeKick(live, attTeam, takerDot.playerId, spotX, spotY);
    live.ballAction = null;
    live.ballActionLabel = `FALTA · ${distanceMeters}m`;
    live.pendingFreeKick = {
      team: attTeam,
      takerId: takerDot.playerId,
      takerName: takerDot.name,
      gkId: gkDot?.playerId,
      gkName: gkDot?.name || 'Goleiro',
      spotX,
      spotY,
      distanceMeters,
      minDisplay,
      added,
      status: 'awaiting_kick',
      timer: 4,
    };
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'free_kick',
      teamId: attClubId,
      playerName: takerDot.name,
      text: `FALTA PERIGOSA (${distanceMeters}m)! ${fouler.name} derruba o atacante perto da área — ${takerDot.name} vai para a cobrança!`,
      isHighlight: true,
    });
    return { scored: null, finished: false, halfTime: false, freeKickEvent: 'awarded' };
  }

  // In-match Injury event (~0.44% per minute ≈ 0.34–0.39 total/match, UEFA ECIS time-loss rate)
  if (
    r >= 0.0366 &&
    r < 0.041 &&
    live.minute >= 6 &&
    !live.pendingPenalty &&
    !live.pendingFreeKick &&
    !live.pendingInjury &&
    !live.varReview
  ) {
    const candidates = live.dots.filter((d) => !d.red && !d.injured && !d.isGK);
    if (candidates.length > 0) {
      // Weight slightly toward fatigued players
      const weighted = candidates.map((d) => ({
        d,
        w: Math.max(1, 105 - d.condition),
      }));
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let rollW = Math.random() * totalW;
      let victim = weighted[0].d;
      for (const item of weighted) {
        rollW -= item.w;
        if (rollW <= 0) {
          victim = item.d;
          break;
        }
      }
      // Medical staff actively lowers in-match injury probability for the user's club
      const victimClubId = victim.team === 'home' ? live.homeClubId : live.awayClubId;
      if (victimClubId === state.manager.clubId) {
        const staffMult = getStaffBonuses(state).injuryRiskMult;
        if (staffMult < 1 && Math.random() > staffMult) {
          return { scored: null, finished: false, halfTime: false };
        }
      }
      const pl = state.players[victim.playerId];
      const sevRoll = Math.random();
      const severity: 'leve' | 'moderada' | 'grave' =
        sevRoll < 0.48 ? 'leve' : sevRoll < 0.84 ? 'moderada' : 'grave';
      const isVerySevere = sevRoll >= 0.96;
      const injuryPool: Record<'leve' | 'moderada' | 'grave', { name: string; min: number; max: number }[]> = {
        leve: [
          { name: 'Pancada na Coxa', min: 3, max: 6 },
          { name: 'Cãibra Forte', min: 2, max: 4 },
          { name: 'Torção Leve no Tornozelo', min: 4, max: 8 },
        ],
        moderada: [
          { name: 'Estiramento Muscular', min: 10, max: 21 },
          { name: 'Lesão na Panturrilha', min: 12, max: 24 },
          { name: 'Entorse no Tornozelo', min: 14, max: 28 },
        ],
        grave: isVerySevere
          ? [
              { name: 'Ruptura de Ligamento (LCA)', min: 120, max: 180 },
              { name: 'Fratura na Tíbia', min: 90, max: 140 },
              { name: 'Lesão de Menisco', min: 75, max: 120 },
            ]
          : [
              { name: 'Ruptura de Fibras', min: 30, max: 52 },
              { name: 'Lesão no Joelho', min: 38, max: 65 },
              { name: 'Fratura por Estresse', min: 35, max: 60 },
            ],
      };
      const picked =
        injuryPool[severity][Math.floor(Math.random() * injuryPool[severity].length)];
      const injuryDays = picked.min + Math.floor(Math.random() * (picked.max - picked.min + 1));

      if (!live.injuriesLog) live.injuriesLog = [];
      if (!live.injuriesLog.some((x) => x.playerId === victim.playerId)) {
        live.injuriesLog.push({
          playerId: victim.playerId,
          injuryName: picked.name,
          injuryDays,
        });
      }

      const clubShort = state.clubs[victim.team === 'home' ? live.homeClubId : live.awayClubId]?.shortName || '';
      live.ballAction = null;
      live.ballActionLabel = 'LESÃO!';
      live.events.unshift({
        minute: minDisplay,
        addedTime: added,
        type: 'injury',
        teamId: victim.team === 'home' ? live.homeClubId : live.awayClubId,
        playerId: victim.playerId,
        playerName: victim.name,
        text: `LESÃO! ${victim.name} (${clubShort}) cai no gramado com ${picked.name} (${injuryDays} dias fora) e pede substituição!`,
        isHighlight: true,
      });

      const userClubId = state.manager.clubId;
      const isUserVictim =
        (victim.team === 'home' ? live.homeClubId : live.awayClubId) === userClubId;

      if (isUserVictim) {
        victim.injured = true;
        live.pendingInjury = {
          team: victim.team,
          playerId: victim.playerId,
          playerName: victim.name,
          number: victim.number,
          position: pl?.position || 'MEI',
          condition: Math.round(victim.condition),
          injuryName: picked.name,
          severity,
          injuryDays,
          minute: minDisplay,
        };
        return {
          scored: null,
          finished: false,
          halfTime: false,
          injuryEvent: { team: victim.team, playerName: victim.name },
        };
      } else {
        // AI auto-replaces injured player if subs remain
        const bench = victim.team === 'home' ? live.homeBench : live.awayBench;
        const subsUsed = victim.team === 'home' ? live.homeSubsUsed : live.awaySubsUsed;
        const subId = bench.find((id) => state.players[id] && state.players[id].position !== 'GOL') || bench[0];
        if (subsUsed < getMaxSubsAllowed(live) && subId) {
          applyLiveSubstitution(live, state, victim.team, victim.playerId, subId);
        } else {
          victim.injured = true;
          victim.red = true; // Forced off the pitch with no subs left
          live.events.unshift({
            minute: minDisplay,
            addedTime: added,
            type: 'injury',
            teamId: victim.team === 'home' ? live.homeClubId : live.awayClubId,
            text: `Sem substituições disponíveis, ${clubShort} fica com um jogador a menos após a lesão de ${victim.name}.`,
            isHighlight: true,
          });
        }
        return {
          scored: null,
          finished: false,
          halfTime: false,
          injuryEvent: { team: victim.team, playerName: victim.name },
        };
      }
    }
  }

  if (r < Math.max(0.06, attProb)) {
    // Shooting sequence — often preceded by a dynamic dribble carrying the ball into shooting range!
    const shooterDot = pickRandomFieldDot(live.dots, attTeam, true);
    const assisterDot = pickRandomFieldDot(live.dots, attTeam, false, shooterDot.playerId);
    const shooterPlayer = state.players[shooterDot.playerId];
    const gkDot = live.dots.find((d) => d.team === defTeam && d.isGK);

    const leadDribbleMoves = [
      { label: 'PEDALADA!', desc: 'dá uma pedalada desconcertante' },
      { label: 'ELÁSTICO!', desc: 'aplica um elástico mágico' },
      { label: 'CORTE!', desc: 'corta para dentro limpando a marcação' },
      { label: 'CANETA!', desc: 'enfia uma caneta no zagueiro' },
      { label: 'ARRANCADA!', desc: 'arranca em velocidade com a bola colada no pé' },
    ];
    const doDribbleLead = Math.random() < 0.62;
    const pickedLead = leadDribbleMoves[Math.floor(Math.random() * leadDribbleMoves.length)];

    const goalX = attTeam === 'home' ? 98.4 : 1.6;
    const goalY = 44 + Math.random() * 12;
    const shotFromX = clamp(
      attTeam === 'home' ? Math.max(shooterDot.x + 8, 72) : Math.min(shooterDot.x - 8, 28),
      14,
      86
    );
    const shotFromY = clamp(shooterDot.y + (50 - shooterDot.y) * 0.25, 22, 78);
    const startX = doDribbleLead
      ? clamp(shotFromX + (attTeam === 'home' ? -13 : 13), 14, 86)
      : shotFromX;
    const startY = doDribbleLead
      ? clamp(shotFromY + (Math.random() - 0.5) * 16, 14, 86)
      : shotFromY;

    const leadAction: Omit<BallActionVisual, 'progress'> | null = doDribbleLead
      ? {
          type: 'dribble',
          fromX: startX,
          fromY: startY,
          toX: shotFromX,
          toY: shotFromY,
          speed: 0.044,
          isAir: false,
          sway: (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 2.0),
          carrierId: shooterDot.playerId,
          team: attTeam,
          label: pickedLead.label,
        }
      : null;

    if (doDribbleLead) {
      if (attTeam === 'home') live.stats.homeDribbles += 1;
      else live.stats.awayDribbles += 1;
      shooterDot.x = startX;
      shooterDot.y = startY;
      shooterDot.targetX = shotFromX;
      shooterDot.targetY = shotFromY;
    }

    const emitShotOrChained = (shotAction: Omit<BallActionVisual, 'progress'>) => {
      if (leadAction) {
        setBallAction(live, leadAction, [shotAction]);
      } else {
        setBallAction(live, shotAction);
      }
    };

    live.ballCarrierId = shooterDot.playerId;
    const shotXg = Number((0.06 + Math.random() * 0.28).toFixed(2));
    if (attTeam === 'home') {
      live.stats.homeShots += 1;
      live.stats.homePasses += 1;
      live.stats.homeXg = Number((live.stats.homeXg + shotXg).toFixed(2));
    } else {
      live.stats.awayShots += 1;
      live.stats.awayPasses += 1;
      live.stats.awayXg = Number((live.stats.awayXg + shotXg).toFixed(2));
    }

    const finishQuality = (shooterPlayer?.attributes.finishing || 12) / 20;
    const defGkQuality = ((state.players[gkDot?.playerId || '']?.overall || 76) - 60) / 35;
    const fatiguePenalty = shooterDot.condition < 62 ? 0.08 : shooterDot.condition < 72 ? 0.04 : 0;
    const rainSlipBonus = live.weather === 'Chuva Forte' ? 0.035 : live.weather === 'Chuva Leve' ? 0.015 : 0;
    const onTargetChance = clamp((0.40 + finishQuality * 0.20 - fatiguePenalty) * 100, 26, 70) / 100;
    const goalChance = 0.128 + shotXg * 0.34 + (finishQuality - defGkQuality) * 0.11 + rainSlipBonus - fatiguePenalty * 0.5;

    if (Math.random() < onTargetChance) {
      if (attTeam === 'home') live.stats.homeOnTarget += 1;
      else live.stats.awayOnTarget += 1;

      if (Math.random() < Math.max(0.08, Math.min(0.38, goalChance))) {
        // Rare deflected open-play Own Goal (~2.2% of open-play goals, real-world rate)
        if (Math.random() < 0.022) {
          const defDot = pickRandomFieldDot(live.dots, defTeam, false);
          scored = attTeam;
          if (attTeam === 'home') {
            live.homeGoals += 1;
            live.homeMomentum = clamp(live.homeMomentum + 12, -50, 50);
          } else {
            live.awayGoals += 1;
            live.homeMomentum = clamp(live.homeMomentum - 12, -50, 50);
          }
          if (defDot) defDot.rating = clamp((defDot.rating - 0.65) * 10, 50, 100) / 10;
          live.goalFlash = { team: attTeam, scorer: `${defDot?.name || 'Zagueiro'} (GC)`, timer: 4 };
          emitShotOrChained({
            type: 'goal',
            fromX: shotFromX,
            fromY: shotFromY,
            toX: attTeam === 'home' ? 102.2 : -2.2,
            toY: goalY,
            speed: 0.08,
            isAir: true,
            arcHeight: 8,
            isGoalNet: true,
            team: attTeam,
            label: 'GOL CONTRA!',
          });
          live.events.unshift({
            minute: minDisplay,
            addedTime: added,
            type: 'own_goal',
            teamId: attClubId,
            playerId: defDot?.playerId,
            playerName: defDot?.name,
            text: `GOL CONTRA! Chute de ${shooterDot.name} desvia em ${defDot?.name || 'defensor'} (${defClub?.shortName}) e morre no fundo da própria rede!`,
            isHighlight: true,
          });
          positionTeamShape(live, shooterDot, attTeam, defTeam);
          return { scored, finished: false, halfTime: false };
        }
        // Ball clearly crosses the goal line and slams into the back of the net!
        const netGoalX = attTeam === 'home' ? 102.2 : -2.2;
        emitShotOrChained({
          type: 'goal',
          fromX: shotFromX,
          fromY: shotFromY,
          toX: netGoalX,
          toY: goalY,
          speed: 0.08,
          isAir: true,
          arcHeight: 11,
          isGoalNet: true,
          curve: (goalY - shotFromY) * 0.14,
          team: attTeam,
          label: doDribbleLead ? 'DRIBLE E GOLAÇO!' : 'GOLAÇO!',
        });

        // ~30% of goals go to dramatic VAR offside/goal review!
        const triggerVar = Math.random() < 0.30;
        if (triggerVar) {
          const lineX = getLastDefenderX(live.dots, defTeam);
          const isValid = Math.random() < 0.62;
          const attackerX = isValid
            ? attTeam === 'home'
              ? clamp(lineX - 0.8, 12, 88)
              : clamp(lineX + 0.8, 12, 88)
            : attTeam === 'home'
            ? clamp(lineX + 2.4, 12, 92)
            : clamp(lineX - 2.4, 8, 88);

          live.varReview = {
            team: attTeam,
            reason: 'impedimento',
            playerName: shooterDot.name,
            decision: 'checking',
            timer: 3,
            lineX,
            attackerX,
          };
          live.pendingVarGoal = {
            team: attTeam,
            scorerId: shooterDot.playerId,
            scorerName: shooterDot.name,
            assistName: assisterDot?.playerId !== shooterDot.playerId ? assisterDot?.name : undefined,
            gkId: gkDot?.playerId,
            minDisplay,
            added,
            isValid,
            reason: 'impedimento',
            lineX,
            attackerX,
          };
          live.events.unshift({
            minute: minDisplay,
            addedTime: added,
            type: 'var_review',
            teamId: attClubId,
            playerName: shooterDot.name,
            text: `VAR EM AÇÃO! Gol de ${shooterDot.name} (${attClub?.shortName}) está sendo checado por possível impedimento...`,
            isHighlight: true,
          });
          positionTeamShape(live, shooterDot, attTeam, defTeam);
          return { scored: null, finished: false, halfTime: false, varEvent: 'checking' };
        }

        // Immediate valid goal
        scored = attTeam;
        finalizeGoal(
          live,
          state,
          attTeam,
          shooterDot.playerId,
          shooterDot.name,
          assisterDot?.playerId !== shooterDot.playerId ? assisterDot?.name : undefined,
          gkDot?.playerId,
          minDisplay,
          added,
          false
        );
        if (doDribbleLead && live.events[0]?.type === 'goal') {
          live.events[0].text = `GOLAÇO DE JOGADA INDIVIDUAL! ${shooterDot.name} ${pickedLead.desc}, invade a área e estufa a rede pelo ${attClub?.shortName}!`;
        }
      } else {
        // Great Save!
        emitShotOrChained({
          type: 'save',
          fromX: shotFromX,
          fromY: shotFromY,
          toX: attTeam === 'home' ? 94 : 6,
          toY: goalY + (Math.random() > 0.5 ? 5 : -5),
          speed: 0.095,
          isAir: true,
          team: attTeam,
          label: 'DEFESA!',
        });
        if (attTeam === 'home') live.stats.awaySaves += 1;
        else live.stats.homeSaves += 1;
        if (gkDot) gkDot.rating = clamp((gkDot.rating + 0.35) * 10, 50, 100) / 10;
        shooterDot.rating = clamp((shooterDot.rating + 0.15) * 10, 50, 100) / 10;

        if (Math.random() < 0.42) {
          // Goalkeeper parries the shot out -> real corner kick!
          const cornerRes = executeCornerSequence(live, state, attTeam, defTeam, minDisplay, added);
          if (cornerRes.scored) scored = cornerRes.scored;
          live.events.unshift({
            minute: minDisplay,
            addedTime: added,
            type: 'shot_saved',
            teamId: attClubId,
            playerName: shooterDot.name,
            text: `DEFESA DE ${gkDot?.name.toUpperCase() || 'GOLEIRO'}! Espalmou a finalização de ${shooterDot.name} para escanteio!`,
            isHighlight: true,
          });
          return {
            scored,
            finished: false,
            halfTime: false,
            saveEvent: true,
            cornerEvent: true,
            woodworkEvent: cornerRes.outcome === 'woodwork',
            kickEvent: 'hard',
          };
        }

        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'shot_saved',
          teamId: attClubId,
          playerName: shooterDot.name,
          text: doDribbleLead
            ? `QUE DEFESA DE ${gkDot?.name.toUpperCase() || 'GOLEIRO'}! ${shooterDot.name} ${pickedLead.desc} e soltou a bomba, mas o paredão espalmou!`
            : `ESPETACULAR ${gkDot?.name || 'goleiro'}! ${shooterDot.name} finalizou com perigo, mas o goleiro salvou o ${defClub?.shortName}!`,
          isHighlight: true,
        });
      }
    } else if (Math.random() < 0.24) {
      // BOLA NA TRAVE! (Hit the goalpost or crossbar!)
      const postY = Math.random() > 0.5 ? 42.4 : 57.6;
      const isCrossbar = Math.random() < 0.4;
      emitShotOrChained({
        type: 'woodwork',
        fromX: shotFromX,
        fromY: shotFromY,
        toX: attTeam === 'home' ? 99.6 : 0.4,
        toY: isCrossbar ? 47 + Math.random() * 6 : postY,
        speed: 0.092,
        isAir: true,
        arcHeight: isCrossbar ? 18 : 10,
        curve: (Math.random() - 0.5) * 6,
        team: attTeam,
        label: isCrossbar ? 'NO TRAVESSÃO!' : 'NA TRAVE!',
      });
      if (attTeam === 'home') live.stats.homeWoodwork = (live.stats.homeWoodwork || 0) + 1;
      else live.stats.awayWoodwork = (live.stats.awayWoodwork || 0) + 1;
      shooterDot.rating = clamp((shooterDot.rating + 0.15) * 10, 50, 100) / 10;
      live.events.unshift({
        minute: minDisplay,
        addedTime: added,
        type: 'woodwork',
        teamId: attClubId,
        playerName: shooterDot.name,
        text: isCrossbar
          ? `NO TRAVESSÃO!! ${shooterDot.name} ${doDribbleLead ? `${pickedLead.desc} e ` : ''}carimba o travessão do ${defClub?.shortName}! A bola não quis entrar!`
          : `NA TRAVE!! Chute colocado de ${shooterDot.name} explode no poste do ${defClub?.shortName}! Que chance incrível!`,
        isHighlight: true,
      });
    } else {
      // Shot off target -> chained Goal Kick restart!
      const goalKick = makeGoalKickAction(live, defTeam);
      const shotAction: Omit<BallActionVisual, 'progress'> = {
        type: 'shot',
        fromX: shotFromX,
        fromY: shotFromY,
        toX: goalX,
        toY: Math.random() > 0.5 ? 28 + Math.random() * 10 : 62 + Math.random() * 10,
        speed: 0.095,
        isAir: true,
        team: attTeam,
        label: 'PRA FORA',
      };
      if (leadAction) {
        setBallAction(live, leadAction, [shotAction, goalKick]);
      } else {
        setBallAction(live, shotAction, [goalKick]);
      }
      live.ballOwnerTeam = defTeam;
      live.ballCarrierId = gkDot?.playerId || null;
      live.events.unshift({
        minute: minDisplay,
        addedTime: added,
        type: 'shot_miss',
        teamId: attClubId,
        playerName: shooterDot.name,
        text: doDribbleLead
          ? `${shooterDot.name} ${pickedLead.desc} e bate colocado, mas a bola sai pela linha de fundo! Tiro de meta.`
          : `${shooterDot.name} arrisca de fora da área para o ${attClub?.shortName}, mas a bola sai pela linha de fundo. Tiro de meta.`,
      });
    }
    positionTeamShape(live, shooterDot, attTeam, defTeam);
  } else if (r > 0.90) {
    // Foul / Yellow / Second Yellow -> Red / Direct Red / Advantage
    const fouler = pickRandomFieldDot(live.dots, defTeam, false);

    // Regra da Vantagem (~14% of fouls): referee plays on while the attack keeps flowing!
    if (r <= 0.914) {
      const advPartner = pickRandomFieldDot(live.dots, attTeam, true, carrier.playerId);
      setBallAction(live, {
        type: 'pass',
        fromX: carrier.x,
        fromY: carrier.y,
        toX: clamp(advPartner.x, 12, 88),
        toY: clamp(advPartner.y, 10, 90),
        speed: 0.09,
        isAir: false,
        team: attTeam,
        label: 'VANTAGEM!',
      });
      if (attTeam === 'home') live.stats.homePasses += 1;
      else live.stats.awayPasses += 1;
      live.ballCarrierId = advPartner.playerId;
      live.events.unshift({
        minute: minDisplay,
        addedTime: added,
        type: 'advantage',
        teamId: attClubId,
        playerName: fouler.name,
        text: `LEI DA VANTAGEM! ${fouler.name} faz a falta em ${carrier.name}, mas o árbitro deixa o lance seguir no ataque do ${attClub?.shortName}!`,
      });
      positionTeamShape(live, advPartner, attTeam, defTeam);
    } else {
      if (defTeam === 'home') live.stats.homeFouls += 1;
      else live.stats.awayFouls += 1;

      const refStrict = live.referee?.strictness ?? 1;
      const directRedCut = 1 - 0.0014 * refStrict; // ~0.10–0.12 direct reds/match
      const secondYellowCut = 1 - 0.0095 * refStrict; // ~0.08–0.11 2nd-yellow reds/match
      const yellowCut = 1 - 0.044 * refStrict; // ~3.5–4.0 yellows/match

      if (r > directRedCut && !fouler.red) {
        // ~35% of direct reds undergo VAR review
        if (Math.random() < 0.35 && !live.varReview) {
          live.varReview = {
            team: defTeam,
            reason: 'vermelho',
            playerName: fouler.name,
            decision: 'checking',
            timer: 2,
            lineX: 50,
            attackerX: 50,
          };
          live.pendingVarRed = {
            team: defTeam,
            foulerId: fouler.playerId,
            foulerName: fouler.name,
            minDisplay,
            added,
            confirmRed: Math.random() < 0.76,
          };
          live.events.unshift({
            minute: minDisplay,
            addedTime: added,
            type: 'var_review',
            teamId: defClubId,
            playerName: fouler.name,
            text: `VAR CHAMANDO! Entrada dura de ${fouler.name} (${defClub?.shortName}) está sendo analisada para possível cartão vermelho...`,
            isHighlight: true,
          });
          return { scored: null, finished: false, halfTime: false, varEvent: 'checking' };
        }
        // Direct Red Card
        fouler.red = true;
        if (defTeam === 'home') {
          live.stats.homeReds += 1;
          live.homeMomentum = clamp(live.homeMomentum - 14, -50, 50);
        } else {
          live.stats.awayReds += 1;
          live.homeMomentum = clamp(live.homeMomentum + 14, -50, 50);
        }
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'red',
          teamId: defClubId,
          playerName: fouler.name,
          text: `CARTÃO VERMELHO DIRETO! ${fouler.name} (${defClub?.shortName}) é expulso e deixa a equipe com um a menos!`,
          isHighlight: true,
        });
      } else if (r > secondYellowCut && fouler.yellow && !fouler.red) {
        // Second Yellow Card -> Expulsion!
        fouler.red = true;
        fouler.rating = clamp((fouler.rating - 0.5) * 10, 50, 100) / 10;
        if (defTeam === 'home') {
          live.stats.homeYellows += 1;
          live.stats.homeReds += 1;
          live.homeMomentum = clamp(live.homeMomentum - 12, -50, 50);
        } else {
          live.stats.awayYellows += 1;
          live.stats.awayReds += 1;
          live.homeMomentum = clamp(live.homeMomentum + 12, -50, 50);
        }
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'red',
          teamId: defClubId,
          playerName: fouler.name,
          text: `SEGUNDO AMARELO E VERMELHO! ${fouler.name} (${defClub?.shortName}) mata o ataque, recebe o 2º cartão amarelo e vai para o chuveiro mais cedo!`,
          isHighlight: true,
        });
      } else if (r > yellowCut && !fouler.yellow && !fouler.red) {
        fouler.yellow = true;
        fouler.rating = clamp((fouler.rating - 0.2) * 10, 50, 100) / 10;
        if (defTeam === 'home') live.stats.homeYellows += 1;
        else live.stats.awayYellows += 1;
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'yellow',
          teamId: defClubId,
          playerName: fouler.name,
          text: `Cartão amarelo para ${fouler.name} (${defClub?.shortName}) após entrada dura no meio-campo.`,
          isHighlight: true,
        });
      } else {
        // Quick midfield free-kick restart visual
        const restartTarget = pickRandomFieldDot(live.dots, attTeam, false, carrier.playerId);
        setBallAction(live, {
          type: 'pass',
          fromX: clamp(carrier.x, 14, 86),
          fromY: clamp(carrier.y, 12, 88),
          toX: clamp(restartTarget.x, 14, 86),
          toY: clamp(restartTarget.y, 12, 88),
          speed: 0.08,
          isAir: false,
          team: attTeam,
          label: 'COBRANÇA RÁPIDA',
        });
        live.ballCarrierId = restartTarget.playerId;
        if (r > 0.935) {
          live.events.unshift({
            minute: minDisplay,
            addedTime: added,
            type: 'foul',
            teamId: defClubId,
            playerName: fouler.name,
            text: `Falta marcada contra ${fouler.name} (${defClub?.shortName}). ${attClub?.shortName} cobra rápido no meio-campo.`,
          });
        }
      }
      positionTeamShape(live, carrier, attTeam, defTeam);
    }
  } else if (r > 0.855 && r <= 0.90) {
    // Full realistic corner kick sequence (positioning + curved delivery + aerial duel outcome!)
    const cornerRes = executeCornerSequence(live, state, attTeam, defTeam, minDisplay, added);
    if (cornerRes.scored) scored = cornerRes.scored;
    return {
      scored,
      finished: false,
      halfTime: false,
      cornerEvent: true,
      saveEvent: cornerRes.outcome === 'save',
      woodworkEvent: cornerRes.outcome === 'woodwork',
      shotMissEvent: cornerRes.outcome === 'miss',
      kickEvent: 'hard',
    };
  } else if (r > 0.82 && r <= 0.855) {
    // Offside call! (Impedimento)
    const passer = carrier;
    const runner = pickRandomFieldDot(live.dots, attTeam, true, passer.playerId);
    const lineX = getLastDefenderX(live.dots, defTeam);
    const attX = attTeam === 'home' ? clamp(lineX + 3.5, 16, 92) : clamp(lineX - 3.5, 8, 84);
    const attY = clamp(24 + Math.random() * 52, 18, 82);

    if (attTeam === 'home') live.stats.homeOffsides += 1;
    else live.stats.awayOffsides += 1;

    setBallAction(live, {
      type: 'through_ball',
      fromX: passer.x,
      fromY: passer.y,
      toX: attX,
      toY: attY,
      speed: 0.075,
      isAir: true,
      team: attTeam,
      label: 'IMPEDIMENTO',
    });
    live.offsideFlash = {
      team: attTeam,
      playerName: runner.name,
      lineX,
      timer: 3,
    };
    live.events.unshift({
      minute: minDisplay,
      addedTime: added,
      type: 'offside',
      teamId: attClubId,
      playerName: runner.name,
      text: `IMPEDIMENTO! ${runner.name} arrancou adiantado no lançamento de ${passer.name}. Bandeirinha levantou!`,
      isHighlight: true,
    });
    // Possession goes to defending team
    const defGk = live.dots.find((d) => d.team === defTeam && d.isGK);
    live.ballOwnerTeam = defTeam;
    live.ballCarrierId = defGk?.playerId || null;
    positionTeamShape(live, runner, attTeam, defTeam);
  } else {
    // Rich Varied Football Build-up:
    // - Tiki-Taka Possession Triangles (3 crisp passes)
    // - One-Two Wall Pass (Tabela!)
    // - Wing Cross + Aerial Header
    // - Clean Tackle / Interception
    // - Counter-Attack Sprint
    // - Named Skill Dribbles (Pedalada, Elástico, Caneta, Chapéu aéreo, Giro 360°, Drible da Vaca!)
    // - Through Ball / Switch of Play
    // - Throw-in
    // Weight build-up patterns realistically by the team's live passingStyle & pressing!
    const attPass = attTeam === 'home' ? (live.homePassing || 'misto') : (live.awayPassing || 'misto');
    const defPress = defTeam === 'home' ? (live.homePressing || 'media') : (live.awayPressing || 'media');
    const rawRoll = Math.random();
    const buildRoll =
      attPass === 'curto' && rawRoll > 0.5 && rawRoll < 0.72
        ? rawRoll * 0.35
        : attPass === 'direto' && rawRoll < 0.24
        ? 0.52 + rawRoll * 0.45
        : defPress === 'alta' && rawRoll > 0.7 && rawRoll < 0.86
        ? 0.42 + (rawRoll - 0.7) * 0.45
        : rawRoll;
    if (buildRoll < 0.16) {
      // Tiki-Taka Possession Triangle (3 quick one-touch passes!)
      const p2 = pickRandomFieldDot(live.dots, attTeam, false, carrier.playerId);
      const p3 = pickRandomFieldDot(live.dots, attTeam, Math.random() < 0.5, p2.playerId);
      const p4 = pickRandomFieldDot(live.dots, attTeam, true, p3.playerId);
      setBallAction(
        live,
        {
          type: 'pass',
          fromX: carrier.x,
          fromY: carrier.y,
          toX: clamp(p2.x, 12, 88),
          toY: clamp(p2.y, 10, 90),
          speed: 0.095,
          isAir: false,
          team: attTeam,
          label: 'TOQUE RÁPIDO',
        },
        [
          {
            type: 'pass',
            fromX: clamp(p2.x, 12, 88),
            fromY: clamp(p2.y, 10, 90),
            toX: clamp(p3.x, 12, 88),
            toY: clamp(p3.y, 10, 90),
            speed: 0.095,
            isAir: false,
            team: attTeam,
            label: 'POSSE DE BOLA',
          },
          {
            type: 'pass',
            fromX: clamp(p3.x, 12, 88),
            fromY: clamp(p3.y, 10, 90),
            toX: clamp(p4.x, 12, 88),
            toY: clamp(p4.y, 10, 90),
            speed: 0.088,
            isAir: false,
            team: attTeam,
            label: 'TRIANGULAÇÃO',
          },
        ]
      );
      if (attTeam === 'home') live.stats.homePasses += 3;
      else live.stats.awayPasses += 3;
      live.ballCarrierId = p4.playerId;
      if (Math.random() < 0.32) {
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'possession',
          teamId: attClubId,
          playerName: carrier.name,
          text: `Bonita triangulação do ${attClub?.shortName}: ${carrier.name}, ${p2.name} e ${p3.name} trocam passes de primeira e controlam a posse!`,
        });
      }
      positionTeamShape(live, p4, attTeam, defTeam);
    } else if (buildRoll < 0.29) {
      // One-Two Wall Pass (TABELA / UM-DOIS!)
      const partner = pickRandomFieldDot(live.dots, attTeam, true, carrier.playerId);
      const returnX = clamp(carrier.x + (attTeam === 'home' ? 14 : -14), 12, 88);
      const returnY = clamp(carrier.y + (Math.random() - 0.5) * 10, 12, 88);
      setBallAction(
        live,
        {
          type: 'one_two',
          fromX: carrier.x,
          fromY: carrier.y,
          toX: clamp(partner.x, 12, 88),
          toY: clamp(partner.y, 10, 90),
          speed: 0.095,
          isAir: false,
          team: attTeam,
          label: 'TABELA!',
        },
        [
          {
            type: 'one_two',
            fromX: clamp(partner.x, 12, 88),
            fromY: clamp(partner.y, 10, 90),
            toX: returnX,
            toY: returnY,
            speed: 0.088,
            isAir: false,
            team: attTeam,
            label: 'UM-DOIS!',
          },
        ]
      );
      carrier.targetX = returnX;
      carrier.targetY = returnY;
      if (attTeam === 'home') live.stats.homePasses += 2;
      else live.stats.awayPasses += 2;
      live.ballCarrierId = carrier.playerId;
      if (Math.random() < 0.52) {
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'one_two',
          teamId: attClubId,
          playerName: carrier.name,
          text: `TABELA RÁPIDA! ${carrier.name} tabela com ${partner.name}, quebra a linha de marcação e recebe na frente!`,
        });
      }
      positionTeamShape(live, carrier, attTeam, defTeam);
    } else if (buildRoll < 0.41) {
      // Wing Cross + Aerial Header! (Cruzamento na área -> Cabeçada!)
      const isTopWing = Math.random() < 0.5;
      const flankX = attTeam === 'home' ? 84 + Math.random() * 8 : 8 + Math.random() * 8;
      const flankY = isTopWing ? 8 + Math.random() * 9 : 83 + Math.random() * 9;
      const striker = pickRandomFieldDot(live.dots, attTeam, true, carrier.playerId);
      const boxX = attTeam === 'home' ? 91 : 9;
      const boxY = 44 + Math.random() * 12;
      const gkDot = live.dots.find((d) => d.team === defTeam && d.isGK);

      carrier.x = attTeam === 'home' ? Math.max(66, flankX - 10) : Math.min(34, flankX + 10);
      carrier.y = flankY;
      carrier.targetX = flankX;
      carrier.targetY = flankY;
      striker.targetX = boxX;
      striker.targetY = boxY;

      const headerOutcomeRoll = Math.random();
      const headAction: Omit<BallActionVisual, 'progress'> =
        headerOutcomeRoll < 0.36
          ? {
              type: 'save',
              fromX: boxX,
              fromY: boxY,
              toX: attTeam === 'home' ? 95 : 5,
              toY: boxY + (Math.random() > 0.5 ? 4 : -4),
              speed: 0.1,
              isAir: true,
              arcHeight: 12,
              team: attTeam,
              label: 'CABEÇADA!',
            }
          : {
              type: 'header',
              fromX: boxX,
              fromY: boxY,
              toX: attTeam === 'home' ? 99 : 1,
              toY: Math.random() > 0.5 ? 36 : 64,
              speed: 0.092,
              isAir: true,
              arcHeight: 10,
              team: attTeam,
              label: 'CABEÇADA!',
            };

      setBallAction(
        live,
        {
          type: 'cross',
          fromX: flankX,
          fromY: flankY,
          toX: boxX,
          toY: boxY,
          speed: 0.06,
          isAir: true,
          arcHeight: 24,
          curve: isTopWing ? -8 : 8,
          team: attTeam,
          label: 'CRUZAMENTO',
        },
        [headAction]
      );
      if (attTeam === 'home') {
        live.stats.homeCrosses = (live.stats.homeCrosses || 0) + 1;
        live.stats.homePasses += 1;
        live.stats.homeShots += 1;
        if (headerOutcomeRoll < 0.36) {
          live.stats.homeOnTarget += 1;
          live.stats.awaySaves += 1;
        }
      } else {
        live.stats.awayCrosses = (live.stats.awayCrosses || 0) + 1;
        live.stats.awayPasses += 1;
        live.stats.awayShots += 1;
        if (headerOutcomeRoll < 0.36) {
          live.stats.awayOnTarget += 1;
          live.stats.homeSaves += 1;
        }
      }
      live.events.unshift({
        minute: minDisplay,
        addedTime: added,
        type: 'header',
        teamId: attClubId,
        playerName: striker.name,
        text:
          headerOutcomeRoll < 0.36
            ? `Cruzamento perfeito de ${carrier.name}! ${striker.name} sobe mais alto e cabeceia firme para ótima defesa de ${gkDot?.name || 'o goleiro'}!`
            : `${carrier.name} cruza na área para ${striker.name}, que desvia de cabeça para fora com perigo!`,
        isHighlight: headerOutcomeRoll < 0.36,
      });
      positionTeamShape(live, striker, attTeam, defTeam);
    } else if (buildRoll < 0.51) {
      // Clean Tackle / Interception (DESARME LIMPO!)
      const defender = pickRandomFieldDot(live.dots, defTeam, false);
      const midX = clamp((carrier.x + defender.x) / 2, 16, 84);
      const midY = clamp((carrier.y + defender.y) / 2, 14, 86);
      defender.targetX = midX;
      defender.targetY = midY;
      setBallAction(live, {
        type: 'tackle',
        fromX: carrier.x,
        fromY: carrier.y,
        toX: clamp(midX + (defTeam === 'home' ? 10 : -10), 14, 86),
        toY: clamp(midY + (Math.random() - 0.5) * 8, 12, 88),
        speed: 0.08,
        isAir: false,
        team: defTeam,
        label: 'DESARME!',
      });
      if (defTeam === 'home') {
        live.stats.homeTackles = (live.stats.homeTackles || 0) + 1;
        live.homeMomentum = clamp(live.homeMomentum + 4, -50, 50);
      } else {
        live.stats.awayTackles = (live.stats.awayTackles || 0) + 1;
        live.homeMomentum = clamp(live.homeMomentum - 4, -50, 50);
      }
      defender.rating = clamp((defender.rating + 0.15) * 10, 50, 100) / 10;
      live.ballOwnerTeam = defTeam;
      live.ballCarrierId = defender.playerId;
      if (Math.random() < 0.58) {
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'tackle',
          teamId: defClubId,
          playerName: defender.name,
          text: `DESARME LIMPO! ${defender.name} (${defClub?.shortName}) dá o bote na bola, trava ${carrier.name} e retoma a posse!`,
        });
      }
      positionTeamShape(live, defender, defTeam, attTeam);
    } else if (buildRoll < 0.64) {
      // Elevated through-ball / long switch of play (LANÇAMENTO!)
      const receiver = pickRandomFieldDot(live.dots, attTeam, true, carrier.playerId);
      const fromX = carrier.x;
      const fromY = carrier.y;
      const targetX = clamp(attTeam === 'home' ? Math.max(receiver.baseX, 55) + Math.random() * 20 : Math.min(receiver.baseX, 45) - Math.random() * 20, 12, 88);
      const targetY = clamp(16 + Math.random() * 68, 12, 88);
      setBallAction(live, {
        type: 'through_ball',
        fromX,
        fromY,
        toX: targetX,
        toY: targetY,
        speed: 0.052,
        isAir: true,
        arcHeight: 22,
        curve: (Math.random() - 0.5) * 8,
        team: attTeam,
        label: 'LANÇAMENTO',
      });
      if (attTeam === 'home') live.stats.homePasses += 1;
      else live.stats.awayPasses += 1;
      if (Math.random() < 0.34) {
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'through_ball',
          teamId: attClubId,
          playerName: carrier.name,
          text: `Belo lançamento de ${carrier.name} buscando ${receiver.name} em velocidade nas costas da defesa!`,
        });
      }
      live.ballCarrierId = receiver.playerId;
      receiver.targetX = targetX;
      receiver.targetY = targetY;
      positionTeamShape(live, receiver, attTeam, defTeam);
    } else if (buildRoll < 0.72) {
      // Throw-in from top or bottom touchline (Cobrança de Lateral!)
      const isTop = Math.random() < 0.5;
      const lineY = isTop ? 1.2 : 98.8;
      const throwX = clamp(24 + Math.random() * 52, 18, 82);
      const receiver = pickRandomFieldDot(live.dots, attTeam, false, carrier.playerId);
      const targetX = clamp(throwX + (attTeam === 'home' ? 1 : -1) * (6 + Math.random() * 10), 12, 88);
      const targetY = isTop ? 14 + Math.random() * 14 : 72 + Math.random() * 14;

      carrier.x = throwX;
      carrier.y = lineY;
      carrier.targetX = throwX;
      carrier.targetY = lineY;
      receiver.targetX = targetX;
      receiver.targetY = targetY;

      setBallAction(live, {
        type: 'throw_in',
        fromX: throwX,
        fromY: lineY,
        toX: targetX,
        toY: targetY,
        speed: 0.056,
        isAir: true,
        arcHeight: 13,
        team: attTeam,
        label: 'LATERAL',
      });
      if (attTeam === 'home') {
        live.stats.homeThrowIns = (live.stats.homeThrowIns || 0) + 1;
        live.stats.homePasses += 1;
      } else {
        live.stats.awayThrowIns = (live.stats.awayThrowIns || 0) + 1;
        live.stats.awayPasses += 1;
      }
      live.ballCarrierId = receiver.playerId;
      if (Math.random() < 0.58) {
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'throw_in',
          teamId: attClubId,
          playerName: carrier.name,
          text: `Lateral cobrado rápido por ${carrier.name} para ${receiver.name} (${attClub?.shortName}).`,
        });
      }
      positionTeamShape(live, receiver, attTeam, defTeam);
      carrier.targetX = throwX;
      carrier.targetY = lineY;
    } else if (buildRoll < 0.86) {
      // Varied Named Skill Dribble (Pedalada, Elástico, Caneta, Chapéu aéreo, Giro 360°, Drible da Vaca!)
      const carrierPlayer = state.players[carrier.playerId];
      const dribSkill = carrierPlayer?.attributes.dribbling || 12;
      const advance = (attTeam === 'home' ? 1 : -1) * (12 + (dribSkill / 20) * 12);
      const toX = clamp(carrier.x + advance, 10, 88);
      const toY = clamp(carrier.y + (Math.random() - 0.5) * 20, 10, 90);

      const skills = [
        { label: 'PEDALADA!', sway: 4.5, isAir: false, text: 'emenda uma sequência de pedaladas e deixa o marcador tonto' },
        { label: 'ELÁSTICO!', sway: 6.0, isAir: false, text: 'aplica um elástico de cinema e passa limpo pela marcação' },
        { label: 'CANETA!', sway: 2.2, isAir: false, text: 'dá uma caneta desconcertante no meio do gramado' },
        { label: 'CHAPÉU!', sway: 2.6, isAir: true, text: 'aplica um chapéu cinematográfico por cima do adversário' },
        { label: 'GIRO 360°!', sway: 5.2, isAir: false, text: 'faz um giro 360° elegante e abre espaço no ataque' },
        { label: 'DRIBLE DA VACA!', sway: 6.4, isAir: false, text: 'solta um drible da vaca em alta velocidade e dispara na frente' },
      ];
      const sk = skills[Math.floor(Math.random() * skills.length)];
      setBallAction(live, {
        type: 'dribble',
        fromX: carrier.x,
        fromY: carrier.y,
        toX,
        toY,
        speed: sk.isAir ? 0.036 : 0.031,
        isAir: sk.isAir,
        arcHeight: sk.isAir ? 13 : undefined,
        sway: (Math.random() > 0.5 ? 1 : -1) * sk.sway,
        carrierId: carrier.playerId,
        team: attTeam,
        label: sk.label,
      });
      carrier.targetX = toX;
      carrier.targetY = toY;
      if (attTeam === 'home') live.stats.homeDribbles += 1;
      else live.stats.awayDribbles += 1;
      if (Math.random() < 0.55) {
        live.events.unshift({
          minute: minDisplay,
          addedTime: added,
          type: 'dribble',
          teamId: attClubId,
          playerName: carrier.name,
          text: `ESPETÁCULO! ${carrier.name} ${sk.text} pelo ${attClub?.shortName}!`,
        });
      }
      positionTeamShape(live, carrier, attTeam, defTeam);
    } else {
      // Progressive Ball Carry -> Quick Pass to Forward!
      const receiver = pickRandomFieldDot(live.dots, attTeam, true, carrier.playerId);
      const midX = clamp(carrier.x + (attTeam === 'home' ? 11 : -11), 12, 88);
      const midY = clamp(carrier.y + (Math.random() - 0.5) * 10, 10, 90);
      setBallAction(
        live,
        {
          type: 'carry',
          fromX: carrier.x,
          fromY: carrier.y,
          toX: midX,
          toY: midY,
          speed: 0.04,
          isAir: false,
          sway: 1.4,
          carrierId: carrier.playerId,
          team: attTeam,
          label: 'CONDUÇÃO',
        },
        [
          {
            type: 'pass',
            fromX: midX,
            fromY: midY,
            toX: clamp(receiver.x, 12, 88),
            toY: clamp(receiver.y, 10, 90),
            speed: 0.085,
            isAir: false,
            team: attTeam,
            label: 'PASSE',
          },
        ]
      );
      if (attTeam === 'home') live.stats.homePasses += 1;
      else live.stats.awayPasses += 1;
      live.ballCarrierId = receiver.playerId;
      positionTeamShape(live, receiver, attTeam, defTeam);
    }
  }

  // Natural small momentum oscillation + record FM momentum timeline bar
  live.homeMomentum = clamp(live.homeMomentum * 0.96 + (Math.random() - 0.5) * 3, -45, 45);
  const lastEvType = live.events[0]?.type;
  if (!live.momentumTimeline) live.momentumTimeline = [];
  const timelineEvent: 'goal_home' | 'goal_away' | 'red' | 'var' | undefined =
    scored === 'home'
      ? 'goal_home'
      : scored === 'away'
      ? 'goal_away'
      : lastEvType === 'red'
      ? 'red'
      : lastEvType === 'var_review'
      ? 'var'
      : undefined;
  live.momentumTimeline.push({
    minute: minDisplay,
    value: Math.round(live.homeMomentum),
    event: timelineEvent,
  });
  if (live.momentumTimeline.length > 125) live.momentumTimeline.shift();

  // Refresh FM player body language moods & periodic Assistant Manager tactical advice
  updatePlayerMoods(live);
  if (live.minute % 6 === 0 || scored || lastEvType === 'red' || lastEvType === 'yellow') {
    live.assistantTip = computeAssistantTip(live, state, userIsHome);
  }

  const isHighlightMoment = Boolean(
    scored ||
      lastEvType === 'shot_saved' ||
      lastEvType === 'shot_miss' ||
      lastEvType === 'woodwork' ||
      lastEvType === 'corner' ||
      lastEvType === 'red' ||
      lastEvType === 'yellow' ||
      lastEvType === 'own_goal' ||
      lastEvType === 'var_review'
  );

  // Derive sound triggers for stadium reactions
  return {
    scored,
    finished: false,
    halfTime: false,
    throwInEvent: live.ballAction?.type === 'throw_in',
    shotMissEvent: lastEvType === 'shot_miss',
    saveEvent: lastEvType === 'shot_saved',
    woodworkEvent: lastEvType === 'woodwork',
    tackleEvent: live.ballAction?.type === 'tackle',
    cornerEvent: live.ballAction?.type === 'corner',
    goalKickEvent: live.ballAction?.type === 'goal_kick',
    offsideEvent: lastEvType === 'offside',
    foulWhistleEvent: lastEvType === 'foul' || lastEvType === 'yellow' || lastEvType === 'red',
    foulBooEvent: lastEvType === 'red' || lastEvType === 'yellow',
    isHighlightMoment,
    kickEvent:
      live.ballAction?.type === 'goal' ||
      live.ballAction?.type === 'shot' ||
      live.ballAction?.type === 'save' ||
      live.ballAction?.type === 'through_ball' ||
      live.ballAction?.type === 'goal_kick' ||
      live.ballAction?.type === 'cross'
        ? 'hard'
        : 'soft',
  };
}

export function applyTouchlineShout(
  live: LiveMatchState,
  shout: 'encorajar' | 'cobrar' | 'focar' | 'tranquilizar',
  userIsHome: boolean
): void {
  if (live.shoutCooldown > 0) return;
  live.shoutCooldown = 10;

  const delta =
    shout === 'encorajar' ? 11 : shout === 'cobrar' ? 14 : shout === 'focar' ? 9 : 7;
  live.homeMomentum = clamp(live.homeMomentum + (userIsHome ? delta : -delta), -50, 50);

  const labelMap = {
    encorajar: 'Encorajar a equipe ("Vamos lá, continuem pressionando!")',
    cobrar: 'Cobrar mais intensidade ("Precisamos de mais foco e agressividade!")',
    focar: 'Manter concentração ("Organizem as linhas, não deem espaço!")',
    tranquilizar: 'Tranquilizar os jogadores ("Calma com a bola no pé!")',
  };

  live.lastShoutText = labelMap[shout];
  live.events.unshift({
    minute: live.minute,
    type: 'shout',
    text: `Beira de campo: ${labelMap[shout]}`,
  });
}

export type TeamTalkTone = 'inspirar' | 'exigir' | 'elogiar' | 'tranquilizar' | 'foco_defensivo';

export function applyTeamTalk(
  live: LiveMatchState,
  tone: TeamTalkTone,
  userIsHome: boolean,
  phase: 'pre' | 'halftime'
): { headline: string; delta: number; motivatedCount: number } {
  const userGoals = userIsHome ? live.homeGoals : live.awayGoals;
  const oppGoals = userIsHome ? live.awayGoals : live.homeGoals;
  const diff = userGoals - oppGoals;
  const userTeam: 'home' | 'away' = userIsHome ? 'home' : 'away';

  let delta = 8;
  let headline = 'O elenco escutou atentamente as instruções.';

  if (tone === 'inspirar') {
    delta = diff < 0 ? 18 : 13;
    headline =
      phase === 'pre'
        ? 'Vestiário empolgado! Os jogadores entraram no gramado cheios de confiança.'
        : 'Reação forte no vestiário! O time voltou determinado a virar a partida.';
  } else if (tone === 'exigir') {
    if (diff < 0) {
      delta = 20;
      headline = 'Cobrança dura surtiu efeito! Os jogadores reconheceram o erro e prometeram resposta imediata.';
    } else if (diff === 0) {
      delta = 12;
      headline = 'A equipe aceitou a cobrança por mais agressividade e concentração no segundo tempo.';
    } else {
      delta = -4;
      headline = 'Alguns jogadores acharam a cobrança excessiva mesmo vencendo o jogo.';
    }
  } else if (tone === 'elogiar') {
    if (diff > 0) {
      delta = 14;
      headline = 'Sorrisos e moral alta! Os atletas ganharam ainda mais confiança com o reconhecimento.';
    } else if (diff === 0) {
      delta = 6;
      headline = 'Os jogadores gostaram do incentivo, mas sabem que precisam melhorar a finalização.';
    } else {
      delta = -6;
      headline = 'Parte do elenco estranhou o elogio com o time em desvantagem no placar.';
    }
  } else if (tone === 'tranquilizar') {
    delta = diff < 0 ? 11 : 9;
    headline = 'Sem pressão desnecessária: a equipe parece mais leve e focada em trocar passes com calma.';
  } else if (tone === 'foco_defensivo') {
    delta = diff > 0 ? 15 : 8;
    headline = 'Setor defensivo alinhado! O time voltou mais compacto e atento às linhas de marcação.';
  }

  live.homeMomentum = clamp(live.homeMomentum + (userIsHome ? delta : -delta), -50, 50);

  let motivatedCount = 0;
  live.dots.forEach((d) => {
    if (d.team === userTeam && !d.red) {
      if (delta >= 0) {
        d.condition = clamp(d.condition + (phase === 'halftime' ? 3 : 0), 48, 100);
        if (Math.random() < 0.72) {
          d.rating = clamp((d.rating + 0.1) * 10, 50, 100) / 10;
          motivatedCount++;
        }
      } else if (Math.random() < 0.5) {
        d.rating = clamp((d.rating - 0.1) * 10, 50, 100) / 10;
      }
    }
  });

  live.events.unshift({
    minute: live.minute,
    type: 'shout',
    text: `Palestra (${phase === 'pre' ? 'Pré-jogo' : 'Intervalo'}): ${headline}`,
    isHighlight: true,
  });

  return { headline, delta, motivatedCount };
}

export function applyLiveSubstitution(
  live: LiveMatchState,
  state: SaveState,
  team: 'home' | 'away',
  outPlayerId: string,
  inPlayerId: string
): boolean {
  const subsUsed = team === 'home' ? live.homeSubsUsed : live.awaySubsUsed;
  if (subsUsed >= getMaxSubsAllowed(live)) return false;

  const dotIdx = live.dots.findIndex((d) => d.team === team && d.playerId === outPlayerId);
  const benchList = team === 'home' ? live.homeBench : live.awayBench;
  const inPlayer: Player | undefined = state.players[inPlayerId];
  const outPlayer: Player | undefined = state.players[outPlayerId];
  if (dotIdx === -1 || !inPlayer || !outPlayer) return false;
  if (!benchList.includes(inPlayerId)) return false;

  const oldDot = live.dots[dotIdx];
  if (oldDot.red) return false;

  if (!live.subLog) live.subLog = [];
  live.subLog.push({
    outId: outPlayerId,
    outDot: { ...oldDot },
    inId: inPlayerId,
    minute: Math.max(1, Math.min(live.wentToExtraTime ? 120 : 90, live.minute)),
  });

  live.dots[dotIdx] = {
    ...oldDot,
    playerId: inPlayer.id,
    name: inPlayer.name,
    number: inPlayer.number,
    rating: 6.7,
    yellow: false,
    red: false,
    condition: inPlayer.condition,
  };
  if (live.ballCarrierId === outPlayerId) live.ballCarrierId = inPlayerId;

  const isBreakWindow =
    live.phase === 'halftime' || live.phase === 'pre_extra_time' || live.phase === 'extra_halftime';
  if (team === 'home') {
    live.homeSubsUsed += 1;
    if (!isBreakWindow && live.lastHomeSubMinute !== live.minute) {
      live.homeSubWindowsUsed = (live.homeSubWindowsUsed || 0) + 1;
      live.lastHomeSubMinute = live.minute;
    }
    live.homeBench = live.homeBench.filter((id) => id !== inPlayerId);
    live.homeLineup = live.homeLineup.map((id) => (id === outPlayerId ? inPlayerId : id));
  } else {
    live.awaySubsUsed += 1;
    if (!isBreakWindow && live.lastAwaySubMinute !== live.minute) {
      live.awaySubWindowsUsed = (live.awaySubWindowsUsed || 0) + 1;
      live.lastAwaySubMinute = live.minute;
    }
    live.awayBench = live.awayBench.filter((id) => id !== inPlayerId);
    live.awayLineup = live.awayLineup.map((id) => (id === outPlayerId ? inPlayerId : id));
  }

  live.events.unshift({
    minute: live.minute,
    type: 'sub',
    teamId: team === 'home' ? live.homeClubId : live.awayClubId,
    text: `Substituição: sai ${outPlayer.name}, entra ${inPlayer.name} (#${inPlayer.number}).`,
    isHighlight: true,
  });

  if (live.pendingInjury?.playerId === outPlayerId) {
    live.pendingInjury = null;
    live.ballActionLabel = null;
  }

  return true;
}

/** Forces an injured player off when the user chooses to continue short-handed (e.g., no subs left). */
export function removeInjuredPlayerWithoutSub(live: LiveMatchState, state: SaveState): void {
  const inj = live.pendingInjury;
  if (!inj) return;
  const dot = live.dots.find((d) => d.playerId === inj.playerId);
  if (dot) {
    dot.injured = true;
    dot.red = true; // Hidden from pitch rendering
  }
  const clubShort = state.clubs[inj.team === 'home' ? live.homeClubId : live.awayClubId]?.shortName || '';
  live.events.unshift({
    minute: live.minute,
    type: 'injury',
    teamId: inj.team === 'home' ? live.homeClubId : live.awayClubId,
    text: `${inj.playerName} deixa o gramado lesionado e o ${clubShort} segue com um jogador a menos.`,
    isHighlight: true,
  });
  live.pendingInjury = null;
  live.ballActionLabel = null;
}

/**
 * Commits finished live match results into SaveState (stats, standings, finances, inbox, confidence).
 */
export function commitMatchResult(live: LiveMatchState, state: SaveState): void {
  const fixture = state.fixtures.find((f) => f.id === live.fixtureId);
  if (!fixture || fixture.played) return;

  fixture.played = true;
  fixture.homeGoals = live.homeGoals;
  fixture.awayGoals = live.awayGoals;
  fixture.homeXg = live.stats.homeXg;
  fixture.awayXg = live.stats.awayXg;
  fixture.homePossession = live.stats.homePossession;
  fixture.events = [...live.events].reverse();

  fixture.wentToExtraTime = Boolean(live.wentToExtraTime);
  if (live.penaltyShootout?.winner) {
    fixture.penaltyWinnerId =
      live.penaltyShootout.winner === 'home' ? fixture.homeClubId : fixture.awayClubId;
    fixture.homePenalties = live.penaltyShootout.homeScore;
    fixture.awayPenalties = live.penaltyShootout.awayScore;
  } else if ((fixture.stage === 'knockout' || fixture.competition === 'copa_mundial') && live.homeGoals === live.awayGoals) {
    fixture.penaltyWinnerId = Math.random() > 0.45 ? fixture.homeClubId : fixture.awayClubId;
  }

  const fullMinutes = live.wentToExtraTime || live.minute >= 105 ? 120 : 90;
  const subLog = live.subLog || [];
  const subInMinuteById: Record<string, number> = {};
  subLog.forEach((s) => {
    subInMinuteById[s.inId] = s.minute;
  });

  const allEntries: { dot: PitchDot; minutes: number; isStarter: boolean }[] = [];
  subLog.forEach((s) => {
    const startedAt = subInMinuteById[s.outId];
    allEntries.push({
      dot: s.outDot,
      minutes: Math.max(1, startedAt !== undefined ? s.minute - startedAt : s.minute),
      isStarter: startedAt === undefined,
    });
  });
  live.dots.forEach((d) => {
    const startedAt = subInMinuteById[d.playerId];
    allEntries.push({
      dot: d,
      minutes: Math.max(1, startedAt !== undefined ? fullMinutes - startedAt : fullMinutes),
      isStarter: startedAt === undefined,
    });
  });

  const bestEntry = [...allEntries].sort((a, b) => b.dot.rating - a.dot.rating)[0];
  const bestDot = bestEntry?.dot;
  fixture.motmPlayerId = bestDot?.playerId;

  const goalCounts: Record<string, number> = {};
  const assistCounts: Record<string, number> = {};
  live.events.forEach((ev) => {
    if ((ev.type === 'goal' || ev.type === 'penalty_goal') && ev.playerId) {
      goalCounts[ev.playerId] = (goalCounts[ev.playerId] || 0) + 1;
      if (ev.assistName) {
        const entry = allEntries.find((e) => e.dot.name === ev.assistName);
        if (entry) assistCounts[entry.dot.playerId] = (assistCounts[entry.dot.playerId] || 0) + 1;
      }
    }
  });

  const isOfficialMatch = fixture.competition !== 'amistoso';
  const participatedIds = new Set<string>();
  const suspendedNowNames: string[] = [];
  const userClubId = state.manager.clubId;

  allEntries.forEach(({ dot: d, minutes, isStarter }) => {
    const p = state.players[d.playerId];
    if (!p) return;
    participatedIds.add(p.id);
    p.stats.apps += 1;
    if (isStarter) p.stats.starts += 1;
    p.stats.minutes += minutes;
    p.stats.goals += goalCounts[p.id] || 0;
    p.stats.assists += assistCounts[p.id] || 0;
    if (d.yellow) {
      p.stats.yellowCards += 1;
      if (isOfficialMatch && (!d.red || d.injured) && p.stats.yellowCards % 3 === 0) {
        p.suspendedMatches += 1;
        if (p.clubId === userClubId) {
          suspendedNowNames.push(`${p.name} (3º amarelo)`);
        }
      }
    }
    if (d.red && !d.injured) {
      p.stats.redCards += 1;
      if (isOfficialMatch) {
        p.suspendedMatches += 1;
        if (p.clubId === userClubId) {
          suspendedNowNames.push(`${p.name} (cartão vermelho)`);
        }
      }
    }
    if (d.isGK) {
      const conceded = d.team === 'home' ? live.awayGoals : live.homeGoals;
      if (conceded === 0 && minutes >= 45) p.stats.cleanSheets += 1;
    }
    p.stats.ratingSum += d.rating;
    p.stats.ratingCount += 1;
    p.form = [...p.form.slice(-4), d.rating];
    const travelFatigue = live.isInternationalTrip && d.team === 'away' ? 4 : 0;
    p.condition = Math.round(clamp(d.condition - travelFatigue, 55, 98));
  });

  // Apply any in-match injuries directly to player records
  if (live.injuriesLog && live.injuriesLog.length > 0) {
    live.injuriesLog.forEach((rec) => {
      const pl = state.players[rec.playerId];
      if (!pl) return;
      if (rec.injuryDays > (pl.injuryDays || 0)) {
        pl.injuryDays = rec.injuryDays;
        pl.injuryName = rec.injuryName;
      }
    });
  }

  // Serve suspensions for players from both clubs who sat out this official fixture
  if (isOfficialMatch) {
    Object.values(state.players).forEach((p) => {
      if (
        (p.clubId === fixture.homeClubId || p.clubId === fixture.awayClubId) &&
        !participatedIds.has(p.id) &&
        p.suspendedMatches > 0
      ) {
        p.suspendedMatches = Math.max(0, p.suspendedMatches - 1);
      }
    });
  }

  const userIsHome = fixture.homeClubId === userClubId;
  const userGoals = userIsHome ? live.homeGoals : live.awayGoals;
  const oppGoals = userIsHome ? live.awayGoals : live.homeGoals;
  const oppClub = state.clubs[userIsHome ? fixture.awayClubId : fixture.homeClubId];
  const userClub = state.clubs[userClubId];

  state.careerStats.played += 1;
  state.careerStats.goalsFor += userGoals;
  state.careerStats.goalsAgainst += oppGoals;

  const matchOutcome: 'win' | 'draw' | 'loss' =
    userGoals > oppGoals ? 'win' : userGoals === oppGoals ? 'draw' : 'loss';
  if (matchOutcome === 'win') state.careerStats.won += 1;
  else if (matchOutcome === 'draw') state.careerStats.drawn += 1;
  else state.careerStats.lost += 1;

  if (isOfficialMatch) {
    evaluateUserBoardConfidence(state, matchOutcome, oppClub?.reputation ?? 60);
  }

  if (userIsHome) {
    const gateReceipt = Math.round(userClub.stadiumCapacity * (22 + Math.random() * 8));
    userClub.balance += gateReceipt;
  }

  const penSuffix =
    fixture.homePenalties !== undefined && fixture.awayPenalties !== undefined
      ? ` (pên. ${fixture.homePenalties}–${fixture.awayPenalties})`
      : fixture.wentToExtraTime
      ? ' (prorr.)'
      : '';
  const resultLabel =
    fixture.penaltyWinnerId
      ? fixture.penaltyWinnerId === userClubId
        ? 'Vitória nos Pênaltis'
        : 'Derrota nos Pênaltis'
      : userGoals > oppGoals
      ? 'Vitória'
      : userGoals === oppGoals
      ? 'Empate'
      : 'Derrota';
  const suspensionNote =
    suspendedNowNames.length > 0
      ? `\n\nSuspensões para o próximo jogo: ${suspendedNowNames.join(', ')}.`
      : '';
  state.inbox.unshift({
    id: `msg_post_${fixture.id}`,
    date: state.currentDate,
    from: 'Imprensa Esportiva',
    role: 'Resumo Pós-Jogo',
    subject: `${resultLabel}: ${userClub.shortName} ${userGoals} × ${oppGoals} ${oppClub?.shortName}${penSuffix}`,
    body: `Encerrado no ${state.clubs[fixture.homeClubId]?.stadium}. Craque da partida: ${bestDot?.name || 'Destaque coletivo'} (nota ${bestDot?.rating.toFixed(1) || '7.2'}).\n\nxG: ${live.stats.homeXg.toFixed(2)} – ${live.stats.awayXg.toFixed(2)} · Posse: ${live.stats.homePossession}% – ${100 - live.stats.homePossession}% · Finalizações: ${live.stats.homeShots} – ${live.stats.awayShots} · Passes: ${live.stats.homePasses} – ${live.stats.awayPasses} · Escanteios: ${live.stats.homeCorners} – ${live.stats.awayCorners} · Impedimentos: ${live.stats.homeOffsides} – ${live.stats.awayOffsides} · Cartões: ${live.stats.homeYellows}A/${live.stats.homeReds}V – ${live.stats.awayYellows}A/${live.stats.awayReds}V.${suspensionNote}`,
    category: 'imprensa',
    read: false,
  });

  checkAndAdvanceCupRounds(state);
}
