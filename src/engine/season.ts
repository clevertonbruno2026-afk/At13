import { buildInitialClubsAndPlayers, INITIAL_CLUBS, LEAGUES, SERIE_D_GROUP_MAP, STATE_COMPETITIONS } from '../data/clubs';
import {
  Club,
  CompetitionType,
  ContinentId,
  Fixture,
  FormationId,
  InboxMessage,
  LeagueId,
  ManagerProfile,
  MatchEvent,
  NewsSubscriptionsState,
  Player,
  PositionCode,
  SaveState,
  ScoutAssignment,
  SeasonAwardsRecord,
  SeasonAwardWinner,
  StandingRow,
  StateCompId,
  TacticsConfig,
  TimelineEvent,
} from '../types/fm';
import { clamp, estimateMarketValue, estimateWeeklySalary, FORMATIONS, formatMoney, generateAttributes, getPlayerPersonality, getScoutEstimate, positionFitScore } from './attributes';
import { advanceInternationalDay, advanceInternationalSeason, ensureInternationalState, ensureU20Squads } from './international';
import { advanceJobMarketDay, ensureJobMarketState } from './jobMarket';
import { evaluateStaffAtSeasonEnd, getStaffBonuses, getStaffRecommendations } from './staff';
import { generateDailyJournalistNews, inferClubRegion, pickJournalist } from './journalism';

const SAVE_KEY = 'pro_manager_27_save_v5';

export const ALL_DATABASE_COUNTRIES: { id: string; continent: ContinentId; label: string }[] = [
  // América do Sul (CONMEBOL)
  { id: 'Brasil', continent: 'america_sul', label: 'Brasil' },
  { id: 'Argentina', continent: 'america_sul', label: 'Argentina' },
  { id: 'Uruguai', continent: 'america_sul', label: 'Uruguai' },
  { id: 'Paraguai', continent: 'america_sul', label: 'Paraguai' },
  { id: 'Chile', continent: 'america_sul', label: 'Chile' },
  { id: 'Equador', continent: 'america_sul', label: 'Equador' },
  { id: 'Bolívia', continent: 'america_sul', label: 'Bolívia' },
  { id: 'Colômbia', continent: 'america_sul', label: 'Colômbia' },
  { id: 'Peru', continent: 'america_sul', label: 'Peru' },
  { id: 'Venezuela', continent: 'america_sul', label: 'Venezuela' },
  // Europa (UEFA)
  { id: 'Inglaterra', continent: 'europa', label: 'Inglaterra' },
  { id: 'Espanha', continent: 'europa', label: 'Espanha' },
  { id: 'Itália', continent: 'europa', label: 'Itália' },
  { id: 'Alemanha', continent: 'europa', label: 'Alemanha' },
  { id: 'França', continent: 'europa', label: 'França' },
  { id: 'Portugal', continent: 'europa', label: 'Portugal' },
  { id: 'Holanda', continent: 'europa', label: 'Holanda' },
  { id: 'Bélgica', continent: 'europa', label: 'Bélgica' },
  { id: 'Turquia', continent: 'europa', label: 'Turquia' },
  { id: 'Escócia', continent: 'europa', label: 'Escócia' },
  { id: 'Grécia', continent: 'europa', label: 'Grécia' },
  { id: 'Áustria', continent: 'europa', label: 'Áustria' },
  { id: 'Suíça', continent: 'europa', label: 'Suíça' },
  { id: 'Dinamarca', continent: 'europa', label: 'Dinamarca' },
  { id: 'Noruega', continent: 'europa', label: 'Noruega' },
  { id: 'Suécia', continent: 'europa', label: 'Suécia' },
  // América do Norte & Central (CONCACAF)
  { id: 'Estados Unidos', continent: 'america_norte', label: 'Estados Unidos' },
  { id: 'Canadá', continent: 'america_norte', label: 'Canadá' },
  { id: 'México', continent: 'america_norte', label: 'México' },
  { id: 'Costa Rica', continent: 'america_norte', label: 'Costa Rica' },
  // Ásia (AFC)
  { id: 'Arábia Saudita', continent: 'asia', label: 'Arábia Saudita' },
  { id: 'Japão', continent: 'asia', label: 'Japão' },
  { id: 'China', continent: 'asia', label: 'China' },
  // África (CAF)
  { id: 'África do Sul', continent: 'africa', label: 'África do Sul' },
  { id: 'Egito', continent: 'africa', label: 'Egito' },
  { id: 'Marrocos', continent: 'africa', label: 'Marrocos' },
  { id: 'Tunísia', continent: 'africa', label: 'Tunísia' },
  { id: 'Argélia', continent: 'africa', label: 'Argélia' },
  { id: 'RD Congo', continent: 'africa', label: 'RD Congo' },
  { id: 'Tanzânia', continent: 'africa', label: 'Tanzânia' },
  { id: 'Angola', continent: 'africa', label: 'Angola' },
  { id: 'Costa do Marfim', continent: 'africa', label: 'Costa do Marfim' },
  // Oceania (OFC)
  { id: 'Austrália', continent: 'oceania', label: 'Austrália' },
  { id: 'Nova Zelândia', continent: 'oceania', label: 'Nova Zelândia' },
];

export const DEFAULT_ACTIVE_COUNTRIES = ALL_DATABASE_COUNTRIES.map((c) => c.id);

export type CupMetaId =
  | 'supercopa_brasil'
  | 'copa_brasil'
  | 'libertadores'
  | 'sulamericana'
  | 'champions_league'
  | 'europa_league'
  | 'conference_league'
  | 'uefa_super_cup'
  | 'fa_cup'
  | 'efl_cup'
  | 'copa_del_rey'
  | 'coppa_italia'
  | 'dfb_pokal'
  | 'coupe_france'
  | 'taca_portugal'
  | 'concacaf_champions'
  | 'afc_champions'
  | 'caf_champions'
  | 'ofc_champions'
  | 'copa_mundial';

export const CUP_META: Record<
  CupMetaId,
  { name: string; shortName: string; formatSummary: string; color: string }
> = {
  supercopa_brasil: {
    name: 'Supercopa do Brasil',
    shortName: 'Supercopa',
    formatSummary: 'Final única em Brasília (Mané Garrincha) • Campeão Brasileiro × Campeão da Copa do Brasil',
    color: '#fbbf24',
  },
  copa_brasil: {
    name: 'Copa do Brasil',
    shortName: 'Copa do Brasil',
    formatSummary: '32 clubes • Mata-mata nacional (Dezesseis-avos → Oitavas → Quartas → Semi → Final)',
    color: '#10b981',
  },
  libertadores: {
    name: 'CONMEBOL Libertadores',
    shortName: 'Libertadores',
    formatSummary: '16 clubes sul-americanos • 4 Grupos (A–D) → Quartas → Semi → Final',
    color: '#eab308',
  },
  sulamericana: {
    name: 'CONMEBOL Sul-Americana',
    shortName: 'Sul-Americana',
    formatSummary: '16 clubes • Mata-mata continental (Oitavas → Quartas → Semi → Final)',
    color: '#38bdf8',
  },
  champions_league: {
    name: 'UEFA Champions League',
    shortName: 'Champions',
    formatSummary: '16 potências europeias • 4 Grupos (A–D) → Quartas → Semi → Final',
    color: '#818cf8',
  },
  europa_league: {
    name: 'UEFA Europa League',
    shortName: 'Europa League',
    formatSummary: '16 clubes europeus • 4 Grupos (A–D) → Quartas → Semi → Final',
    color: '#f97316',
  },
  conference_league: {
    name: 'UEFA Conference League',
    shortName: 'Conference',
    formatSummary: '16 clubes europeus • Mata-mata continental (Oitavas → Quartas → Semi → Final)',
    color: '#22c55e',
  },
  uefa_super_cup: {
    name: 'UEFA Super Cup',
    shortName: 'Supercopa UEFA',
    formatSummary: 'Final única europeia • Confronto entre duas potências da UEFA',
    color: '#a78bfa',
  },
  fa_cup: {
    name: 'Emirates FA Cup',
    shortName: 'FA Cup',
    formatSummary: '32 clubes ingleses (1ª a 4ª divisão) • Mata-mata tradicional',
    color: '#e11d48',
  },
  efl_cup: {
    name: 'Carabao Cup (EFL Cup)',
    shortName: 'EFL Cup',
    formatSummary: '16 clubes ingleses • Mata-mata da Liga Inglesa',
    color: '#10b981',
  },
  copa_del_rey: {
    name: 'Copa del Rey',
    shortName: 'Copa del Rey',
    formatSummary: '16 clubes espanhóis (LaLiga e LaLiga 2) • Mata-mata',
    color: '#f59e0b',
  },
  coppa_italia: {
    name: 'Coppa Italia',
    shortName: 'Coppa Italia',
    formatSummary: '16 clubes italianos (Serie A e Serie B) • Mata-mata',
    color: '#3b82f6',
  },
  dfb_pokal: {
    name: 'DFB-Pokal',
    shortName: 'DFB-Pokal',
    formatSummary: '16 clubes alemães (Bundesliga e 2. Bundesliga) • Mata-mata',
    color: '#ef4444',
  },
  coupe_france: {
    name: 'Coupe de France',
    shortName: 'Coupe France',
    formatSummary: '16 clubes franceses (Ligue 1 e Ligue 2) • Mata-mata',
    color: '#0ea5e9',
  },
  taca_portugal: {
    name: 'Taça de Portugal',
    shortName: 'Taça Portugal',
    formatSummary: '16 clubes portugueses (Liga Portugal) • Mata-mata',
    color: '#16a34a',
  },
  concacaf_champions: {
    name: 'CONCACAF Champions Cup',
    shortName: 'CONCACAF',
    formatSummary: '16 clubes da América do Norte & Central (MLS, Liga MX, Costa Rica)',
    color: '#facc15',
  },
  afc_champions: {
    name: 'AFC Champions League Elite',
    shortName: 'AFC Champions',
    formatSummary: '16 clubes asiáticos (Arábia Saudita, Japão, China)',
    color: '#06b6d4',
  },
  caf_champions: {
    name: 'CAF Champions League',
    shortName: 'CAF Champions',
    formatSummary: '16 clubes africanos (África do Sul e Elite da África)',
    color: '#22c55e',
  },
  ofc_champions: {
    name: 'OFC Champions League',
    shortName: 'OFC Champions',
    formatSummary: '8 clubes da Oceania (Austrália e Nova Zelândia)',
    color: '#38bdf8',
  },
  copa_mundial: {
    name: 'Copa Mundial de Clubes',
    shortName: 'Mundial',
    formatSummary: '16 campeões e potências dos 6 continentes • Oitavas → Quartas → Semi → Final',
    color: '#f59e0b',
  },
};

const FOOT_CODES = ['Direito', 'Esquerdo', 'Ambidestro'] as const;
const STAGE_CODES = ['group', 'quadrangular', 'knockout', 'league'] as const;
const INITIAL_CLUB_MAP = new Map<string, Club>(INITIAL_CLUBS.map((c) => [c.id, c]));

export function saveGameState(state: SaveState): boolean {
  try {
    const userClubId = state.manager.clubId;
    const dict: string[] = [];
    const dictMap = new Map<string, number>();
    const intern = (s: string): number => {
      const existing = dictMap.get(s);
      if (existing !== undefined) return existing;
      const idx = dict.length;
      dict.push(s);
      dictMap.set(s, idx);
      return idx;
    };

    // Compact fixtures as tuples with interned strings (full object only for user matches with events)
    const compactFixtures = state.fixtures.map((f) => {
      const keepEvents =
        (f.homeClubId === userClubId || f.awayClubId === userClubId) && f.events && f.events.length > 0;
      if (keepEvents) return f;
      const base: any[] = [
        f.id,
        intern(f.competition),
        f.round,
        intern(f.roundLabel),
        intern(f.date),
        intern(f.homeClubId),
        intern(f.awayClubId),
      ];
      const stageIdx = f.stage ? STAGE_CODES.indexOf(f.stage) : -1;
      const hasResultOrMeta =
        f.played ||
        f.homeGoals !== undefined ||
        f.awayGoals !== undefined ||
        !!f.penaltyWinnerId ||
        !!f.motmPlayerId ||
        f.homePenalties !== undefined ||
        f.awayPenalties !== undefined ||
        !!f.wentToExtraTime;
      if (!hasResultOrMeta && stageIdx < 0 && !f.group) return base;
      base.push(f.played ? 1 : 0, stageIdx, f.group ? intern(f.group) : -1);
      if (!hasResultOrMeta) return base;
      base.push(
        f.homeGoals ?? null,
        f.awayGoals ?? null,
        f.homeXg ?? null,
        f.awayXg ?? null,
        f.homePossession ?? null,
        f.penaltyWinnerId ? intern(f.penaltyWinnerId) : -1,
        f.motmPlayerId ? intern(f.motmPlayerId) : -1
      );
      if (
        f.homePenalties !== undefined ||
        f.awayPenalties !== undefined ||
        !!f.wentToExtraTime
      ) {
        base.push(
          f.homePenalties ?? null,
          f.awayPenalties ?? null,
          f.wentToExtraTime ? 1 : 0
        );
      }
      return base;
    });

    // Compact players as flat array of tuples with interned strings & omitted trailing defaults
    const compactPlayers: any[][] = [];
    const playerIdxMap = new Map<string, number>();
    for (const [id, p] of Object.entries(state.players)) {
      playerIdxMap.set(id, compactPlayers.length);
      const s = p.stats;
      const hasStats =
        s.apps !== 0 ||
        s.starts !== 0 ||
        s.minutes !== 0 ||
        s.goals !== 0 ||
        s.assists !== 0 ||
        s.yellowCards !== 0 ||
        s.redCards !== 0 ||
        s.cleanSheets !== 0 ||
        s.xg !== 0 ||
        s.ratingSum !== 0 ||
        s.ratingCount !== 0;
      const row: any[] = [
        id,
        intern(p.clubId),
        p.name,
        p.number,
        intern(p.position),
        p.altPositions.length ? p.altPositions.map(intern) : 0,
        p.age,
        intern(p.nationality),
        FOOT_CODES.indexOf(p.preferredFoot),
        p.overall,
        p.potential,
        p.marketValue,
        p.salary,
        p.contractUntil,
        p.morale,
        p.condition,
        p.sharpness,
      ];
      const keepAttrs = p.clubId === userClubId;
      const hasMeta =
        !!p.loan ||
        !!p.pendingRegistration ||
        !!p.pendingRegistrationReason ||
        !!p.playingTimePromise ||
        (p.careerApps || 0) > 0 ||
        (p.careerGoals || 0) > 0 ||
        (p.careerAssists || 0) > 0 ||
        !!p.releaseClause ||
        !!p.sellOnPercent ||
        !!p.sellOnClubId ||
        !!p.preContractClubId ||
        keepAttrs;
      const hasTail =
        p.injuryDays !== 0 ||
        !!p.injuryName ||
        p.suspendedMatches !== 0 ||
        p.transferListed ||
        !!p.isYouth ||
        (p.individualFocus && p.individualFocus !== 'nenhum') ||
        hasStats ||
        p.form.length > 0 ||
        hasMeta;
      if (hasTail) {
        row.push(
          p.injuryDays,
          p.injuryName ? intern(p.injuryName) : -1,
          p.suspendedMatches,
          (p.transferListed ? 1 : 0) | (p.isYouth ? 2 : 0) | (p.pendingRegistration ? 4 : 0),
          intern(p.individualFocus || 'nenhum'),
          hasStats
            ? [
                s.apps,
                s.starts,
                s.minutes,
                s.goals,
                s.assists,
                s.yellowCards,
                s.redCards,
                s.cleanSheets,
                s.xg,
                s.ratingSum,
                s.ratingCount,
              ]
            : 0,
          p.form.length ? p.form : 0
        );
        if (hasMeta) {
          const meta: Record<string, any> = {
            loan: p.loan,
            regReason: p.pendingRegistrationReason,
            promise: p.playingTimePromise,
            ca: p.careerApps,
            cg: p.careerGoals,
            cas: p.careerAssists,
            rc: p.releaseClause,
            soPct: p.sellOnPercent,
            soClub: p.sellOnClubId,
            pre: p.preContractClubId,
          };
          if (keepAttrs) meta.attrs = p.attributes;
          row.push(meta);
        }
      }
      compactPlayers.push(row);
    }

    // Compact tactics per club (intern enums & reference players by integer index)
    const pRef = (pid: string): number | string => playerIdxMap.get(pid) ?? pid;
    const compactTactics: Record<string, any[]> = {};
    for (const [cid, t] of Object.entries(state.tactics)) {
      const flags =
        (t.counterAttack ? 1 : 0) |
        (t.playOutFromBack ? 2 : 0) |
        (t.tightMarking ? 4 : 0);
      const row: any[] = [
        intern(t.formation),
        t.startingXI.map(pRef),
        t.bench.map(pRef),
        intern(t.mentality),
        intern(t.passingStyle),
        intern(t.pressing),
        intern(t.defensiveLine),
        intern(t.tempo),
        flags,
        pRef(t.captainId),
        pRef(t.penaltyTakerId),
        pRef(t.freeKickTakerId),
        pRef(t.cornerTakerId),
        t.familiarity,
      ];
      if (t.outOfPossessionFormation || t.outOfPossessionPressing || t.outOfPossessionLine) {
        row.push(
          t.outOfPossessionFormation ? intern(t.outOfPossessionFormation) : -1,
          t.outOfPossessionPressing ? intern(t.outOfPossessionPressing) : -1,
          t.outOfPossessionLine ? intern(t.outOfPossessionLine) : -1
        );
      }
      compactTactics[cid] = row;
    }

    // Compact clubs as dynamic deltas over INITIAL_CLUBS (full object fallback for non-seed clubs)
    const compactClubs: Record<string, any> = {};
    for (const [cid, c] of Object.entries(state.clubs)) {
      if (INITIAL_CLUB_MAP.has(cid)) {
        const row: any[] = [
          intern(c.leagueId),
          c.reputation,
          c.transferBudget,
          c.wageBudget,
          c.balance,
          intern(c.objective),
          c.boardConfidence,
          c.fanConfidence,
        ];
        if (c.debtBalance || c.monthlyLoanPayment) {
          row.push(c.debtBalance || 0, c.monthlyLoanPayment || 0);
        }
        compactClubs[cid] = row;
      } else {
        compactClubs[cid] = c;
      }
    }

    const payload = {
      ...state,
      inbox: state.inbox.slice(0, 60),
      version: 7,
      d: dict,
      clubs: compactClubs,
      fixtures: compactFixtures,
      players: compactPlayers,
      tactics: compactTactics,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (e) {
    console.warn('Falha ao salvar carreira no localStorage:', e);
    return false;
  }
}

export function loadGameState(): SaveState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as any;
    if (!parsed || !parsed.manager || !parsed.clubs || !parsed.players) return null;

    if ((parsed.version === 7 || parsed.version === 6) && Array.isArray(parsed.d)) {
      const d = parsed.d as string[];
      const getS = (idx: number): string => (idx >= 0 && idx < d.length ? d[idx] : '');

      // Decode v6 fixtures
      if (Array.isArray(parsed.fixtures)) {
        parsed.fixtures = parsed.fixtures.map((item: any) => {
          if (!Array.isArray(item)) return item;
          const fx: Fixture = {
            id: item[0],
            competition: getS(item[1]) as CompetitionType,
            round: item[2],
            roundLabel: getS(item[3]),
            date: getS(item[4]),
            homeClubId: getS(item[5]),
            awayClubId: getS(item[6]),
            played: item.length > 7 ? item[7] === 1 : false,
          };
          if (item.length > 8 && item[8] >= 0) fx.stage = STAGE_CODES[item[8]];
          if (item.length > 9 && item[9] >= 0) fx.group = getS(item[9]);
          if (item.length > 10 && item[10] !== null && item[10] !== undefined) fx.homeGoals = item[10];
          if (item.length > 11 && item[11] !== null && item[11] !== undefined) fx.awayGoals = item[11];
          if (item.length > 12 && item[12] !== null && item[12] !== undefined) fx.homeXg = item[12];
          if (item.length > 13 && item[13] !== null && item[13] !== undefined) fx.awayXg = item[13];
          if (item.length > 14 && item[14] !== null && item[14] !== undefined) fx.homePossession = item[14];
          if (item.length > 15 && item[15] >= 0) fx.penaltyWinnerId = getS(item[15]);
          if (item.length > 16 && item[16] !== null && item[16] !== undefined) {
            if (typeof item[16] === 'number') {
              if (item[16] >= 0) fx.motmPlayerId = getS(item[16]);
            } else if (item[16]) {
              fx.motmPlayerId = item[16];
            }
          }
          if (item.length > 17 && item[17] !== null && item[17] !== undefined) fx.homePenalties = item[17];
          if (item.length > 18 && item[18] !== null && item[18] !== undefined) fx.awayPenalties = item[18];
          if (item.length > 19 && item[19]) fx.wentToExtraTime = true;
          return fx;
        });
      }

      // Decode v7 dynamic clubs delta over INITIAL_CLUBS
      if (parsed.clubs && typeof parsed.clubs === 'object') {
        const decodedClubs: Record<string, Club> = {};
        for (const [cid, val] of Object.entries(parsed.clubs as Record<string, any>)) {
          if (Array.isArray(val)) {
            const baseClub = INITIAL_CLUB_MAP.get(cid);
            if (!baseClub) continue;
            const c: Club = {
              ...baseClub,
              leagueId: getS(val[0]) as LeagueId,
              reputation: val[1],
              transferBudget: val[2],
              wageBudget: val[3],
              balance: val[4],
              objective: getS(val[5]),
              boardConfidence: val[6],
              fanConfidence: val[7],
            };
            if (val.length > 8 && val[8]) c.debtBalance = val[8];
            if (val.length > 9 && val[9]) c.monthlyLoanPayment = val[9];
            decodedClubs[cid] = c;
          } else {
            decodedClubs[cid] = val as Club;
          }
        }
        parsed.clubs = decodedClubs;
      }

      // Decode v6/v7 players
      const decodedPlayers: Record<string, Player> = {};
      const playerIdsByIdx: string[] = [];
      if (Array.isArray(parsed.players)) {
        for (const val of parsed.players) {
          const id = val[0] as string;
          playerIdsByIdx.push(id);
          const pos = getS(val[4]) as PositionCode;
          const age = val[6] as number;
          const overall = val[9] as number;
          const hasTail = val.length > 17;
          const flags = hasTail ? (val[20] as number) : 0;
          const st = hasTail && Array.isArray(val[22]) ? val[22] : null;
          const p: Player = {
            id,
            clubId: getS(val[1]),
            name: val[2],
            number: val[3],
            position: pos,
            altPositions: Array.isArray(val[5]) ? val[5].map((i: number) => getS(i) as PositionCode) : [],
            age,
            nationality: getS(val[7]),
            preferredFoot: FOOT_CODES[val[8]] || 'Direito',
            overall,
            potential: val[10],
            marketValue: val[11],
            salary: val[12],
            contractUntil: val[13],
            morale: val[14],
            condition: val[15],
            sharpness: val[16],
            injuryDays: hasTail ? val[17] : 0,
            suspendedMatches: hasTail ? val[19] : 0,
            transferListed: (flags & 1) !== 0,
            individualFocus: hasTail ? ((getS(val[21]) as Player['individualFocus']) || 'nenhum') : 'nenhum',
            attributes: generateAttributes(id, pos, overall, age),
            stats: st
              ? {
                  apps: st[0],
                  starts: st[1],
                  minutes: st[2],
                  goals: st[3],
                  assists: st[4],
                  yellowCards: st[5],
                  redCards: st[6],
                  cleanSheets: st[7],
                  xg: st[8],
                  ratingSum: st[9],
                  ratingCount: st[10],
                }
              : {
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
            form: hasTail && Array.isArray(val[23]) ? val[23] : [],
          };
          if (hasTail && val[18] >= 0) p.injuryName = getS(val[18]);
          if ((flags & 2) !== 0) p.isYouth = true;
          if ((flags & 4) !== 0) p.pendingRegistration = true;
          if (hasTail && val[24] && typeof val[24] === 'object') {
            if (val[24].loan) p.loan = val[24].loan;
            if (val[24].regReason) p.pendingRegistrationReason = val[24].regReason;
            if (val[24].promise) p.playingTimePromise = val[24].promise;
            if (val[24].ca) p.careerApps = val[24].ca;
            if (val[24].cg) p.careerGoals = val[24].cg;
            if (val[24].cas) p.careerAssists = val[24].cas;
            if (val[24].rc) p.releaseClause = val[24].rc;
            if (val[24].soPct) p.sellOnPercent = val[24].soPct;
            if (val[24].soClub) p.sellOnClubId = val[24].soClub;
            if (val[24].pre) p.preContractClubId = val[24].pre;
            if (val[24].attrs && typeof val[24].attrs === 'object') {
              p.attributes = val[24].attrs;
            }
          }
          decodedPlayers[id] = p;
        }
      }
      parsed.players = decodedPlayers;

      // Decode v6/v7 tactics
      const fromPRef = (r: any): string => (typeof r === 'number' ? playerIdsByIdx[r] || '' : r);
      if (parsed.tactics && typeof parsed.tactics === 'object') {
        const decodedTactics: Record<string, TacticsConfig> = {};
        for (const [cid, val] of Object.entries(parsed.tactics as Record<string, any>)) {
          if (Array.isArray(val)) {
            const flags = val[8] as number;
            const tacObj: TacticsConfig = {
              formation: getS(val[0]) as FormationId,
              startingXI: (val[1] || []).map(fromPRef).filter(Boolean),
              bench: (val[2] || []).map(fromPRef).filter(Boolean),
              mentality: getS(val[3]) as TacticsConfig['mentality'],
              passingStyle: getS(val[4]) as TacticsConfig['passingStyle'],
              pressing: getS(val[5]) as TacticsConfig['pressing'],
              defensiveLine: getS(val[6]) as TacticsConfig['defensiveLine'],
              tempo: getS(val[7]) as TacticsConfig['tempo'],
              counterAttack: (flags & 1) !== 0,
              playOutFromBack: (flags & 2) !== 0,
              tightMarking: (flags & 4) !== 0,
              captainId: fromPRef(val[9]),
              penaltyTakerId: fromPRef(val[10]),
              freeKickTakerId: fromPRef(val[11]),
              cornerTakerId: fromPRef(val[12]),
              familiarity: val[13],
            };
            if (val.length > 14 && typeof val[14] === 'number' && val[14] >= 0) {
              tacObj.outOfPossessionFormation = getS(val[14]) as FormationId;
            }
            if (val.length > 15 && typeof val[15] === 'number' && val[15] >= 0) {
              tacObj.outOfPossessionPressing = getS(val[15]) as TacticsConfig['pressing'];
            }
            if (val.length > 16 && typeof val[16] === 'number' && val[16] >= 0) {
              tacObj.outOfPossessionLine = getS(val[16]) as TacticsConfig['defensiveLine'];
            }
            decodedTactics[cid] = tacObj;
          } else {
            decodedTactics[cid] = val as TacticsConfig;
          }
        }
        parsed.tactics = decodedTactics;
      }

      delete parsed.d;
      parsed.version = 7;
      const loaded = parsed as SaveState;
      const intl = ensureInternationalState(loaded);
      if (intl.activeWindow) {
        Object.values(intl.teams).forEach((t) => {
          t.squadIds.forEach((pid) => {
            if (loaded.players[pid]) loaded.players[pid].calledUpFor = t.name;
          });
        });
      }
      ensureJobMarketState(loaded);
      ensureU20Squads(loaded);
      return loaded;
    }

    if (parsed.version !== 5) return null;

    // Legacy v5 decoder
    if (Array.isArray(parsed.fixtures)) {
      parsed.fixtures = parsed.fixtures.map((item: any) => {
        if (!Array.isArray(item)) return item;
        const fx: Fixture = {
          id: item[0],
          competition: item[1],
          round: item[2],
          roundLabel: item[3],
          date: item[4],
          homeClubId: item[5],
          awayClubId: item[6],
          played: item[7] === 1,
        };
        if (item[8] >= 0) fx.stage = STAGE_CODES[item[8]];
        if (item[9]) fx.group = item[9];
        if (item[10] !== null && item[10] !== undefined) fx.homeGoals = item[10];
        if (item[11] !== null && item[11] !== undefined) fx.awayGoals = item[11];
        if (item[12] !== null && item[12] !== undefined) fx.homeXg = item[12];
        if (item[13] !== null && item[13] !== undefined) fx.awayXg = item[13];
        if (item[14] !== null && item[14] !== undefined) fx.homePossession = item[14];
        if (item[15]) fx.penaltyWinnerId = item[15];
        if (item[16]) fx.motmPlayerId = item[16];
        return fx;
      });
    }

    const decodedPlayers: Record<string, Player> = {};
    for (const [id, val] of Object.entries(parsed.players as Record<string, any>)) {
      if (Array.isArray(val)) {
        const st = Array.isArray(val[22]) ? val[22] : null;
        const pos = val[3] as PositionCode;
        const overall = val[8] as number;
        const age = val[5] as number;
        const p: Player = {
          id,
          clubId: val[0],
          name: val[1],
          number: val[2],
          position: pos,
          altPositions: Array.isArray(val[4]) ? val[4] : [],
          age,
          nationality: val[6],
          preferredFoot: FOOT_CODES[val[7]] || 'Direito',
          overall,
          potential: val[9],
          marketValue: val[10],
          salary: val[11],
          contractUntil: val[12],
          morale: val[13],
          condition: val[14],
          sharpness: val[15],
          injuryDays: val[16],
          suspendedMatches: val[18],
          transferListed: val[19] === 1,
          individualFocus: val[21] || 'nenhum',
          attributes: generateAttributes(id, pos, overall, age),
          stats: st
            ? {
                apps: st[0],
                starts: st[1],
                minutes: st[2],
                goals: st[3],
                assists: st[4],
                yellowCards: st[5],
                redCards: st[6],
                cleanSheets: st[7],
                xg: st[8],
                ratingSum: st[9],
                ratingCount: st[10],
              }
            : {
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
          form: Array.isArray(val[23]) ? val[23] : [],
        };
        if (val[17]) p.injuryName = val[17];
        if (val[20] === 1) p.isYouth = true;
        decodedPlayers[id] = p;
      } else {
        if (!val.attributes) {
          val.attributes = generateAttributes(val.id, val.position, val.overall, val.age);
        }
        decodedPlayers[id] = val as Player;
      }
    }
    parsed.players = decodedPlayers;
    return parsed as SaveState;
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem('pro_manager_27_save_v4');
    localStorage.removeItem('fm27_manager_pro_save_v3');
    localStorage.removeItem('fm27_manager_pro_save_v2');
    localStorage.removeItem('fm27_manager_pro_save_v1');
  } catch {
    // ignore
  }
}

export function logTimelineEvent(
  state: SaveState,
  category: TimelineEvent['category'],
  title: string,
  detail: string
): void {
  if (!state.timeline) state.timeline = [];
  state.timeline.unshift({
    id: `tl_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    date: state.currentDate,
    category,
    title,
    detail,
  });
  if (state.timeline.length > 80) state.timeline.length = 80;
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function pickBestLineup(
  clubId: string,
  formation: FormationId,
  players: Record<string, Player>
): { startingXI: string[]; bench: string[] } {
  const squad = Object.values(players).filter(
    (p) => p.clubId === clubId && p.injuryDays <= 0 && p.suspendedMatches <= 0 && !p.pendingRegistration
  );
  const allClub = Object.values(players).filter((p) => p.clubId === clubId);
  const pool = squad.length >= 11 ? squad : allClub;

  const slots = FORMATIONS[formation];
  const chosen = new Set<string>();
  const startingXI: string[] = [];

  for (const slot of slots) {
    let best: Player | null = null;
    let bestScore = -1;
    for (const p of pool) {
      if (chosen.has(p.id)) continue;
      const fit = positionFitScore(p.position, slot.label, p.altPositions);
      const fitness = 0.72 + (p.condition / 100) * 0.28;
      const score = p.overall * fit * fitness;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      chosen.add(best.id);
      startingXI.push(best.id);
    }
  }

  const bench = pool
    .filter((p) => !chosen.has(p.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 7)
    .map((p) => p.id);

  return { startingXI, bench };
}

/**
 * Ensures a club's lineup contains only players who currently belong to the club
 * and (when autoReplaceUnavailable is true) are fit & unsuspended.
 */
export function ensureValidClubLineup(
  clubId: string,
  state: SaveState,
  autoReplaceUnavailable = true
): TacticsConfig | undefined {
  const tac = state.tactics[clubId];
  const club = state.clubs[clubId];
  if (!tac || !club) return tac;

  const isInvalid = (id: string) => {
    const p = state.players[id];
    if (!p || p.clubId !== clubId) return true;
    if (autoReplaceUnavailable && (p.injuryDays > 0 || p.suspendedMatches > 0 || p.pendingRegistration)) return true;
    return false;
  };

  const hasInvalidXI = tac.startingXI.length < 11 || tac.startingXI.some(isInvalid);
  const xiSetCurrent = new Set(tac.startingXI);
  const hasInvalidBench = tac.bench.some((id) => isInvalid(id) || xiSetCurrent.has(id));
  if (hasInvalidXI || hasInvalidBench) {
    const picked = pickBestLineup(clubId, tac.formation, state.players);
    if (hasInvalidXI) tac.startingXI = picked.startingXI;
    const xiSet = new Set(tac.startingXI);
    if (hasInvalidXI || hasInvalidBench) {
      tac.bench = picked.bench.filter((id) => !xiSet.has(id)).slice(0, 7);
    }
    if (!tac.startingXI.includes(tac.captainId)) tac.captainId = tac.startingXI[0] || '';
    if (!tac.startingXI.includes(tac.penaltyTakerId)) tac.penaltyTakerId = tac.startingXI[0] || '';
    if (!tac.startingXI.includes(tac.freeKickTakerId)) tac.freeKickTakerId = tac.startingXI[0] || '';
    if (!tac.startingXI.includes(tac.cornerTakerId)) tac.cornerTakerId = tac.startingXI[0] || '';
  }
  return tac;
}

export function generateDefaultTactics(
  club: Club,
  players: Record<string, Player>
): TacticsConfig {
  const formation = club.defaultFormation || '4-3-3';
  const { startingXI, bench } = pickBestLineup(club.id, formation, players);
  const xiPlayers = startingXI.map((id) => players[id]).filter(Boolean);

  const captain = [...xiPlayers].sort((a, b) => b.attributes.leadership + b.age * 0.25 - (a.attributes.leadership + a.age * 0.25))[0];
  const penTaker = [...xiPlayers].sort((a, b) => b.attributes.finishing + b.attributes.composure - (a.attributes.finishing + a.attributes.composure))[0];
  const fkTaker = [...xiPlayers].sort((a, b) => b.attributes.setPieces + b.attributes.passing - (a.attributes.setPieces + a.attributes.passing))[0];
  const cornerTaker = [...xiPlayers].sort((a, b) => b.attributes.crossing + b.attributes.setPieces - (a.attributes.crossing + a.attributes.setPieces))[0];

  return {
    formation,
    startingXI,
    bench,
    mentality: club.reputation >= 85 ? 'ofensiva' : 'equilibrada',
    passingStyle: club.reputation >= 86 ? 'curto' : 'misto',
    pressing: club.reputation >= 84 ? 'alta' : 'media',
    defensiveLine: club.reputation >= 86 ? 'alta' : 'normal',
    tempo: 'normal',
    counterAttack: club.reputation < 84,
    playOutFromBack: club.reputation >= 80,
    tightMarking: false,
    captainId: captain?.id || startingXI[0] || '',
    penaltyTakerId: penTaker?.id || startingXI[0] || '',
    freeKickTakerId: fkTaker?.id || startingXI[0] || '',
    cornerTakerId: cornerTaker?.id || startingXI[0] || '',
    familiarity: 72,
  };
}

function buildMatchDates(
  startDate: string,
  totalRounds: number,
  intervalDays: number,
  pauseWindow?: { start: string; end: string }
): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  for (let i = 0; i < totalRounds; i++) {
    if (pauseWindow && cursor >= pauseWindow.start && cursor <= pauseWindow.end) {
      cursor = pauseWindow.end;
    }
    dates.push(cursor);
    cursor = addDays(cursor, intervalDays);
  }
  return dates;
}

function generateRoundRobinFixtures(
  clubIds: string[],
  competition: CompetitionType,
  startDate: string,
  intervalDays = 6,
  options?: {
    doubleRound?: boolean;
    stage?: Fixture['stage'];
    group?: string;
    roundPrefix?: string;
    idSuffix?: string;
    pauseWindow?: { start: string; end: string };
  }
): Fixture[] {
  const doubleRound = options?.doubleRound ?? true;
  const stage = options?.stage ?? 'league';
  const group = options?.group;
  const roundPrefix = options?.roundPrefix ?? 'Rodada';
  const idSuffix = options?.idSuffix ? `_${options.idSuffix}` : '';

  const list = [...clubIds];
  if (list.length < 2) return [];
  if (list.length % 2 === 1) list.push('__BYE__');
  const n = list.length;
  const halfRounds = n - 1;
  const totalRounds = doubleRound ? halfRounds * 2 : halfRounds;
  const roundDates = buildMatchDates(startDate, totalRounds, intervalDays, options?.pauseWindow);
  const fixtures: Fixture[] = [];

  for (let round = 0; round < totalRounds; round++) {
    const isSecondHalf = round >= halfRounds;
    const matchDate = roundDates[round];

    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a === '__BYE__' || b === '__BYE__') continue;
      const home = isSecondHalf ? b : a;
      const away = isSecondHalf ? a : b;
      fixtures.push({
        id: `${competition}${idSuffix}_r${round + 1}_${i}`,
        competition,
        stage,
        group,
        round: round + 1,
        roundLabel: group ? `Grupo ${group} • ${roundPrefix} ${round + 1}` : `${roundPrefix} ${round + 1}`,
        date: matchDate,
        homeClubId: home,
        awayClubId: away,
        played: false,
      });
    }

    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  return fixtures;
}

const STATE_2027_SCHEDULE: Partial<Record<StateCompId, { start: string; endGroup: string }>> = {
  pernambucano: { start: '01-02', endGroup: '02-14' },
  mineiro: { start: '01-03', endGroup: '02-21' },
  cearense: { start: '01-03', endGroup: '02-21' },
  goiano: { start: '01-03', endGroup: '02-21' },
  paranaense: { start: '01-03', endGroup: '02-21' },
  paulistao: { start: '01-09', endGroup: '02-14' },
  gaucho: { start: '01-09', endGroup: '02-21' },
  baiano: { start: '01-09', endGroup: '02-21' },
  catarinense: { start: '01-09', endGroup: '02-21' },
  paraense: { start: '01-09', endGroup: '02-21' },
  alagoano: { start: '01-09', endGroup: '02-21' },
  potiguar: { start: '01-09', endGroup: '02-21' },
  amazonense: { start: '01-09', endGroup: '02-21' },
  matogrossense: { start: '01-09', endGroup: '02-21' },
  candango: { start: '01-09', endGroup: '02-21' },
  maranhense: { start: '01-09', endGroup: '02-21' },
  sergipano: { start: '01-09', endGroup: '02-21' },
  piauiense: { start: '01-09', endGroup: '02-21' },
  sulmatogrossense: { start: '01-09', endGroup: '02-21' },
  acreano: { start: '01-09', endGroup: '02-21' },
  capixaba: { start: '01-12', endGroup: '02-23' },
  carioca: { start: '01-13', endGroup: '02-21' },
  paraibano: { start: '01-16', endGroup: '02-24' },
};

// Generates a conflict-free 16-club round-robin matrix with 15 disjoint rounds of 8 matches
function buildRoundRobinRounds(clubIds: string[]): [string, string][][] {
  const list = [...clubIds];
  if (list.length % 2 === 1) list.push('__BYE__');
  const n = list.length;
  const rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== '__BYE__' && b !== '__BYE__') pairs.push([a, b]);
    }
    rounds.push(pairs);
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return rounds;
}

function pairMatches(pair: [string, string], a: string, b: string): boolean {
  return (pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a);
}

// Reorders rounds so desired single match(es) land on specific round indices while keeping a valid round-robin
function assignRoundDateMap(
  rounds: [string, string][][],
  desired: { roundIdx: number; a: string; b: string; forceHome?: string }[]
): [string, string][][] {
  const out = rounds.map((r) => r.map((p): [string, string] => [p[0], p[1]]));
  for (const d of desired) {
    if (d.roundIdx < 0 || d.roundIdx >= out.length) continue;
    const foundIdx = out.findIndex((r) => r.some((p) => pairMatches(p, d.a, d.b)));
    if (foundIdx === -1) continue;
    if (foundIdx !== d.roundIdx) {
      const tmp = out[d.roundIdx];
      out[d.roundIdx] = out[foundIdx];
      out[foundIdx] = tmp;
    }
    if (d.forceHome) {
      const m = out[d.roundIdx].find((p) => pairMatches(p, d.a, d.b));
      if (m && m[0] !== d.forceHome) {
        const tmp = m[0];
        m[0] = m[1];
        m[1] = tmp;
      }
    }
  }
  return out;
}

/**
 * Paulistão 2027 — Real FPF "Champions League" League Phase:
 * 16 clubs, 8 rounds (09/01 to 14/02/2027), exact Round 1 clashes and ALL 6 exact classic dates.
 * Every club plays exactly 8 unique matches with zero conflicts.
 */
function generatePaulistao2027Fixtures(year: number, clubIds: string[]): Fixture[] {
  const lockedRounds: { date: string; altDate?: string; pairs: [string, string][] }[] = [
    // R1 (09/01 e 10/01/2027) — Real FPF opening round
    {
      date: `${year}-01-09`,
      altDate: `${year}-01-10`,
      pairs: [
        ['corinthians', 'novorizontino'],
        ['ferroviaria', 'portuguesa'],
        ['santos', 'guarani'],
        ['sao_paulo', 'mirassol'],
        ['palmeiras', 'ponte_preta'],
        ['bragantino', 'botafogo_sp'],
        ['santo_andre', 'sao_bernardo'],
        ['ituano', 'inter_limeira'],
      ],
    },
    // R2 (13/01/2027) — Palmeiras × Santos
    { date: `${year}-01-13`, pairs: [['palmeiras', 'santos']] },
    // R3 (17/01/2027) — São Paulo × Corinthians
    { date: `${year}-01-17`, pairs: [['sao_paulo', 'corinthians']] },
    // R4 (20/01/2027) — Santos × São Paulo
    { date: `${year}-01-20`, pairs: [['santos', 'sao_paulo']] },
    // R5 (24/01/2027) — Corinthians × Santos
    { date: `${year}-01-24`, pairs: [['corinthians', 'santos']] },
    // R6 (31/01/2027) — Palmeiras × Corinthians
    { date: `${year}-01-31`, pairs: [['palmeiras', 'corinthians']] },
    // R7 (06/02/2027) — São Paulo × Palmeiras
    { date: `${year}-02-06`, pairs: [['sao_paulo', 'palmeiras']] },
    // R8 (14/02/2027) — Closing round of league phase
    { date: `${year}-02-14`, pairs: [] },
  ];

  const valid = new Set(clubIds);
  const usedKey = new Set<string>();
  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const fixtures: Fixture[] = [];

  // Record locked pairs first so later rounds never repeat them
  lockedRounds.forEach((lr) => {
    lr.pairs = lr.pairs.filter(([a, b]) => valid.has(a) && valid.has(b));
    lr.pairs.forEach(([a, b]) => usedKey.add(pairKey(a, b)));
  });

  // Fill remaining slots in each round using deterministic backtracking (guaranteed perfect matching of 16)
  const fillRound = (already: [string, string][]): [string, string][] | null => {
    const busy = new Set<string>();
    already.forEach(([a, b]) => {
      busy.add(a);
      busy.add(b);
    });
    const remaining = clubIds.filter((id) => !busy.has(id));
    const added: [string, string][] = [];

    const backtrack = (rem: string[]): boolean => {
      if (rem.length === 0) return true;
      const first = rem[0];
      for (let i = 1; i < rem.length; i++) {
        const opp = rem[i];
        const k = pairKey(first, opp);
        if (usedKey.has(k)) continue;
        usedKey.add(k);
        added.push([first, opp]);
        const nextRem = rem.filter((_, idx) => idx !== 0 && idx !== i);
        if (backtrack(nextRem)) return true;
        added.pop();
        usedKey.delete(k);
      }
      return false;
    };

    if (!backtrack(remaining)) return null;
    return [...already, ...added];
  };

  lockedRounds.forEach((lr, rIdx) => {
    const completed = fillRound(lr.pairs) || lr.pairs;
    completed.forEach(([home, away], mIdx) => {
      // Split Round 1 realistically across Sat 09/01 and Sun 10/01, and move Palmeiras' R5 match off Supercopa day (24/01)
      let date =
        rIdx === 0 && lr.altDate && (home === 'santos' || home === 'sao_paulo' || home === 'santo_andre' || home === 'ituano')
          ? lr.altDate
          : lr.date;
      if (rIdx === 4 && (home === 'palmeiras' || away === 'palmeiras') && !(home === 'corinthians' && away === 'santos')) {
        date = `${year}-01-22`;
      }
      fixtures.push({
        id: `paulistao_r${rIdx + 1}_${mIdx}_${year}`,
        competition: 'paulistao',
        stage: 'group',
        round: rIdx + 1,
        roundLabel: `Rodada ${rIdx + 1}`,
        date,
        homeClubId: home,
        awayClubId: away,
        played: false,
      });
    });
  });

  return fixtures;
}

function generateStateChampionshipFixtures(
  clubs: Record<string, Club>,
  seasonStartJan: string
): { fixtures: Fixture[]; stateGroups: Record<string, Record<string, string>> } {
  const year = Number(seasonStartJan.slice(0, 4));
  const fixtures: Fixture[] = [];
  const stateGroups: Record<string, Record<string, string>> = {};
  const stateIds = Object.keys(STATE_COMPETITIONS).filter((id) => id !== 'copa_nordeste') as StateCompId[];

  // Real 2027 key dates / opening matches per federation
  const realKeyDates: Partial<
    Record<StateCompId, { roundIdx: number; a: string; b: string; forceHome?: string }[]>
  > = {
    baiano: [
      // Real 2027 Ba-Vi on Round 5 (23/01/2027, Arena Fonte Nova)
      { roundIdx: 4, a: 'bahia', b: 'vitoria', forceHome: 'bahia' },
    ],
    paranaense: [
      { roundIdx: 0, a: 'sao_joseense', b: 'cascavel', forceHome: 'sao_joseense' },
      { roundIdx: 2, a: 'coritiba', b: 'parana', forceHome: 'coritiba' },
      { roundIdx: 3, a: 'athletico_pr', b: 'coritiba', forceHome: 'athletico_pr' },
    ],
    goiano: [
      // Real 2027 Round 2: Vila Nova × Goiás
      { roundIdx: 1, a: 'vila_nova', b: 'goias', forceHome: 'vila_nova' },
    ],
    carioca: [
      { roundIdx: 0, a: 'flamengo', b: 'boavista_rj', forceHome: 'flamengo' },
    ],
    mineiro: [
      { roundIdx: 0, a: 'atletico_mg', b: 'itabirito', forceHome: 'atletico_mg' },
    ],
    gaucho: [
      { roundIdx: 0, a: 'gremio', b: 'ypiranga', forceHome: 'gremio' },
    ],
    pernambucano: [
      { roundIdx: 0, a: 'sport', b: 'decisao_pe', forceHome: 'sport' },
    ],
    cearense: [
      { roundIdx: 0, a: 'ferroviario', b: 'floresta', forceHome: 'ferroviario' },
    ],
    catarinense: [
      { roundIdx: 0, a: 'santa_catarina', b: 'brusque', forceHome: 'santa_catarina' },
    ],
    alagoano: [
      { roundIdx: 0, a: 'murici', b: 'csa', forceHome: 'murici' },
    ],
    paraense: [
      { roundIdx: 0, a: 'cameta', b: 'castanhal', forceHome: 'cameta' },
    ],
    potiguar: [
      { roundIdx: 0, a: 'abc', b: 'laguna_rn', forceHome: 'abc' },
    ],
  };

  // Explicit exact Round 1 pairings (guaranteed disjoint clubs!) for real 2027 openers
  const exactOpeners: Partial<Record<StateCompId, { pairs: [string, string][]; altDate?: string; altHome?: string[] }>> = {
    carioca: {
      pairs: [
        ['botafogo', 'sampaio_correa_rj'],
        ['fluminense', 'volta_redonda'],
        ['vasco', 'madureira'],
        ['bangu', 'portuguesa_rj'],
        ['flamengo', 'boavista_rj'],
        ['nova_iguacu', 'marica'],
      ],
      altDate: `${year}-01-14`,
      altHome: ['bangu', 'flamengo'],
    },
    mineiro: {
      pairs: [
        ['pouso_alegre', 'america_mg'],
        ['tombense', 'democrata_gv'],
        ['ipatinga', 'athletic_mg'],
        ['betim', 'uberlandia'],
        ['villa_nova_mg', 'cruzeiro'],
        ['atletico_mg', 'itabirito'],
      ],
      altDate: `${year}-01-06`,
      altHome: ['betim', 'villa_nova_mg', 'atletico_mg'],
    },
    gaucho: {
      pairs: [
        ['sao_jose_rs', 'internacional'],
        ['gremio', 'ypiranga'],
        ['monsoon', 'brasil_pelotas'],
        ['guarany_bage', 'juventude'],
        ['caxias', 'novo_hamburgo'],
        ['avenida_rs', 'pelotas'],
      ],
      altDate: `${year}-01-10`,
      altHome: ['guarany_bage', 'caxias', 'avenida_rs'],
    },
    pernambucano: {
      pairs: [
        ['sport', 'decisao_pe'],
        ['nautico', 'central'],
        ['santa_cruz', 'petrolina'],
        ['retro', 'maguary'],
        ['afogados', 'jaguar_pe'],
      ],
      altDate: `${year}-01-03`,
      altHome: ['nautico', 'afogados'],
    },
    cearense: {
      pairs: [
        ['ferroviario', 'floresta'],
        ['horizonte', 'ceara'],
        ['maracana_ce', 'iguatu'],
        ['fortaleza', 'tirol_ce'],
        ['barbalha', 'cariri'],
      ],
      altDate: `${year}-01-05`,
      altHome: ['ferroviario', 'horizonte'],
    },
  };

  for (const stateId of stateIds) {
    const participants = Object.values(clubs)
      .filter((c) => c.stateCompId === stateId)
      .sort((a, b) => b.reputation - a.reputation);

    if (participants.length < 2) continue;

    if (stateId === 'paulistao' && participants.length === 16) {
      fixtures.push(...generatePaulistao2027Fixtures(year, participants.map((c) => c.id)));
      continue;
    }

    const sched = STATE_2027_SCHEDULE[stateId] || { start: '01-09', endGroup: '02-21' };
    const startDate = `${year}-${sched.start}`;
    const endDate = `${year}-${sched.endGroup}`;
    const isDouble = stateId === 'piauiense' || stateId === 'sulmatogrossense' || stateId === 'acreano';
    const baseRounds = buildRoundRobinRounds(participants.map((c) => c.id));
    const orderedFirst = realKeyDates[stateId]
      ? assignRoundDateMap(baseRounds, realKeyDates[stateId]!)
      : baseRounds;

    let allRounds: [string, string][][] = isDouble
      ? [
          ...orderedFirst,
          ...orderedFirst.map((r) => r.map(([h, a]): [string, string] => [a, h])),
        ]
      : orderedFirst;

    // Exact opener matrix: order circle-method vertices so Round 1 IS cleanOpener, guaranteeing a complete conflict-free N-1 round-robin
    const opener = exactOpeners[stateId];
    if (opener && !isDouble) {
      const validIds = new Set(participants.map((c) => c.id));
      const cleanOpener = opener.pairs.filter(([a, b]) => validIds.has(a) && validIds.has(b));
      const usedInOpener = new Set(cleanOpener.flatMap(([a, b]) => [a, b]));
      if (cleanOpener.length * 2 === participants.length && usedInOpener.size === participants.length) {
        const n = participants.length;
        const orderedIds = new Array<string>(n);
        cleanOpener.forEach(([home, away], k) => {
          orderedIds[k] = home;
          orderedIds[n - 1 - k] = away;
        });
        const openerRounds = buildRoundRobinRounds(orderedIds);
        allRounds = realKeyDates[stateId]
          ? assignRoundDateMap(
              openerRounds,
              realKeyDates[stateId]!.filter((d) => d.roundIdx > 0)
            )
          : openerRounds;
      }
    }

    const totalRounds = allRounds.length;
    const spanDays = Math.max(
      totalRounds * 3,
      Math.round((new Date(endDate + 'T12:00:00').getTime() - new Date(startDate + 'T12:00:00').getTime()) / 86_400_000)
    );
    const stepDays = totalRounds > 1 ? Math.max(3, Math.floor(spanDays / (totalRounds - 1))) : 0;

    allRounds.forEach((pairs, rIdx) => {
      const defaultDate = addDays(startDate, rIdx * stepDays);
      // Pin Ba-Vi exact date on 23/01/2027, Atletiba on 16/01/2027, Coritiba x Paraná on 13/01/2027
      let roundDate = defaultDate;
      if (stateId === 'baiano' && rIdx === 4) roundDate = `${year}-01-23`;
      if (stateId === 'paranaense' && rIdx === 2) roundDate = `${year}-01-13`;
      if (stateId === 'paranaense' && rIdx === 3) roundDate = `${year}-01-16`;

      pairs.forEach(([home, away], mIdx) => {
        const matchDate =
          rIdx === 0 && opener?.altDate && opener.altHome?.includes(home) ? opener.altDate : roundDate;
        fixtures.push({
          id: `${stateId}_r${rIdx + 1}_${mIdx}_${year}`,
          competition: stateId,
          stage: 'group',
          round: rIdx + 1,
          roundLabel: `Rodada ${rIdx + 1}`,
          date: matchDate,
          homeClubId: home,
          awayClubId: away,
          played: false,
        });
      });
    });
  }

  return { fixtures, stateGroups };
}

function generateSerieDFixtures(
  serieDClubs: Club[],
  startDate: string
): { fixtures: Fixture[]; serieDGroups: Record<string, string> } {
  const groupKeys = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
  const groups: Record<string, string[]> = {
    A1: [],
    A2: [],
    A3: [],
    A4: [],
    A5: [],
    A6: [],
    A7: [],
    A8: [],
  };
  const serieDGroups: Record<string, string> = {};

  // Use official CBF regional group map first; distribute any newly relegated clubs evenly
  const unassigned: Club[] = [];
  for (const club of serieDClubs) {
    const mapped = SERIE_D_GROUP_MAP[club.id];
    if (mapped && groups[mapped]) {
      groups[mapped].push(club.id);
      serieDGroups[club.id] = mapped;
    } else {
      unassigned.push(club);
    }
  }
  unassigned.forEach((club) => {
    const target = [...groupKeys].sort((a, b) => groups[a].length - groups[b].length)[0];
    groups[target].push(club.id);
    serieDGroups[club.id] = target;
  });

  const fixtures: Fixture[] = [];
  for (const gKey of groupKeys) {
    if (groups[gKey].length < 2) continue;
    fixtures.push(
      ...generateRoundRobinFixtures(groups[gKey], 'serie_d', startDate, 7, {
        doubleRound: true,
        stage: 'group',
        group: gKey,
        idSuffix: `g${gKey}`,
      })
    );
  }

  return { fixtures, serieDGroups };
}

function generateCupRoundOne(clubs: Record<string, Club>, startDate: string): Fixture[] {
  const byCont: Record<ContinentId, Club[]> = {
    europa: [],
    america_sul: [],
    america_norte: [],
    asia: [],
    africa: [],
    oceania: [],
  };
  Object.values(clubs).forEach((c) => {
    const cont = LEAGUES[c.leagueId]?.continent;
    if (cont && byCont[cont]) byCont[cont].push(c);
  });
  (Object.keys(byCont) as ContinentId[]).forEach((cont) => {
    byCont[cont].sort((a, b) => b.reputation - a.reputation);
  });

  // Balanced quotas across all 6 continents (falls back to top global clubs if fewer active)
  const quotas: [ContinentId, number][] = [
    ['europa', 5],
    ['america_sul', 4],
    ['america_norte', 2],
    ['asia', 2],
    ['africa', 2],
    ['oceania', 1],
  ];
  const picked: string[] = [];
  const pickedSet = new Set<string>();
  for (const [cont, count] of quotas) {
    for (const c of byCont[cont].slice(0, count)) {
      if (!pickedSet.has(c.id)) {
        picked.push(c.id);
        pickedSet.add(c.id);
      }
    }
  }
  const fallback = Object.values(clubs)
    .sort((a, b) => b.reputation - a.reputation)
    .map((c) => c.id);
  for (const id of fallback) {
    if (picked.length >= 16) break;
    if (!pickedSet.has(id)) {
      picked.push(id);
      pickedSet.add(id);
    }
  }
  const top16 = picked.slice(0, 16);

  const shuffled = [...top16].sort((a, b) => (a > b ? 1 : -1));
  const pairs: Fixture[] = [];
  for (let i = 0; i < Math.floor(shuffled.length / 2); i++) {
    pairs.push({
      id: `copa_mundial_r1_${i}`,
      competition: 'copa_mundial',
      stage: 'knockout',
      round: 1,
      roundLabel: 'Oitavas de Final',
      date: addDays(startDate, 24),
      homeClubId: shuffled[i],
      awayClubId: shuffled[shuffled.length - 1 - i],
      played: false,
    });
  }
  return pairs;
}

function generateGroupCupFixtures(
  clubIds: string[],
  competition: 'libertadores' | 'champions_league' | 'europa_league',
  startDate: string,
  intervalDays = 14
): { fixtures: Fixture[]; groups: Record<string, string> } {
  const uniqueIds = Array.from(new Set(clubIds)).slice(0, 16);
  const groupKeys = ['A', 'B', 'C', 'D'];
  const bucket: Record<string, string[]> = { A: [], B: [], C: [], D: [] };
  const groups: Record<string, string> = {};

  // Snake-seed into 4 balanced groups of 4
  uniqueIds.forEach((id, idx) => {
    const row = Math.floor(idx / 4);
    const col = row % 2 === 0 ? idx % 4 : 3 - (idx % 4);
    const gKey = groupKeys[col];
    bucket[gKey].push(id);
    groups[id] = gKey;
  });

  const fixtures: Fixture[] = [];
  for (const gKey of groupKeys) {
    if (bucket[gKey].length < 2) continue;
    fixtures.push(
      ...generateRoundRobinFixtures(bucket[gKey], competition, startDate, intervalDays, {
        doubleRound: true,
        stage: 'group',
        group: gKey,
        idSuffix: `g${gKey}`,
      })
    );
  }
  return { fixtures, groups };
}

function generateKnockoutPairs(
  clubIds: string[],
  competition: CompetitionType,
  matchDate: string,
  roundLabel: string
): Fixture[] {
  const list = Array.from(new Set(clubIds));
  const count = Math.floor(list.length / 2);
  const fixtures: Fixture[] = [];
  for (let i = 0; i < count; i++) {
    fixtures.push({
      id: `${competition}_ko_r1_${i}_${matchDate.slice(0, 4)}`,
      competition,
      stage: 'knockout',
      round: 1,
      roundLabel,
      date: matchDate,
      homeClubId: list[i],
      awayClubId: list[list.length - 1 - i],
      played: false,
    });
  }
  return fixtures;
}

function generateSeasonFixtures(
  clubs: Record<string, Club>,
  seasonYear: number,
  options?: {
    activeCountries?: string[];
    supercopaPair?: [string, string];
    libertadoresOverride?: string[];
  }
): {
  fixtures: Fixture[];
  stateGroups: Record<string, Record<string, string>>;
  serieDGroups: Record<string, string>;
  cupGroups: Record<string, Record<string, string>>;
} {
  const activeSet = new Set(
    options?.activeCountries && options.activeCountries.length > 0
      ? options.activeCountries
      : DEFAULT_ACTIVE_COUNTRIES
  );
  const isCountryActive = (country: string) => activeSet.has(country);

  const hasBrazil = isCountryActive('Brasil');
  const hasArgentina = isCountryActive('Argentina');
  const hasConmebolOther = ['Bolívia', 'Chile', 'Colômbia', 'Equador', 'Paraguai', 'Peru', 'Uruguai', 'Venezuela'].some(isCountryActive);
  const euroCountries = ['Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França', 'Portugal', 'Holanda', 'Bélgica', 'Turquia', 'Escócia', 'Grécia', 'Áustria', 'Suíça', 'Dinamarca', 'Noruega', 'Suécia'];
  const hasEurope = euroCountries.some(isCountryActive);
  const hasNorthAmerica = ['Estados Unidos', 'Canadá', 'México', 'Costa Rica'].some(isCountryActive);
  const hasAsia = ['Arábia Saudita', 'Japão', 'China'].some(isCountryActive);
  const africaEliteCountries = ['Egito', 'Marrocos', 'Tunísia', 'Argélia', 'RD Congo', 'Tanzânia', 'Angola', 'Costa do Marfim'];
  const hasAfrica = ['África do Sul', ...africaEliteCountries].some(isCountryActive);
  const hasOceania = ['Austrália', 'Nova Zelândia'].some(isCountryActive);

  // Real 2027 CBF calendar dates (including FIFA Women's World Cup pause in Brazil: 17 Jun – 28 Jul 2027)
  const janStart = `${seasonYear}-01-10`;
  const serieAStart = `${seasonYear}-01-27`;
  const serieBStart = `${seasonYear}-03-20`;
  const serieCDStart = `${seasonYear}-04-04`;
  const euStart = `${seasonYear}-08-15`;
  const cbfPause = seasonYear === 2027 ? { start: '2027-06-17', end: '2027-07-28' } : undefined;

  const fixtures: Fixture[] = [];
  let stateGroups: Record<string, Record<string, string>> = {};
  let serieDGroups: Record<string, string> = {};
  const cupGroups: Record<string, Record<string, string>> = {};

  if (hasBrazil) {
    // 1) State championships (Jan 10 – Mar 07, real compact cadence)
    const stateRes = generateStateChampionshipFixtures(clubs, janStart);
    fixtures.push(...stateRes.fixtures);
    stateGroups = stateRes.stateGroups;

    // 2) Supercopa do Brasil 2027 (Flamengo × Palmeiras on 2027-01-24, Mané Garrincha)
    const [supH, supA] = options?.supercopaPair || ['flamengo', 'palmeiras'];
    if (clubs[supH] && clubs[supA] && supH !== supA) {
      fixtures.push({
        id: `supercopa_brasil_final_${seasonYear}`,
        competition: 'supercopa_brasil',
        stage: 'knockout',
        round: 1,
        roundLabel: 'Final Única • Mané Garrincha',
        date: `${seasonYear}-01-24`,
        homeClubId: supH,
        awayClubId: supA,
        played: false,
      });
    }

    // 3) Brasileirão Série A (20 clubs, 38 rounds, Jan 27 – Dec 01 with Jun–Jul pause)
    const serieAIds = Object.values(clubs)
      .filter((c) => c.leagueId === 'brasileirao')
      .map((c) => c.id);
    fixtures.push(
      ...generateRoundRobinFixtures(serieAIds, 'brasileirao', serieAStart, 7, {
        pauseWindow: cbfPause,
      })
    );

    // 4) Brasileirão Série B (20 clubs, 38 rounds, Mar 20 – Nov 27)
    const serieBIds = Object.values(clubs)
      .filter((c) => c.leagueId === 'serie_b')
      .map((c) => c.id);
    fixtures.push(
      ...generateRoundRobinFixtures(serieBIds, 'serie_b', serieBStart, 6, {
        pauseWindow: cbfPause,
      })
    );

    // 5) Brasileirão Série C (24 clubs, 23 rounds → Quadrangulares → Final)
    const serieCIds = Object.values(clubs)
      .filter((c) => c.leagueId === 'serie_c')
      .map((c) => c.id);
    fixtures.push(
      ...generateRoundRobinFixtures(serieCIds, 'serie_c', serieCDStart, 6, {
        doubleRound: false,
        stage: 'league',
      })
    );

    // 6) Brasileirão Série D (64 clubs, 8 regional groups A1–A8)
    const serieDClubs = Object.values(clubs).filter((c) => c.leagueId === 'serie_d');
    const serieDRes = generateSerieDFixtures(serieDClubs, addDays(serieCDStart, 1));
    fixtures.push(...serieDRes.fixtures);
    serieDGroups = serieDRes.serieDGroups;

    // 7) Copa do Brasil 2027 (32 Brazilian clubs, Feb 03 start)
    const copaBrPool = [
      ...serieAIds,
      ...Object.values(clubs)
        .filter((c) => c.leagueId === 'serie_b')
        .sort((a, b) => b.reputation - a.reputation)
        .slice(0, 12)
        .map((c) => c.id),
    ].slice(0, 32);
    if (copaBrPool.length >= 16) {
      fixtures.push(
        ...generateKnockoutPairs(copaBrPool, 'copa_brasil', `${seasonYear}-02-03`, 'Dezesseis-avos de Final')
      );
    }
  }

  // 8) South American domestic leagues (Argentina & CONMEBOL Elite)
  if (hasArgentina) {
    const argIds = Object.values(clubs)
      .filter((c) => c.leagueId === 'argentina_elite')
      .map((c) => c.id);
    if (argIds.length >= 2) {
      fixtures.push(...generateRoundRobinFixtures(argIds, 'argentina_elite', `${seasonYear}-02-07`, 14));
    }
  }
  if (hasConmebolOther) {
    const conIds = Object.values(clubs)
      .filter((c) => c.leagueId === 'conmebol_elite' && isCountryActive(c.country))
      .map((c) => c.id);
    if (conIds.length >= 2) {
      fixtures.push(...generateRoundRobinFixtures(conIds, 'conmebol_elite', `${seasonYear}-02-08`, 14));
    }
  }

  // National leagues for all other active CONMEBOL associations.
  const southAmericanLeagueIds = Object.values(LEAGUES)
    .filter((league) =>
      league.continent === 'america_sul' &&
      league.tier !== undefined &&
      league.tier <= 2 &&
      !['Brasil', 'América do Sul'].includes(league.country) &&
      activeSet.has(league.country) &&
      !['argentina_elite', 'conmebol_elite'].includes(league.id)
    )
    .map((league) => league.id);
  southAmericanLeagueIds.forEach((leagueId) => {
    const league = LEAGUES[leagueId];
    const ids = Object.values(clubs).filter((club) => club.leagueId === leagueId).map((club) => club.id);
    if (ids.length >= 2) {
      const monthStart = league.tier === 1 ? '02-01' : '02-21';
      // Large 30-36 club divisions play a single round-robin (29/35 dates) so the full league finishes in-year.
      const useSingleRound = ids.length > 20;
      const spacing = useSingleRound ? (ids.length > 30 ? 8 : 9) : 7;
      fixtures.push(
        ...generateRoundRobinFixtures(ids, leagueId, `${seasonYear}-${monthStart}`, spacing, {
          doubleRound: !useSingleRound,
        })
      );
    }
  });

  // 9) CONMEBOL Libertadores 2027 (16 real qualifiers, 4 groups A–D × 4)
  if (hasBrazil || hasArgentina || hasConmebolOther) {
    const defaultLib2027 = [
      'palmeiras',
      'flamengo',
      'river_plate',
      'boca_juniors',
      'fluminense',
      'cruzeiro',
      'gremio',
      'penarol',
      'bahia',
      'athletico_pr',
      'santos',
      'ind_del_valle',
      'olimpia',
      'colo_colo',
      'rosario_central',
      'argentinos_jrs',
    ];
    const libSource = (options?.libertadoresOverride && options.libertadoresOverride.length >= 8
      ? options.libertadoresOverride
      : defaultLib2027
    ).filter((id) => Boolean(clubs[id]));
    const fallbackSA = Object.values(clubs)
      .filter((c) => ['Brasil', 'Argentina', 'Bolívia', 'Chile', 'Colômbia', 'Equador', 'Paraguai', 'Peru', 'Uruguai', 'Venezuela'].includes(c.country))
      .sort((a, b) => b.reputation - a.reputation)
      .map((c) => c.id);
    const lib16 = Array.from(new Set([...libSource, ...fallbackSA])).slice(0, 16);
    if (lib16.length >= 8) {
      const libRes = generateGroupCupFixtures(lib16, 'libertadores', `${seasonYear}-02-17`, 14);
      fixtures.push(...libRes.fixtures);
      cupGroups.libertadores = libRes.groups;
    }

    // 10) CONMEBOL Sul-Americana 2027 (16 Brazilian Série A/B clubs not in Libertadores)
    const libSet = new Set(lib16);
    const sula16 = Object.values(clubs)
      .filter(
        (c) =>
          c.country === 'Brasil' &&
          !libSet.has(c.id) &&
          (c.leagueId === 'brasileirao' || c.leagueId === 'serie_b')
      )
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 16)
      .map((c) => c.id);
    if (sula16.length >= 8) {
      fixtures.push(
        ...generateKnockoutPairs(sula16, 'sulamericana', `${seasonYear}-03-10`, 'Oitavas de Final')
      );
    }
  }

  // 11) European Leagues (all divisions & associations) + Domestic Cups + UEFA Competitions
  const europeanLeagueIds: LeagueId[] = [
    'premier_league',
    'championship',
    'league_one',
    'league_two',
    'laliga',
    'laliga2',
    'serie_a_ita',
    'serie_b_ita',
    'bundesliga',
    'bundesliga2',
    'ligue1',
    'ligue2',
    'primeira_liga',
    'eredivisie',
    'pro_league',
    'super_lig',
    'scottish_prem',
    'super_league_gre',
    'austrian_bundesliga',
    'swiss_super_league',
    'danish_superliga',
    'eliteserien',
    'allsvenskan',
  ];
  europeanLeagueIds.forEach((lid) => {
    const lg = LEAGUES[lid];
    if (!lg || !isCountryActive(lg.country)) return;
    const ids = Object.values(clubs)
      .filter((c) => c.leagueId === lid)
      .map((c) => c.id);
    if (ids.length >= 2) {
      // >20 club leagues (Championship, League One, League Two, LaLiga 2) use single round-robin to stay crisp & compact
      const useSingleRound = ids.length > 20;
      const startDay = lg.tier && lg.tier >= 3 ? `${seasonYear}-08-08` : euStart;
      fixtures.push(
        ...generateRoundRobinFixtures(ids, lid, startDay, 7, {
          doubleRound: !useSingleRound,
        })
      );
    }
  });

  // European domestic cups
  const scheduleDomesticCup = (
    comp: CompetitionType,
    country: string,
    leagueIds: LeagueId[],
    maxClubs: number,
    date: string,
    roundLabel: string
  ) => {
    if (!isCountryActive(country)) return;
    const pool = Object.values(clubs)
      .filter((c) => c.country === country && leagueIds.includes(c.leagueId))
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, maxClubs)
      .map((c) => c.id);
    if (pool.length >= 8) {
      fixtures.push(...generateKnockoutPairs(pool, comp, date, roundLabel));
    }
  };
  scheduleDomesticCup('fa_cup', 'Inglaterra', ['premier_league', 'championship', 'league_one', 'league_two'], 32, `${seasonYear}-11-08`, 'Dezesseis-avos de Final');
  scheduleDomesticCup('efl_cup', 'Inglaterra', ['premier_league', 'championship', 'league_one'], 16, `${seasonYear}-09-22`, 'Oitavas de Final');
  scheduleDomesticCup('copa_del_rey', 'Espanha', ['laliga', 'laliga2'], 16, `${seasonYear}-10-28`, 'Oitavas de Final');
  scheduleDomesticCup('coppa_italia', 'Itália', ['serie_a_ita', 'serie_b_ita'], 16, `${seasonYear}-10-29`, 'Oitavas de Final');
  scheduleDomesticCup('dfb_pokal', 'Alemanha', ['bundesliga', 'bundesliga2'], 16, `${seasonYear}-10-27`, 'Oitavas de Final');
  scheduleDomesticCup('coupe_france', 'França', ['ligue1', 'ligue2'], 16, `${seasonYear}-11-04`, 'Oitavas de Final');
  scheduleDomesticCup('taca_portugal', 'Portugal', ['primeira_liga'], 16, `${seasonYear}-10-21`, 'Oitavas de Final');

  // UEFA Continental competitions
  if (hasEurope) {
    const topEuroLeagues = new Set<LeagueId>([
      'premier_league',
      'laliga',
      'serie_a_ita',
      'bundesliga',
      'ligue1',
      'primeira_liga',
      'eredivisie',
      'pro_league',
      'super_lig',
      'scottish_prem',
      'super_league_gre',
      'austrian_bundesliga',
      'swiss_super_league',
      'danish_superliga',
      'eliteserien',
      'allsvenskan',
    ]);
    const euroSorted = Object.values(clubs)
      .filter((c) => topEuroLeagues.has(c.leagueId) && isCountryActive(c.country))
      .sort((a, b) => b.reputation - a.reputation)
      .map((c) => c.id);

    const ucl16 = euroSorted.slice(0, 16);
    if (ucl16.length >= 8) {
      const uclRes = generateGroupCupFixtures(ucl16, 'champions_league', `${seasonYear}-09-15`, 14);
      fixtures.push(...uclRes.fixtures);
      cupGroups.champions_league = uclRes.groups;
    }

    const uel16 = euroSorted.slice(16, 32);
    if (uel16.length >= 8) {
      const uelRes = generateGroupCupFixtures(uel16, 'europa_league', `${seasonYear}-09-17`, 14);
      fixtures.push(...uelRes.fixtures);
      cupGroups.europa_league = uelRes.groups;
    }

    const uecl16 = euroSorted.slice(32, 48);
    if (uecl16.length >= 8) {
      fixtures.push(
        ...generateKnockoutPairs(uecl16, 'conference_league', `${seasonYear}-09-24`, 'Oitavas de Final')
      );
    }

    if (euroSorted.length >= 2) {
      fixtures.push({
        id: `uefa_super_cup_final_${seasonYear}`,
        competition: 'uefa_super_cup',
        stage: 'knockout',
        round: 1,
        roundLabel: 'Final Única • Supercopa UEFA',
        date: `${seasonYear}-08-12`,
        homeClubId: euroSorted[0],
        awayClubId: euroSorted[16] || euroSorted[1],
        played: false,
      });
    }
  }

  // 12) North & Central America (CONCACAF)
  if (hasNorthAmerica) {
    if (isCountryActive('Estados Unidos') || isCountryActive('Canadá')) {
      const mlsIds = Object.values(clubs).filter((c) => c.leagueId === 'mls').map((c) => c.id);
      if (mlsIds.length >= 2) {
        fixtures.push(
          ...generateRoundRobinFixtures(mlsIds, 'mls', `${seasonYear}-02-22`, 8, { doubleRound: false })
        );
      }
    }
    if (isCountryActive('México')) {
      const mxIds = Object.values(clubs).filter((c) => c.leagueId === 'liga_mx').map((c) => c.id);
      if (mxIds.length >= 2) {
        fixtures.push(...generateRoundRobinFixtures(mxIds, 'liga_mx', `${seasonYear}-01-17`, 8));
      }
    }
    if (isCountryActive('Costa Rica')) {
      const crIds = Object.values(clubs).filter((c) => c.leagueId === 'liga_fpd').map((c) => c.id);
      if (crIds.length >= 2) {
        fixtures.push(...generateRoundRobinFixtures(crIds, 'liga_fpd', `${seasonYear}-01-19`, 10));
      }
    }
    const concacafPool = Object.values(clubs)
      .filter((c) => ['mls', 'liga_mx', 'liga_fpd'].includes(c.leagueId) && isCountryActive(c.country))
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 16)
      .map((c) => c.id);
    if (concacafPool.length >= 8) {
      fixtures.push(
        ...generateKnockoutPairs(concacafPool, 'concacaf_champions', `${seasonYear}-02-12`, 'Oitavas de Final')
      );
    }
  }

  // 13) Asia (AFC)
  if (hasAsia) {
    const asiaLeagues: [LeagueId, string, string][] = [
      ['saudi_pro', 'Arábia Saudita', `${seasonYear}-08-20`],
      ['j1_league', 'Japão', `${seasonYear}-02-14`],
      ['chinese_super', 'China', `${seasonYear}-03-01`],
    ];
    for (const [lid, country, start] of asiaLeagues) {
      if (!isCountryActive(country)) continue;
      const ids = Object.values(clubs).filter((c) => c.leagueId === lid).map((c) => c.id);
      if (ids.length >= 2) {
        fixtures.push(...generateRoundRobinFixtures(ids, lid, start, 7));
      }
    }
    const afcPool = Object.values(clubs)
      .filter((c) => ['saudi_pro', 'j1_league', 'chinese_super'].includes(c.leagueId) && isCountryActive(c.country))
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 16)
      .map((c) => c.id);
    if (afcPool.length >= 8) {
      fixtures.push(
        ...generateKnockoutPairs(afcPool, 'afc_champions', `${seasonYear}-09-16`, 'Oitavas de Final')
      );
    }
  }

  // 14) Africa (CAF)
  if (hasAfrica) {
    if (isCountryActive('África do Sul')) {
      const pslIds = Object.values(clubs).filter((c) => c.leagueId === 'psl_africa_sul').map((c) => c.id);
      if (pslIds.length >= 2) {
        fixtures.push(...generateRoundRobinFixtures(pslIds, 'psl_africa_sul', `${seasonYear}-08-09`, 8));
      }
    }
    if (africaEliteCountries.some(isCountryActive)) {
      const afIds = Object.values(clubs).filter((c) => c.leagueId === 'africa_elite').map((c) => c.id);
      if (afIds.length >= 2) {
        fixtures.push(...generateRoundRobinFixtures(afIds, 'africa_elite', `${seasonYear}-02-20`, 9));
      }
    }
    const cafPool = Object.values(clubs)
      .filter((c) => ['psl_africa_sul', 'africa_elite'].includes(c.leagueId) && isCountryActive(c.country))
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 16)
      .map((c) => c.id);
    if (cafPool.length >= 8) {
      fixtures.push(
        ...generateKnockoutPairs(cafPool, 'caf_champions', `${seasonYear}-03-14`, 'Oitavas de Final')
      );
    }
  }

  // 15) Oceania (OFC)
  if (hasOceania) {
    const aIds = Object.values(clubs).filter((c) => c.leagueId === 'a_league').map((c) => c.id);
    if (aIds.length >= 2) {
      fixtures.push(...generateRoundRobinFixtures(aIds, 'a_league', `${seasonYear}-10-17`, 7));
    }
    const ofcPool = Object.values(clubs)
      .filter((c) => c.leagueId === 'a_league')
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 8)
      .map((c) => c.id);
    if (ofcPool.length >= 8) {
      fixtures.push(
        ...generateKnockoutPairs(ofcPool, 'ofc_champions', `${seasonYear}-04-11`, 'Quartas de Final')
      );
    }
  }

  // 16) Copa Mundial de Clubes (balanced across all 6 continents)
  const activeClubMap: Record<string, Club> = {};
  Object.values(clubs).forEach((c) => {
    if (isCountryActive(c.country)) activeClubMap[c.id] = c;
  });
  const worldPool = Object.keys(activeClubMap).length >= 16 ? activeClubMap : clubs;
  fixtures.push(...generateCupRoundOne(worldPool, `${seasonYear}-05-15`));

  fixtures.sort((a, b) => a.date.localeCompare(b.date));
  return { fixtures, stateGroups, serieDGroups, cupGroups };
}

function generateYouthProspects(clubId: string, clubRep: number): Record<string, Player> {
  const firstNames = ['Lucas', 'Matheus', 'Gabriel', 'Enzo', 'Cauã', 'Pedro', 'Rafael', 'Arthur', 'Davi', 'Bernardo', 'Thiago', 'Vinícius', 'Gustavo', 'Bruno'];
  const lastNames = ['Almeida', 'Santos', 'Oliveira', 'Ferreira', 'Costa', 'Mendes', 'Ribeiro', 'Carvalho', 'Barbosa', 'Teixeira', 'Nogueira', 'Rocha'];
  const positions: PositionCode[] = ['GOL', 'ZAG', 'LE', 'LD', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];

  const youth: Record<string, Player> = {};
  for (let i = 0; i < 6; i++) {
    const pos = positions[(i * 2 + 1) % positions.length];
    const age = 16 + (i % 4);
    const overall = clamp(52 + (clubRep - 55) * 0.45 + (i % 5) * 2, 48, 72);
    const potential = clamp(overall + 14 + (i % 4) * 3, 70, 93);
    const name = `${firstNames[(i * 3 + clubId.length) % firstNames.length]} ${lastNames[(i * 5 + clubId.charCodeAt(0)) % lastNames.length]}`;
    const id = `youth_${clubId}_${i}_${Date.now()}`;
    youth[id] = {
      id,
      clubId,
      name,
      number: 50 + i,
      position: pos,
      altPositions: [],
      age,
      nationality: clubRep > 86 ? 'Europa' : 'Brasil',
      preferredFoot: i % 3 === 0 ? 'Esquerdo' : 'Direito',
      overall,
      potential,
      marketValue: estimateMarketValue(overall, age, pos),
      salary: estimateWeeklySalary(overall, Math.max(55, clubRep - 12)),
      contractUntil: 2029,
      morale: 84,
      condition: 98,
      sharpness: 80,
      injuryDays: 0,
      suspendedMatches: 0,
      transferListed: false,
      isYouth: true,
      individualFocus: 'nenhum',
      attributes: generateAttributes(id, pos, overall, age),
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
  }
  return youth;
}

export function createNewCareer(
  managerName: string,
  nationality: string,
  style: ManagerProfile['style'],
  clubId: string,
  config?: {
    activeContinents?: ContinentId[];
    activeCountries?: string[];
  }
): SaveState {
  const { clubs, players } = buildInitialClubsAndPlayers();
  const tactics: Record<string, TacticsConfig> = {};
  Object.values(clubs).forEach((c) => {
    tactics[c.id] = generateDefaultTactics(c, players);
  });

  const userClub = clubs[clubId] || clubs[INITIAL_CLUBS[0].id];
  const baseCountries =
    config?.activeCountries && config.activeCountries.length > 0
      ? config.activeCountries
      : DEFAULT_ACTIVE_COUNTRIES;
  const activeCountries = Array.from(new Set([...baseCountries, userClub.country]));
  const activeContinents: ContinentId[] =
    config?.activeContinents && config.activeContinents.length > 0
      ? Array.from(
          new Set([
            ...config.activeContinents,
            LEAGUES[userClub.leagueId].continent || 'america_sul',
          ])
        )
      : ['america_sul', 'europa', 'america_norte', 'asia', 'africa', 'oceania'];

  const userContinent = LEAGUES[userClub.leagueId].continent;
  const startDate =
    userClub.country === 'Brasil'
      ? '2027-01-02'
      : userContinent === 'america_sul' || userContinent === 'america_norte' || userClub.leagueId === 'j1_league' || userClub.leagueId === 'chinese_super' || userClub.leagueId === 'africa_elite'
      ? '2027-02-01'
      : userContinent === 'oceania'
      ? '2027-10-08'
      : '2027-08-08';

  const { fixtures, stateGroups, serieDGroups, cupGroups } = generateSeasonFixtures(clubs, 2027, {
    activeCountries,
    supercopaPair: ['flamengo', 'palmeiras'],
  });
  const youthPlayers = generateYouthProspects(userClub.id, userClub.reputation);

  const scouts: ScoutAssignment[] = [
    {
      id: 'scout_sa',
      region: 'america_sul',
      label: 'América do Sul & Brasil',
      scoutName: 'Roberto Mendes',
      progress: 35,
      active: true,
      discoveredPlayerIds: [],
    },
    {
      id: 'scout_eu',
      region: 'europa',
      label: 'Grandes Ligas da Europa',
      scoutName: 'Henrique Tavares',
      progress: 20,
      active: activeContinents.includes('europa'),
      discoveredPlayerIds: [],
    },
    {
      id: 'scout_u21',
      region: 'sub21_global',
      label: 'Joias Sub-21 (Wonderkids)',
      scoutName: 'Carla Nogueira',
      progress: 45,
      active: true,
      discoveredPlayerIds: [],
    },
  ];

  const monthlyWages =
    Object.values(players)
      .filter((p) => p.clubId === clubId)
      .reduce((sum, p) => sum + p.salary, 0) * 4;

  const stateComp = userClub.stateCompId ? STATE_COMPETITIONS[userClub.stateCompId] : null;
  const leagueName = LEAGUES[userClub.leagueId].name;
  const inLibertadores = Boolean(cupGroups.libertadores?.[clubId]);
  const inSupercopa = clubId === 'flamengo' || clubId === 'palmeiras';
  const inChampions = Boolean(cupGroups.champions_league?.[clubId]);
  const inEuropa = Boolean(cupGroups.europa_league?.[clubId]);

  const extraComps: string[] = [];
  if (inSupercopa) extraComps.push('Supercopa do Brasil (24/01)');
  if (userClub.country === 'Brasil' && (userClub.leagueId === 'brasileirao' || userClub.leagueId === 'serie_b')) {
    extraComps.push('Copa do Brasil');
  }
  if (inLibertadores) extraComps.push('CONMEBOL Libertadores');
  if (inChampions) extraComps.push('UEFA Champions League');
  if (inEuropa) extraComps.push('UEFA Europa League');

  const inbox: InboxMessage[] = [
    {
      id: `msg_welcome_${Date.now()}`,
      date: startDate,
      from: 'Presidência do Clube',
      role: 'Diretoria Executiva',
      subject: `Bem-vindo ao ${userClub.name}, ${managerName}`,
      body: `É uma honra oficializar sua chegada ao comando técnico do ${userClub.shortName} no Pro Manager 27.\n\nBase carregada: ${activeCountries.length} país(es) (${activeCountries.join(', ')}).\nCompetições em 2027: ${[stateComp?.name, leagueName, ...extraComps].filter(Boolean).join(', ')}.\nObjetivo da diretoria: ${userClub.objective}.\nOrçamento de transferências: ${formatMoney(userClub.transferBudget)}.\nTeto salarial semanal: ${formatMoney(userClub.wageBudget)}.\n\nContamos com sua liderança no ${userClub.stadium} para honrar nossas cores.`,
      category: 'diretoria',
      read: false,
      important: true,
    },
    {
      id: `msg_calendar_${Date.now()}`,
      date: startDate,
      from: 'Comissão Técnica',
      role: 'Auxiliar Técnico',
      subject: stateComp ? `Calendário oficial 2027: ${stateComp.shortName}, ${LEAGUES[userClub.leagueId].shortName} e Copas` : 'Relatório inicial do elenco e tática',
      body: stateComp
        ? `O calendário real dos estaduais de 2027 começa em 02/01 (Pernambucano), 03/01 (Mineiro, Cearense, Goiano e Paranaense), 09/01 (Paulistão em Fase de Liga com clássicos, Gauchão, Baiano e Catarinense) e 13/01 (Carioca). A Supercopa do Brasil (Flamengo × Palmeiras) é em 24/01, a Série A inicia em 27/01 e a Copa do Brasil abre em 03/02.\n\nAjuste a escalação no esquema ${tactics[userClub.id].formation} e gerencie o condicionamento físico para chegar forte às decisões.`
        : `Preparamos a escalação base no esquema ${tactics[userClub.id].formation} com os jogadores em melhor forma física.\n\nRecomendamos revisar a aba Táticas antes da estreia e ajustar o foco semanal de treinamentos.`,
      category: 'competicao',
      read: false,
    },
    {
      id: `msg_scout_${Date.now()}`,
      date: startDate,
      from: 'Carla Nogueira',
      role: 'Chefe de Olheiros',
      subject: 'Monitoramento de jovens promessas ativado',
      body: `Nossa rede de observação iniciou buscas na América do Sul e no mercado global Sub-21. À medida que você avançar os dias da temporada, enviaremos relatórios com joias prontas para contratação.`,
      category: 'olheiro',
      read: true,
    },
  ];

  {
    const welcomeWriter = pickJournalist('bastidores', `welcome_${userClub.id}`, inferClubRegion(userClub));
    const starPlayer = Object.values(players)
      .filter((p) => p.clubId === userClub.id)
      .sort((a, b) => b.overall - a.overall)[0];
    inbox.splice(1, 0, {
      id: `msg_press_welcome_${userClub.id}_${startDate}`,
      date: startDate,
      from: welcomeWriter.name,
      role: welcomeWriter.role,
      pressOutlet: welcomeWriter.outlet,
      relatedClubId: userClub.id,
      relatedPlayerId: starPlayer?.id,
      subject: `Apresentação no ${userClub.shortName}: ${managerName} assume projeto de 2027`,
      body: `O ${userClub.name} apresentou oficialmente ${managerName} como novo treinador para a temporada 2027. A expectativa interna é disputar com protagonismo ${[stateComp?.name, leagueName].filter(Boolean).join(' e ')}, cumprindo a meta traçada pela diretoria: ${userClub.objective}.\n\n${starPlayer ? `Com ${starPlayer.name} (${starPlayer.position}) como principal referência técnica do elenco, ` : ''}os primeiros treinos no CT devem definir a base tática (${tactics[userClub.id].formation}) antes da estreia oficial.\n\n— ${welcomeWriter.name}, ${welcomeWriter.outlet}`,
      category: 'imprensa',
      read: false,
    });
  }

  const firstYouth = Object.values(youthPlayers)[0];
  if (firstYouth) {
    inbox.push({
      id: `msg_youth_${Date.now()}`,
      date: startDate,
      from: 'Coordenação da Base',
      role: 'Sub-20',
      subject: `Destaque da base: ${firstYouth.name} (${firstYouth.age} anos)`,
      body: `O jovem ${firstYouth.position} ${firstYouth.name} vem se destacando nos treinos do Sub-20 e possui potencial estimado elevado. Deseja promovê-lo imediatamente ao elenco principal?`,
      category: 'base',
      read: false,
      action: {
        type: 'youth_intake',
        playerId: firstYouth.id,
        status: 'pending',
      },
    });
  }

  const state: SaveState = {
    version: 5,
    createdAt: new Date().toISOString(),
    seasonYear: 2027,
    currentDate: startDate,
    manager: {
      name: managerName.trim() || 'Técnico',
      nationality,
      style,
      clubId,
      reputation: Math.max(48, Math.min(95, userClub.reputation - 5)),
    },
    clubs,
    players,
    youthPlayers,
    tactics,
    training: {
      focus: 'equilibrado',
      intensity: 'normal',
      restAfterMatch: true,
      weeklyProgress: 0,
    },
    fixtures,
    activeContinents,
    activeCountries,
    stateGroups,
    serieDGroups,
    serieCQuadrangular: {},
    cupGroups,
    inbox,
    shortlist: [],
    scoutedIds: Object.values(players)
      .filter((p) => p.clubId === clubId)
      .map((p) => p.id),
    scouts,
    transfers: [],
    finances: [
      {
        label: userContinent === 'america_sul' ? 'Dez/26' : 'Jul/27',
        tickets: Math.round(userClub.stadiumCapacity * 32),
        tv: Math.round(userClub.reputation * 52_000),
        sponsors: Math.round(userClub.reputation * 44_000),
        income: Math.round(userClub.stadiumCapacity * 32 + userClub.reputation * 96_000),
        wages: Math.round(monthlyWages),
        transfers: 0,
        expenses: Math.round(monthlyWages * 1.15),
      },
    ],
    trophies: [],
    careerStats: {
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
    },
  };

  ensureInternationalState(state);
  ensureJobMarketState(state);
  saveGameState(state);
  return state;
}

export interface TacticalEffectiveness {
  score: number; // 25..100
  understanding: number; // 25..100
  complexity: number; // 10..100
  squadFit: number; // 25..100
  capacity: number; // 30..100
  ovrModifier: number; // -4..+3
  label: 'Excelente' | 'Boa' | 'Em Adaptação' | 'Frágil';
  warning?: string;
}

function bestFormationFit(xi: Player[], formation: FormationId): number {
  const slots = FORMATIONS[formation];
  if (!slots || xi.length === 0) return 75;
  const used = new Set<number>();
  let total = 0;
  for (let i = 0; i < slots.length; i++) {
    const slotPos = slots[i].label;
    let bestIdx = -1;
    let bestVal = -1;
    for (let j = 0; j < xi.length; j++) {
      if (used.has(j)) continue;
      const sc = positionFitScore(xi[j].position, slotPos, xi[j].altPositions);
      if (sc > bestVal) {
        bestVal = sc;
        bestIdx = j;
      }
    }
    if (bestIdx >= 0) {
      used.add(bestIdx);
      total += bestVal;
    }
  }
  return clamp(Math.round((total / slots.length) * 100), 25, 100);
}

/**
 * FM27-inspired Tactical Effectiveness combining Understanding (familiarity + mental attributes),
 * Complexity (instruction demand vs squad mental capacity), and Dual-Phase Squad Fit.
 */
export function calculateTacticalEffectiveness(
  clubId: string,
  state: SaveState
): TacticalEffectiveness {
  const tac = state.tactics[clubId];
  const formation = tac?.formation || '4-3-3';
  const ids = tac?.startingXI?.length === 11 ? tac.startingXI : pickBestLineup(clubId, formation, state.players).startingXI;
  const xi = ids.map((id) => state.players[id]).filter(Boolean);
  if (!tac || xi.length === 0) {
    return {
      score: 70,
      understanding: 70,
      complexity: 45,
      squadFit: 80,
      capacity: 65,
      ovrModifier: 0,
      label: 'Boa',
    };
  }

  const avgMental =
    xi.reduce((sum, p) => {
      const a = p.attributes;
      const m = (a.decisions + a.teamwork + a.workRate + a.composure + a.positioning) / 5;
      return sum + m;
    }, 0) / xi.length;
  const mentalScore = clamp(((avgMental - 5) / 11) * 100, 15, 100);
  const fam = clamp(tac.familiarity ?? 70, 0, 100);
  const understanding = clamp(Math.round(fam * 0.6 + mentalScore * 0.4), 25, 100);
  const capacity = clamp(Math.round(mentalScore * 0.72 + fam * 0.34), 30, 100);

  const effectivePressing = tac.outOfPossessionPressing || tac.pressing;
  const effectiveLine = tac.outOfPossessionLine || tac.defensiveLine;
  const hasDualFormation = Boolean(tac.outOfPossessionFormation && tac.outOfPossessionFormation !== tac.formation);

  let complexity = 10;
  if (effectivePressing === 'alta') complexity += 20;
  else if (effectivePressing === 'media') complexity += 8;
  if (effectiveLine === 'alta') complexity += 18;
  else if (effectiveLine === 'normal') complexity += 6;
  if (tac.tempo === 'intenso') complexity += 16;
  else if (tac.tempo === 'normal') complexity += 6;
  else complexity += 4;
  if (tac.passingStyle === 'curto') complexity += 12;
  else if (tac.passingStyle === 'misto') complexity += 4;
  else complexity += 2;
  if (tac.playOutFromBack) complexity += 14;
  if (tac.tightMarking) complexity += 12;
  if (tac.counterAttack) complexity += 8;
  if (hasDualFormation) complexity += 12;
  complexity = clamp(complexity, 10, 100);

  // In-possession fit uses the exact assigned slots so improvisations are penalized realistically.
  const inPossSlots = FORMATIONS[tac.formation];
  let inPossSum = 0;
  for (let i = 0; i < inPossSlots.length; i++) {
    const p = state.players[tac.startingXI[i]];
    inPossSum += p ? positionFitScore(p.position, inPossSlots[i].label, p.altPositions) : 0.45;
  }
  const inPossFit = clamp(Math.round((inPossSum / inPossSlots.length) * 100), 25, 100);
  const squadFit = hasDualFormation && tac.outOfPossessionFormation
    ? Math.round(inPossFit * 0.7 + bestFormationFit(xi, tac.outOfPossessionFormation) * 0.3)
    : inPossFit;

  const overload = Math.max(0, complexity - capacity);
  const overloadPenalty = Math.round(overload * 0.42);
  const score = clamp(
    Math.round(understanding * 0.42 + squadFit * 0.43 + (100 - overload) * 0.15 - overloadPenalty),
    25,
    100
  );

  let ovrModifier = 0;
  if (score >= 86) ovrModifier = 3;
  else if (score >= 78) ovrModifier = 2;
  else if (score >= 70) ovrModifier = 1;
  else if (score >= 60) ovrModifier = 0;
  else if (score >= 50) ovrModifier = -1;
  else if (score >= 42) ovrModifier = -2;
  else if (score >= 34) ovrModifier = -3;
  else ovrModifier = -4;

  const label: TacticalEffectiveness['label'] =
    score >= 82 ? 'Excelente' : score >= 68 ? 'Boa' : score >= 52 ? 'Em Adaptação' : 'Frágil';

  let warning: string | undefined;
  if (overload >= 18) {
    warning = 'Complexidade acima da capacidade mental do elenco — simplifique instruções ou foque em treino tático.';
  } else if (squadFit < 78) {
    warning = 'Vários atletas fora da função ideal — ajuste o desenho com ou sem posse.';
  } else if (understanding < 55) {
    warning = 'Baixo entendimento tático — dê sequência ao XI e aumente a familiaridade nos treinos.';
  }

  return {
    score,
    understanding,
    complexity,
    squadFit,
    capacity,
    ovrModifier,
    label,
    warning,
  };
}

export function getTeamStrength(
  clubId: string,
  state: SaveState
): { overall: number; attack: number; midfield: number; defense: number; gk: number } {
  const tac = state.tactics[clubId];
  const ids = tac?.startingXI?.length === 11 ? tac.startingXI : pickBestLineup(clubId, '4-3-3', state.players).startingXI;
  const xi = ids.map((id) => state.players[id]).filter(Boolean);
  if (xi.length === 0) return { overall: 65, attack: 65, midfield: 65, defense: 65, gk: 65 };

  const avg = (arr: Player[]) =>
    arr.length > 0 ? arr.reduce((s, p) => s + p.overall * (0.8 + (p.condition / 100) * 0.2), 0) / arr.length : 65;

  const gks = xi.filter((p) => p.position === 'GOL');
  const defs = xi.filter((p) => ['ZAG', 'LE', 'LD'].includes(p.position));
  const mids = xi.filter((p) => ['VOL', 'MC', 'ME', 'MD', 'MEI'].includes(p.position));
  const atts = xi.filter((p) => ['PE', 'PD', 'ATA'].includes(p.position));

  const eff = tac ? calculateTacticalEffectiveness(clubId, state) : null;
  const mod = eff?.ovrModifier ?? 0;

  // Dual-phase formation balance: compact out-of-possession blocks bolster defense slightly.
  const defShape = tac?.outOfPossessionFormation || tac?.formation;
  const attShape = tac?.formation;
  let defBonus = 0;
  let midBonus = 0;
  let attBonus = 0;
  if (defShape === '5-3-2') {
    defBonus += 2;
    attBonus -= 1;
  } else if (defShape === '4-1-4-1') {
    defBonus += 1;
  } else if (defShape === '3-5-2') {
    defBonus += 1;
    midBonus += 1;
  }
  if (attShape === '3-4-3') {
    attBonus += 2;
    defBonus -= 1;
  }

  return {
    overall: Math.round(clamp(avg(xi) + mod, 35, 99)),
    attack: Math.round(clamp(avg(atts.length ? atts : xi) + mod + attBonus, 35, 99)),
    midfield: Math.round(clamp(avg(mids.length ? mids : xi) + mod + midBonus, 35, 99)),
    defense: Math.round(clamp(avg(defs.length ? defs : xi) + mod + defBonus, 35, 99)),
    gk: Math.round(avg(gks.length ? gks : xi)),
  };
}

export function calculateStandings(
  competition: CompetitionType,
  state: SaveState,
  options?: { stage?: Fixture['stage']; group?: string }
): StandingRow[] {
  const rows: Record<string, StandingRow> = {};

  const ensureRow = (clubId: string, group?: string) => {
    if (!rows[clubId]) {
      rows[clubId] = {
        clubId,
        group,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDiff: 0,
        points: 0,
        form: [],
      };
    }
    return rows[clubId];
  };

  // Seed participating clubs so standings show 0-played rows before kick-off
  if (competition in LEAGUES) {
    if (options?.stage === 'quadrangular' && options.group && state.serieCQuadrangular) {
      Object.entries(state.serieCQuadrangular)
        .filter(([, g]) => g === options.group)
        .forEach(([cid]) => ensureRow(cid, options.group));
    } else if (competition === 'serie_d' && options?.group && state.serieDGroups) {
      Object.entries(state.serieDGroups)
        .filter(([, g]) => g === options.group)
        .forEach(([cid]) => ensureRow(cid, options.group));
    } else {
      Object.values(state.clubs)
        .filter((c) => c.leagueId === competition)
        .forEach((c) => ensureRow(c.id, competition === 'serie_d' ? state.serieDGroups?.[c.id] : undefined));
    }
  } else if (competition in STATE_COMPETITIONS) {
    const stateMap = state.stateGroups?.[competition];
    Object.values(state.clubs)
      .filter((c) => c.stateCompId === competition)
      .forEach((c) => {
        const g = stateMap?.[c.id];
        if (options?.group && g !== options.group) return;
        ensureRow(c.id, g);
      });
  } else if (state.cupGroups?.[competition]) {
    const gMap = state.cupGroups[competition];
    Object.entries(gMap).forEach(([cid, g]) => {
      if (options?.group && g !== options.group) return;
      ensureRow(cid, g);
    });
  }

  const relevantFixtures = state.fixtures
    .filter((f) => {
      if (f.competition !== competition || !f.played) return false;
      if (options?.stage) {
        if (f.stage !== options.stage) return false;
      } else if (competition in STATE_COMPETITIONS) {
        // Default state standings exclude knockout matches
        if (f.stage === 'knockout') return false;
      } else if (competition === 'serie_c') {
        if (f.stage && f.stage !== 'league') return false;
      } else if (
        competition === 'serie_d' ||
        competition === 'libertadores' ||
        competition === 'champions_league' ||
        competition === 'europa_league'
      ) {
        if (f.stage === 'knockout') return false;
      }
      if (options?.group && f.group !== options.group) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const f of relevantFixtures) {
    const h = ensureRow(f.homeClubId, f.group);
    const a = ensureRow(f.awayClubId, f.group);
    if (f.homeGoals === undefined || f.awayGoals === undefined) continue;

    h.played++;
    a.played++;
    h.goalsFor += f.homeGoals;
    h.goalsAgainst += f.awayGoals;
    a.goalsFor += f.awayGoals;
    a.goalsAgainst += f.homeGoals;

    if (f.homeGoals > f.awayGoals) {
      h.won++;
      h.points += 3;
      h.form.push('V');
      a.lost++;
      a.form.push('D');
    } else if (f.awayGoals > f.homeGoals) {
      a.won++;
      a.points += 3;
      a.form.push('V');
      h.lost++;
      h.form.push('D');
    } else {
      h.drawn++;
      a.drawn++;
      h.points += 1;
      a.points += 1;
      h.form.push('E');
      a.form.push('E');
    }
  }

  const isEuroLeague =
    competition in LEAGUES && LEAGUES[competition as LeagueId].continent === 'europa';

  return Object.values(rows)
    .map((r) => ({
      ...r,
      goalDiff: r.goalsFor - r.goalsAgainst,
      form: r.form.slice(-5),
    }))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (isEuroLeague) {
        if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
        if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
        return b.won - a.won;
      }
      if (b.won !== a.won) return b.won - a.won;
      if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
      return b.goalsFor - a.goalsFor;
    });
}

function poissonRandom(lambda: number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L && k < 10);
  return k - 1;
}

/**
 * Fast AI vs AI match simulation (also used for "Simular Resultado" button).
 */
export function simulateQuickMatch(
  fixture: Fixture,
  state: SaveState,
  includeEvents = true
): {
  homeGoals: number;
  awayGoals: number;
  homeXg: number;
  awayXg: number;
  homePossession: number;
  events: MatchEvent[];
  motmPlayerId?: string;
} {
  // Immutability guarantee: finished matches can never be re-simulated or altered
  if (fixture.played && fixture.homeGoals !== undefined && fixture.awayGoals !== undefined) {
    return {
      homeGoals: fixture.homeGoals,
      awayGoals: fixture.awayGoals,
      homeXg: fixture.homeXg ?? 0,
      awayXg: fixture.awayXg ?? 0,
      homePossession: fixture.homePossession ?? 50,
      events: fixture.events || [],
      motmPlayerId: fixture.motmPlayerId,
    };
  }
  // Keep AI club lineups free of injured, suspended or transferred-out players
  const userClubId = state.manager.clubId;
  if (fixture.homeClubId !== userClubId) ensureValidClubLineup(fixture.homeClubId, state, true);
  if (fixture.awayClubId !== userClubId) ensureValidClubLineup(fixture.awayClubId, state, true);

  const hs = getTeamStrength(fixture.homeClubId, state);
  const as = getTeamStrength(fixture.awayClubId, state);

  const diff = (hs.overall - as.overall) / 14;
  const homeLambda = Math.max(0.35, Math.min(3.8, 1.48 + diff * 0.85));
  const awayLambda = Math.max(0.28, Math.min(3.5, 1.15 - diff * 0.8));

  const homeGoals = poissonRandom(homeLambda);
  const awayGoals = poissonRandom(awayLambda);
  const homePossession = clamp(50 + (hs.midfield - as.midfield) * 1.4 + (Math.random() - 0.5) * 10, 32, 68);
  const events: MatchEvent[] = [];

  const homeSquad = (state.tactics[fixture.homeClubId]?.startingXI || [])
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p && p.clubId === fixture.homeClubId));
  const awaySquad = (state.tactics[fixture.awayClubId]?.startingXI || [])
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p && p.clubId === fixture.awayClubId));

  const pickScorer = (squad: Player[]): Player | undefined => {
    if (!squad.length) return undefined;
    const weighted = squad.map((p) => ({
      p,
      w: p.position === 'ATA' ? 5 : p.position === 'PE' || p.position === 'PD' ? 3.5 : p.position === 'MEI' ? 2.8 : p.position === 'MC' ? 1.5 : p.position === 'GOL' ? 0 : 0.6,
    }));
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) return item.p;
    }
    return squad[squad.length - 1];
  };

  const pickAssister = (squad: Player[], scorerId: string): Player | undefined => {
    const eligible = squad.filter((p) => p.id !== scorerId && p.position !== 'GOL');
    if (!eligible.length || Math.random() > 0.78) return undefined;
    const weighted = eligible.map((p) => ({
      p,
      w: p.position === 'MEI' ? 4 : p.position === 'PE' || p.position === 'PD' ? 3.5 : p.position === 'ME' || p.position === 'MD' ? 3.2 : p.position === 'MC' ? 2.4 : p.position === 'LE' || p.position === 'LD' ? 2.0 : p.position === 'ATA' ? 1.8 : 0.7,
    }));
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) return item.p;
    }
    return eligible[0];
  };

  for (let i = 0; i < homeGoals; i++) {
    const scorer = pickScorer(homeSquad);
    if (scorer) {
      const isPen = Math.random() < 0.095;
      scorer.stats.goals++;
      scorer.stats.xg = Number((scorer.stats.xg + (isPen ? 0.79 : 0.25 + Math.random() * 0.45)).toFixed(2));
      const assister = isPen ? undefined : pickAssister(homeSquad, scorer.id);
      if (assister) assister.stats.assists++;
      if (includeEvents) {
        events.push({
          minute: clamp(4 + Math.floor(Math.random() * 86), 1, 90),
          type: isPen ? 'penalty_goal' : 'goal',
          teamId: fixture.homeClubId,
          playerId: scorer.id,
          playerName: scorer.name,
          assistName: assister?.name,
          text: isPen
            ? `GOL DE PÊNALTI! ${scorer.name} (${state.clubs[fixture.homeClubId]?.shortName}) converte da marca da cal!`
            : assister
            ? `GOL de ${scorer.name} (${state.clubs[fixture.homeClubId]?.shortName}), assistência de ${assister.name}!`
            : `GOL de ${scorer.name} (${state.clubs[fixture.homeClubId]?.shortName})!`,
          isHighlight: true,
        });
      }
    }
  }
  for (let i = 0; i < awayGoals; i++) {
    const scorer = pickScorer(awaySquad);
    if (scorer) {
      const isPen = Math.random() < 0.095;
      scorer.stats.goals++;
      scorer.stats.xg = Number((scorer.stats.xg + (isPen ? 0.79 : 0.25 + Math.random() * 0.45)).toFixed(2));
      const assister = isPen ? undefined : pickAssister(awaySquad, scorer.id);
      if (assister) assister.stats.assists++;
      if (includeEvents) {
        events.push({
          minute: clamp(4 + Math.floor(Math.random() * 86), 1, 90),
          type: isPen ? 'penalty_goal' : 'goal',
          teamId: fixture.awayClubId,
          playerId: scorer.id,
          playerName: scorer.name,
          assistName: assister?.name,
          text: isPen
            ? `GOL DE PÊNALTI! ${scorer.name} (${state.clubs[fixture.awayClubId]?.shortName}) converte da marca da cal!`
            : assister
            ? `GOL de ${scorer.name} (${state.clubs[fixture.awayClubId]?.shortName}), assistência de ${assister.name}!`
            : `GOL de ${scorer.name} (${state.clubs[fixture.awayClubId]?.shortName})!`,
          isHighlight: true,
        });
      }
    }
  }

  const isOfficial = fixture.competition !== 'amistoso';
  let bestMotmId: string | undefined;
  let bestMotmRating = -1;

  const updateTeamStats = (squad: Player[], gf: number, ga: number, clubId: string) => {
    const playedIds = new Set<string>();
    squad.forEach((p) => {
      playedIds.add(p.id);
      p.stats.apps++;
      p.stats.starts++;
      p.stats.minutes += 90;
      if (ga === 0 && p.position === 'GOL') p.stats.cleanSheets++;
      const pers = getPlayerPersonality(p);
      const ratingSpread = clamp(1.4 + (12 - pers.consistency) * 0.045, 0.95, 1.85);
      const baseRating = gf > ga ? 7.2 : gf === ga ? 6.7 : 6.2;
      const rating = Math.round(clamp((baseRating + (Math.random() - 0.35) * ratingSpread) * 10, 52, 96)) / 10;
      if (rating > bestMotmRating) {
        bestMotmRating = rating;
        bestMotmId = p.id;
      }
      p.stats.ratingSum += rating;
      p.stats.ratingCount++;
      p.form = [...p.form.slice(-4), rating];
      p.condition = Math.round(clamp(p.condition - (6 + Math.random() * 5), 62, 100));

      // Realistic cards & official match suspensions influenced by temperament
      const yellowMult = pers.temperament <= 8 ? 1.38 : pers.temperament >= 16 ? 0.72 : 1.0;
      const redMult = pers.temperament <= 8 ? 1.6 : pers.temperament >= 16 ? 0.6 : 1.0;
      if (isOfficial && Math.random() < 0.12 * yellowMult) {
        p.stats.yellowCards += 1;
        if (p.stats.yellowCards % 3 === 0) {
          p.suspendedMatches += 1;
        }
        if (includeEvents) {
          events.push({
            minute: clamp(8 + Math.floor(Math.random() * 80), 1, 90),
            type: 'yellow',
            teamId: clubId,
            playerId: p.id,
            playerName: p.name,
            text: `Cartão amarelo para ${p.name} (${state.clubs[clubId]?.shortName}).`,
          });
        }
      } else if (isOfficial && Math.random() < 0.008 * redMult) {
        p.stats.redCards += 1;
        p.suspendedMatches += 1;
        if (includeEvents) {
          events.push({
            minute: clamp(20 + Math.floor(Math.random() * 68), 1, 90),
            type: 'red',
            teamId: clubId,
            playerId: p.id,
            playerName: p.name,
            text: `CARTÃO VERMELHO! ${p.name} (${state.clubs[clubId]?.shortName}) foi expulso!`,
            isHighlight: true,
          });
        }
      }
    });

    // Realistic match injury rate (~0.16 per team per official match, lower in friendlies)
    const outfieldCandidates = squad.filter((p) => p.position !== 'GOL' && p.injuryDays === 0);
    const staffInjMult = clubId === userClubId ? getStaffBonuses(state).injuryRiskMult : 1;
    const baseMatchInjChance = (isOfficial ? 0.165 : 0.065) * staffInjMult;
    if (outfieldCandidates.length > 0 && Math.random() < baseMatchInjChance) {
      const weighted = outfieldCandidates.map((pl) => ({ pl, w: Math.max(1, 105 - pl.condition) }));
      const totalW = weighted.reduce((sum, x) => sum + x.w, 0);
      let rollW = Math.random() * totalW;
      let victim = weighted[0].pl;
      for (const item of weighted) {
        rollW -= item.w;
        if (rollW <= 0) { victim = item.pl; break; }
      }
      const sevRoll = Math.random();
      const injPool =
        sevRoll < 0.48
          ? [
              { name: 'Pancada na Coxa', min: 3, max: 6 },
              { name: 'Torção Leve no Tornozelo', min: 4, max: 8 },
            ]
          : sevRoll < 0.84
          ? [
              { name: 'Estiramento Muscular', min: 10, max: 21 },
              { name: 'Lesão na Panturrilha', min: 12, max: 24 },
              { name: 'Entorse no Tornozelo', min: 14, max: 28 },
            ]
          : sevRoll < 0.96
          ? [
              { name: 'Ruptura de Fibras', min: 30, max: 52 },
              { name: 'Lesão no Joelho', min: 38, max: 65 },
            ]
          : [
              { name: 'Ruptura de Ligamento (LCA)', min: 120, max: 180 },
              { name: 'Lesão de Menisco', min: 75, max: 120 },
            ];
      const picked = injPool[Math.floor(Math.random() * injPool.length)];
      const days = picked.min + Math.floor(Math.random() * (picked.max - picked.min + 1));
      victim.injuryDays = days;
      victim.injuryName = picked.name;
      if (includeEvents) {
        events.push({
          minute: clamp(8 + Math.floor(Math.random() * 78), 1, 90),
          type: 'injury',
          teamId: clubId,
          playerId: victim.id,
          playerName: victim.name,
          text: `LESÃO! ${victim.name} (${state.clubs[clubId]?.shortName}) saiu com ${picked.name} (${days} dias fora).`,
          isHighlight: true,
        });
      }
      if (clubId === userClubId) {
        state.inbox.unshift({
          id: `msg_minj_${victim.id}_${fixture.date}`,
          date: fixture.date,
          from: 'Departamento Médico',
          role: 'Médico do Clube',
          subject: `Lesão na partida: ${victim.name}`,
          body: `${victim.name} deixou o campo com ${picked.name.toLowerCase()} e deve desfalcar o elenco por cerca de ${days} dias.`,
          category: 'lesao',
          read: false,
          important: true,
        });
      }
    }

    if (isOfficial) {
      Object.values(state.players).forEach((p) => {
        if (p.clubId === clubId && !playedIds.has(p.id) && p.suspendedMatches > 0) {
          p.suspendedMatches = Math.max(0, p.suspendedMatches - 1);
        }
      });
    }
  };
  updateTeamStats(homeSquad, homeGoals, awayGoals, fixture.homeClubId);
  updateTeamStats(awaySquad, awayGoals, homeGoals, fixture.awayClubId);

  if (includeEvents) events.sort((a, b) => a.minute - b.minute);

  return {
    homeGoals,
    awayGoals,
    homeXg: Number((homeLambda * (0.85 + Math.random() * 0.3)).toFixed(2)),
    awayXg: Number((awayLambda * (0.85 + Math.random() * 0.3)).toFixed(2)),
    homePossession,
    events,
    motmPlayerId: bestMotmId,
  };
}

function getMatchWinner(f: Fixture): string {
  if ((f.homeGoals || 0) > (f.awayGoals || 0)) return f.homeClubId;
  if ((f.awayGoals || 0) > (f.homeGoals || 0)) return f.awayClubId;
  return f.penaltyWinnerId || f.homeClubId;
}

function recordTrophyOnce(
  state: SaveState,
  competitionTitle: string,
  winnerId: string,
  body: string,
  competitionId?: CompetitionType
): void {
  const yearLabel = `${state.seasonYear}`;
  if (state.trophies.some((t) => t.competition === competitionTitle && t.year === yearLabel)) return;
  state.trophies.push({
    year: yearLabel,
    competition: competitionTitle,
    clubId: winnerId,
    ...(competitionId ? { competitionId } : {}),
  });
  state.inbox.unshift({
    id: `msg_champ_${competitionTitle.replace(/\W+/g, '_')}_${Date.now()}`,
    date: state.currentDate,
    from: 'Federação / CBF',
    role: 'Competição Oficial',
    subject: `${state.clubs[winnerId]?.shortName} conquista ${competitionTitle}!`,
    body,
    category: 'competicao',
    read: false,
    important: winnerId === state.manager.clubId,
  });
}

function advanceKnockoutStage(
  state: SaveState,
  comp: CompetitionType,
  compLabel: string,
  currentRound: number,
  currentMatches: Fixture[],
  daysToNext: number,
  nextRoundLabel: string,
  isFinal: boolean
): void {
  if (currentMatches.length === 0 || !currentMatches.every((f) => f.played)) return;

  if (isFinal) {
    const finalMatch = currentMatches[0];
    const winnerId = getMatchWinner(finalMatch);
    recordTrophyOnce(
      state,
      compLabel,
      winnerId,
      winnerId === state.manager.clubId
        ? `Parabéns! Sua equipe levantou a taça de ${compLabel} após uma grande decisão. A diretoria e a torcida celebram a conquista!`
        : `O ${state.clubs[winnerId]?.name} sagrou-se campeão de ${compLabel}.`,
      comp
    );
    return;
  }

  const nextRound = currentRound + 1;
  const exists = state.fixtures.some((f) => f.competition === comp && f.stage === 'knockout' && f.round === nextRound);
  if (exists) return;

  const winners = currentMatches.map(getMatchWinner);
  const nextDate = addDays(state.currentDate, daysToNext);
  for (let i = 0; i < winners.length; i += 2) {
    if (!winners[i + 1]) break;
    state.fixtures.push({
      id: `${comp}_ko_r${nextRound}_${i / 2}_${state.seasonYear}`,
      competition: comp,
      stage: 'knockout',
      round: nextRound,
      roundLabel: nextRoundLabel,
      date: nextDate,
      homeClubId: winners[i],
      awayClubId: winners[i + 1],
      played: false,
    });
  }
  state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
}

export function checkAndAdvanceCupRounds(state: SaveState): void {
  // 1) Supercopa do Brasil (single-leg final)
  const supFixtures = state.fixtures.filter((f) => f.competition === 'supercopa_brasil');
  if (supFixtures.length > 0 && supFixtures.every((f) => f.played)) {
    advanceKnockoutStage(
      state,
      'supercopa_brasil',
      `Supercopa do Brasil ${state.seasonYear}`,
      1,
      supFixtures,
      0,
      'Final Única',
      true
    );
  }

  // 2) Copa do Brasil (32 → 16 → 8 → 4 → 2 → Campeão)
  const cdbFixtures = state.fixtures.filter((f) => f.competition === 'copa_brasil');
  const maxCdbRound = cdbFixtures.reduce((m, f) => Math.max(m, f.round), 0);
  if (maxCdbRound > 0) {
    const cur = cdbFixtures.filter((f) => f.round === maxCdbRound);
    const nextLabel =
      cur.length === 16
        ? 'Oitavas de Final'
        : cur.length === 8
        ? 'Quartas de Final'
        : cur.length === 4
        ? 'Semifinal'
        : 'Grande Final';
    advanceKnockoutStage(
      state,
      'copa_brasil',
      `Copa do Brasil ${state.seasonYear}`,
      maxCdbRound,
      cur,
      28,
      nextLabel,
      cur.length === 1
    );
  }

  // 3) Pure Knockout cups (Sul-Americana, Conference, Domestic European Cups, CONCACAF, AFC, CAF, OFC)
  const knockoutCupIds: { id: CompetitionType; title: string; days: number }[] = [
    { id: 'sulamericana', title: `Sul-Americana ${state.seasonYear}`, days: 28 },
    { id: 'conference_league', title: `Conference League ${state.seasonYear}`, days: 21 },
    { id: 'uefa_super_cup', title: `Supercopa UEFA ${state.seasonYear}`, days: 0 },
    { id: 'fa_cup', title: `FA Cup ${state.seasonYear}`, days: 21 },
    { id: 'efl_cup', title: `EFL Cup ${state.seasonYear}`, days: 21 },
    { id: 'copa_del_rey', title: `Copa del Rey ${state.seasonYear}`, days: 21 },
    { id: 'coppa_italia', title: `Coppa Italia ${state.seasonYear}`, days: 21 },
    { id: 'dfb_pokal', title: `DFB-Pokal ${state.seasonYear}`, days: 21 },
    { id: 'coupe_france', title: `Coupe de France ${state.seasonYear}`, days: 21 },
    { id: 'taca_portugal', title: `Taça de Portugal ${state.seasonYear}`, days: 21 },
    { id: 'concacaf_champions', title: `CONCACAF Champions ${state.seasonYear}`, days: 21 },
    { id: 'afc_champions', title: `AFC Champions ${state.seasonYear}`, days: 21 },
    { id: 'caf_champions', title: `CAF Champions ${state.seasonYear}`, days: 21 },
    { id: 'ofc_champions', title: `OFC Champions ${state.seasonYear}`, days: 21 },
  ];
  for (const cupDef of knockoutCupIds) {
    const fx = state.fixtures.filter((f) => f.competition === cupDef.id);
    if (fx.length === 0) continue;
    const maxR = fx.reduce((m, f) => Math.max(m, f.round), 0);
    if (maxR > 0) {
      const cur = fx.filter((f) => f.round === maxR);
      const nextLabel =
        cur.length === 16
          ? 'Oitavas de Final'
          : cur.length === 8
          ? 'Quartas de Final'
          : cur.length === 4
          ? 'Semifinal'
          : 'Grande Final';
      advanceKnockoutStage(
        state,
        cupDef.id,
        cupDef.title,
        maxR,
        cur,
        cupDef.days,
        nextLabel,
        cur.length === 1
      );
    }
  }

  // 4) Group → Knockout continental cups (Libertadores, Champions League & Europa League)
  for (const cupId of ['libertadores', 'champions_league', 'europa_league'] as const) {
    const allC = state.fixtures.filter((f) => f.competition === cupId);
    if (allC.length === 0) continue;
    const grp = allC.filter((f) => f.stage === 'group');
    const ko = allC.filter((f) => f.stage === 'knockout');
    const cupTitle =
      cupId === 'libertadores'
        ? `Libertadores ${state.seasonYear}`
        : cupId === 'champions_league'
        ? `Champions League ${state.seasonYear}`
        : `Europa League ${state.seasonYear}`;

    if (ko.length === 0 && grp.length > 0 && grp.every((f) => f.played)) {
      const gA = calculateStandings(cupId, state, { stage: 'group', group: 'A' });
      const gB = calculateStandings(cupId, state, { stage: 'group', group: 'B' });
      const gC = calculateStandings(cupId, state, { stage: 'group', group: 'C' });
      const gD = calculateStandings(cupId, state, { stage: 'group', group: 'D' });
      const pairs: [string | undefined, string | undefined][] = [
        [gA[0]?.clubId, gB[1]?.clubId],
        [gB[0]?.clubId, gA[1]?.clubId],
        [gC[0]?.clubId, gD[1]?.clubId],
        [gD[0]?.clubId, gC[1]?.clubId],
      ];
      const nextDate = addDays(state.currentDate, 21);
      pairs.forEach(([h, a], i) => {
        if (!h || !a) return;
        state.fixtures.push({
          id: `${cupId}_ko_r1_${i}_${state.seasonYear}`,
          competition: cupId,
          stage: 'knockout',
          round: 1,
          roundLabel: 'Quartas de Final',
          date: nextDate,
          homeClubId: h,
          awayClubId: a,
          played: false,
        });
      });
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (ko.length > 0) {
      const maxR = ko.reduce((m, f) => Math.max(m, f.round), 0);
      const cur = ko.filter((f) => f.round === maxR);
      const nextLabel = cur.length === 4 ? 'Semifinal' : 'Grande Final';
      advanceKnockoutStage(
        state,
        cupId,
        cupTitle,
        maxR,
        cur,
        21,
        nextLabel,
        cur.length === 1
      );
    }
  }

  // 5) Copa Mundial
  const cupFixtures = state.fixtures.filter((f) => f.competition === 'copa_mundial');
  const maxCupRound = cupFixtures.reduce((m, f) => Math.max(m, f.round), 0);
  if (maxCupRound > 0) {
    const cur = cupFixtures.filter((f) => f.round === maxCupRound);
    const labels: Record<number, string> = { 1: 'Quartas de Final', 2: 'Semifinal', 3: 'Grande Final' };
    advanceKnockoutStage(
      state,
      'copa_mundial',
      `Copa Mundial ${state.seasonYear}`,
      maxCupRound,
      cur,
      21,
      labels[maxCupRound] || 'Fase Final',
      maxCupRound >= 4
    );
  }

  // 2) Estaduais
  const stateIds = Object.keys(STATE_COMPETITIONS).filter((id) => id !== 'copa_nordeste') as StateCompId[];
  for (const stateId of stateIds) {
    const sMeta = STATE_COMPETITIONS[stateId];
    const allS = state.fixtures.filter((f) => f.competition === stateId);
    if (allS.length === 0) continue;
    const ko = allS.filter((f) => f.stage === 'knockout');
    const groupFx = allS.filter((f) => f.stage !== 'knockout');

    if (ko.length === 0 && groupFx.every((f) => f.played)) {
      const nextDate = addDays(state.currentDate, 7);
      if (stateId === 'paulistao') {
        const hasGroups = state.stateGroups?.[stateId] && Object.keys(state.stateGroups[stateId]).length > 0;
        let pairs: [string | undefined, string | undefined][];
        if (hasGroups) {
          const gA = calculateStandings(stateId, state, { group: 'A' });
          const gB = calculateStandings(stateId, state, { group: 'B' });
          const gC = calculateStandings(stateId, state, { group: 'C' });
          const gD = calculateStandings(stateId, state, { group: 'D' });
          pairs = [
            [gA[0]?.clubId, gB[1]?.clubId],
            [gB[0]?.clubId, gA[1]?.clubId],
            [gC[0]?.clubId, gD[1]?.clubId],
            [gD[0]?.clubId, gC[1]?.clubId],
          ];
        } else {
          // Real 2027 FPF format: Top 8 of single 16-club league table advance to Quartas
          const table = calculateStandings(stateId, state);
          pairs = [
            [table[0]?.clubId, table[7]?.clubId],
            [table[1]?.clubId, table[6]?.clubId],
            [table[2]?.clubId, table[5]?.clubId],
            [table[3]?.clubId, table[4]?.clubId],
          ];
        }
        pairs.forEach(([h, a], i) => {
          if (!h || !a) return;
          state.fixtures.push({
            id: `${stateId}_ko_r1_${i}_${state.seasonYear}`,
            competition: stateId,
            stage: 'knockout',
            round: 1,
            roundLabel: 'Quartas de Final',
            date: nextDate,
            homeClubId: h,
            awayClubId: a,
            played: false,
          });
        });
      } else if (stateId === 'piauiense' || stateId === 'sulmatogrossense' || stateId === 'acreano') {
        const table = calculateStandings(stateId, state);
        if (table.length >= 2) {
          state.fixtures.push({
            id: `${stateId}_ko_r1_0_${state.seasonYear}`,
            competition: stateId,
            stage: 'knockout',
            round: 1,
            roundLabel: 'Final Estadual',
            date: nextDate,
            homeClubId: table[0].clubId,
            awayClubId: table[1].clubId,
            played: false,
          });
        }
      } else {
        const table = calculateStandings(stateId, state);
        if (table.length >= 4) {
          const pairs: [string, string][] = [
            [table[0].clubId, table[3].clubId],
            [table[1].clubId, table[2].clubId],
          ];
          pairs.forEach(([h, a], i) => {
            state.fixtures.push({
              id: `${stateId}_ko_r1_${i}_${state.seasonYear}`,
              competition: stateId,
              stage: 'knockout',
              round: 1,
              roundLabel: 'Semifinal',
              date: nextDate,
              homeClubId: h,
              awayClubId: a,
              played: false,
            });
          });
        }
      }
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (ko.length > 0) {
      const maxR = ko.reduce((m, f) => Math.max(m, f.round), 0);
      const cur = ko.filter((f) => f.round === maxR);
      const isFinal = cur.length === 1;
      const nextLabel = cur.length === 4 ? 'Semifinal' : 'Final Estadual';
      advanceKnockoutStage(
        state,
        stateId,
        `${sMeta.name} ${state.seasonYear}`,
        maxR,
        cur,
        7,
        nextLabel,
        isFinal
      );
    }
  }

  // 3) Série C: 1ª Fase → Quadrangular do Acesso (Grupos A e B) → Final
  const cAll = state.fixtures.filter((f) => f.competition === 'serie_c');
  if (cAll.length > 0) {
    const cFirst = cAll.filter((f) => !f.stage || f.stage === 'league');
    const cQuad = cAll.filter((f) => f.stage === 'quadrangular');
    const cFinal = cAll.filter((f) => f.stage === 'knockout');

    if (cQuad.length === 0 && cFirst.length > 0 && cFirst.every((f) => f.played)) {
      const top8 = calculateStandings('serie_c', state, { stage: 'league' }).slice(0, 8).map((r) => r.clubId);
      if (top8.length === 8) {
        const gA = [top8[0], top8[3], top8[4], top8[7]];
        const gB = [top8[1], top8[2], top8[5], top8[6]];
        const quadMap: Record<string, string> = {};
        gA.forEach((id) => (quadMap[id] = 'A'));
        gB.forEach((id) => (quadMap[id] = 'B'));
        state.serieCQuadrangular = quadMap;

        const qStart = addDays(state.currentDate, 7);
        state.fixtures.push(
          ...generateRoundRobinFixtures(gA, 'serie_c', qStart, 7, {
            doubleRound: true,
            stage: 'quadrangular',
            group: 'A',
            roundPrefix: 'Quad.',
            idSuffix: 'qA',
          }),
          ...generateRoundRobinFixtures(gB, 'serie_c', qStart, 7, {
            doubleRound: true,
            stage: 'quadrangular',
            group: 'B',
            roundPrefix: 'Quad.',
            idSuffix: 'qB',
          })
        );
        state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
        state.inbox.unshift({
          id: `msg_seriec_quad_${state.seasonYear}`,
          date: state.currentDate,
          from: 'CBF — Diretoria de Competições',
          role: 'Série C',
          subject: 'Definidos os Quadrangulares do Acesso da Série C!',
          body: `A 1ª Fase da Série C chegou ao fim. Os 8 melhores clubes foram divididos em dois quadrangulares decisivos — os 2 primeiros de cada grupo sobem para a Série B!\n\nGrupo A: ${gA.map((id) => state.clubs[id]?.shortName).join(', ')}\nGrupo B: ${gB.map((id) => state.clubs[id]?.shortName).join(', ')}`,
          category: 'competicao',
          read: false,
          important: true,
        });
      }
    } else if (cFinal.length === 0 && cQuad.length > 0 && cQuad.every((f) => f.played)) {
      const qA = calculateStandings('serie_c', state, { stage: 'quadrangular', group: 'A' });
      const qB = calculateStandings('serie_c', state, { stage: 'quadrangular', group: 'B' });
      if (qA[0] && qB[0]) {
        state.fixtures.push({
          id: `serie_c_final_${state.seasonYear}`,
          competition: 'serie_c',
          stage: 'knockout',
          round: 1,
          roundLabel: 'Grande Final',
          date: addDays(state.currentDate, 7),
          homeClubId: qA[0].clubId,
          awayClubId: qB[0].clubId,
          played: false,
        });
        state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
      }
    } else if (cFinal.length > 0 && cFinal.every((f) => f.played)) {
      const winnerId = getMatchWinner(cFinal[0]);
      recordTrophyOnce(
        state,
        `Brasileirão Série C ${state.seasonYear}`,
        winnerId,
        winnerId === state.manager.clubId
          ? `Parabéns! O ${state.clubs[winnerId]?.shortName} conquistou o título do Brasileirão Série C e garantiu o acesso à Série B!`
          : `O ${state.clubs[winnerId]?.name} sagrou-se campeão do Brasileirão Série C ${state.seasonYear}.`,
        'serie_c'
      );
    }
  }

  // 4) Série D: 8 Grupos Regionais (A1–A8) → 2ª Fase (32) → Oitavas (16) → Quartas (8, vale acesso!) → Semi (4 sobem!) → Final
  const dAll = state.fixtures.filter((f) => f.competition === 'serie_d');
  if (dAll.length > 0) {
    const dGroups = dAll.filter((f) => f.stage === 'group');
    const dKo = dAll.filter((f) => f.stage === 'knockout');

    if (dKo.length === 0 && dGroups.length > 0 && dGroups.every((f) => f.played)) {
      const gKeys = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
      const standingsMap: Record<string, StandingRow[]> = {};
      gKeys.forEach((k) => {
        standingsMap[k] = calculateStandings('serie_d', state, { stage: 'group', group: k });
      });

      // Official CBF cross-bracket between adjacent groups: (A1×A2), (A3×A4), (A5×A6), (A7×A8)
      const pairs: [string | undefined, string | undefined][] = [];
      for (let i = 0; i < gKeys.length; i += 2) {
        const g1 = standingsMap[gKeys[i]] || [];
        const g2 = standingsMap[gKeys[i + 1]] || [];
        pairs.push([g1[0]?.clubId, g2[3]?.clubId]);
        pairs.push([g2[1]?.clubId, g1[2]?.clubId]);
        pairs.push([g2[0]?.clubId, g1[3]?.clubId]);
        pairs.push([g1[1]?.clubId, g2[2]?.clubId]);
      }

      const nextDate = addDays(state.currentDate, 7);
      pairs.forEach(([h, a], i) => {
        if (!h || !a) return;
        state.fixtures.push({
          id: `serie_d_ko_r1_${i}_${state.seasonYear}`,
          competition: 'serie_d',
          stage: 'knockout',
          round: 1,
          roundLabel: '2ª Fase (Mata-Mata)',
          date: nextDate,
          homeClubId: h,
          awayClubId: a,
          played: false,
        });
      });
      state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
    } else if (dKo.length > 0) {
      const maxR = dKo.reduce((m, f) => Math.max(m, f.round), 0);
      const cur = dKo.filter((f) => f.round === maxR);
      const isFinal = cur.length === 1;
      const nextLabel =
        cur.length === 16
          ? 'Oitavas de Final'
          : cur.length === 8
          ? 'Quartas de Final (Vale Acesso)'
          : cur.length === 4
          ? 'Semifinal (Acesso Garantido!)'
          : 'Grande Final';
      advanceKnockoutStage(
        state,
        'serie_d',
        `Brasileirão Série D ${state.seasonYear}`,
        maxR,
        cur,
        7,
        nextLabel,
        isFinal
      );
    }
  }
}

export function isNationalSeasonFinished(state: SaveState): boolean {
  const userClub = state.clubs[state.manager.clubId];
  if (!userClub) return false;
  if (userClub.leagueId === 'estadual') {
    const myFx = state.fixtures.filter(
      (f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id
    );
    return myFx.length > 0 && myFx.every((f) => f.played);
  }
  const leagueFixtures = state.fixtures.filter((f) => f.competition === userClub.leagueId);
  if (leagueFixtures.length === 0) return false;
  return leagueFixtures.every((f) => f.played);
}

/**
 * Virada de Temporada: Promoção e Rebaixamento reais entre Séries A ↔ B ↔ C ↔ D,
 * entrega de títulos nacionais, envelhecimento do elenco e novo calendário!
 */
export function startNextSeason(state: SaveState): {
  newYear: number;
  summaryMessage: string;
} {
  const oldYear = state.seasonYear;
  const newYear = oldYear + 1;
  const userClubId = state.manager.clubId;
  const oldUserLeague = state.clubs[userClubId].leagueId;

  // Record league champions
  ([
    'brasileirao',
    'serie_b',
    'argentina_primera',
    'argentina_nacional',
    'paraguay_primera',
    'paraguay_intermedia',
    'bolivia_profesional',
    'chile_primera',
    'colombia_primera_a',
    'ecuador_serie_a',
    'peru_liga1',
    'uruguay_primera',
    'uruguay_segunda',
    'venezuela_primera',
    'premier_league',
    'championship',
    'league_one',
    'league_two',
    'laliga',
    'laliga2',
    'serie_a_ita',
    'serie_b_ita',
    'bundesliga',
    'bundesliga2',
    'ligue1',
    'ligue2',
    'primeira_liga',
    'eredivisie',
    'pro_league',
    'super_lig',
    'scottish_prem',
    'super_league_gre',
    'austrian_bundesliga',
    'swiss_super_league',
    'danish_superliga',
    'eliteserien',
    'allsvenskan',
    'mls',
    'liga_mx',
    'liga_fpd',
    'saudi_pro',
    'j1_league',
    'chinese_super',
    'psl_africa_sul',
    'africa_elite',
    'a_league',
  ] as LeagueId[]).forEach((lid) => {
    const tbl = calculateStandings(lid, state);
    if (tbl.length > 0 && tbl[0]) {
      recordTrophyOnce(
        state,
        `${LEAGUES[lid].name} ${oldYear}`,
        tbl[0].clubId,
        `O ${state.clubs[tbl[0].clubId]?.name} encerrou a temporada como campeão da ${LEAGUES[lid].name} ${oldYear}.`,
        lid
      );
    }
  });

  // Persist compact season history snapshot for every club across active leagues
  const seasonChampions: Partial<Record<CompetitionType, string>> = {};
  const seasonClubRecords: Record<
    string,
    {
      leagueId: LeagueId;
      position: number;
      played: number;
      won: number;
      drawn: number;
      lost: number;
      goalsFor: number;
      goalsAgainst: number;
      points: number;
    }
  > = {};
  (Object.keys(LEAGUES) as LeagueId[]).forEach((lid) => {
    if (lid === 'estadual' || lid === 'argentina_elite' || lid === 'conmebol_elite' || lid === 'europa_elite') return;
    const tbl = calculateStandings(lid, state);
    if (tbl.length === 0) return;
    if (tbl[0]) seasonChampions[lid] = tbl[0].clubId;
    tbl.forEach((row, idx) => {
      seasonClubRecords[row.clubId] = {
        leagueId: lid,
        position: idx + 1,
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        points: row.points,
      };
    });
  });
  state.trophies
    .filter((t) => t.year === String(oldYear) && t.competitionId)
    .forEach((t) => {
      if (t.competitionId) seasonChampions[t.competitionId] = t.clubId;
    });
  state.pastSeasons = [
    {
      year: oldYear,
      champions: seasonChampions,
      userClubId,
      clubRecords: seasonClubRecords,
    },
    ...(state.pastSeasons || []).filter((ps) => ps.year !== oldYear),
  ];

  // Compute promotions & relegations in Brazil
  const aTable = calculateStandings('brasileirao', state);
  const bTable = calculateStandings('serie_b', state);
  const cFirst = calculateStandings('serie_c', state, { stage: 'league' });
  const cQuadA = calculateStandings('serie_c', state, { stage: 'quadrangular', group: 'A' });
  const cQuadB = calculateStandings('serie_c', state, { stage: 'quadrangular', group: 'B' });

  const relegatedFromA = aTable.slice(-4).map((r) => r.clubId);
  const promotedFromB = bTable.slice(0, 4).map((r) => r.clubId);
  const relegatedFromB = bTable.slice(-4).map((r) => r.clubId);
  const promotedFromC = [...cQuadA.slice(0, 2), ...cQuadB.slice(0, 2)].map((r) => r.clubId);
  const relegatedFromC = cFirst.slice(-(oldYear === 2027 ? 2 : 4)).map((r) => r.clubId);

  // Série D 4 semifinalists promoted to Série C (winners of Quartas = round 3 KO in 64-club format)
  const dQuarters = state.fixtures.filter((f) => f.competition === 'serie_d' && f.stage === 'knockout' && f.round === 3);
  const promotedFromD = dQuarters.filter((f) => f.played).map(getMatchWinner);

  relegatedFromA.forEach((id) => {
    if (state.clubs[id]) state.clubs[id].leagueId = 'serie_b';
  });
  promotedFromB.forEach((id) => {
    if (state.clubs[id]) state.clubs[id].leagueId = 'brasileirao';
  });
  relegatedFromB.forEach((id) => {
    if (state.clubs[id]) state.clubs[id].leagueId = 'serie_c';
  });
  promotedFromC.forEach((id) => {
    if (state.clubs[id]) state.clubs[id].leagueId = 'serie_b';
  });
  relegatedFromC.forEach((id) => {
    if (state.clubs[id]) state.clubs[id].leagueId = 'serie_d';
  });
  promotedFromD.forEach((id) => {
    if (state.clubs[id]) state.clubs[id].leagueId = 'serie_c';
  });

  // Compute promotions & relegations in Argentina (2 up / 2 down)
  const arg1Table = calculateStandings('argentina_primera', state);
  const arg2Table = calculateStandings('argentina_nacional', state);
  if (arg1Table.length >= 20 && arg2Table.length >= 20) {
    arg1Table.slice(-2).forEach((r) => {
      if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = 'argentina_nacional';
    });
    arg2Table.slice(0, 2).forEach((r) => {
      if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = 'argentina_primera';
    });
  }

  // Compute promotions & relegations in Paraguay (2 up / 2 down)
  const par1Table = calculateStandings('paraguay_primera', state);
  const par2Table = calculateStandings('paraguay_intermedia', state);
  if (par1Table.length >= 10 && par2Table.length >= 10) {
    par1Table.slice(-2).forEach((r) => {
      if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = 'paraguay_intermedia';
    });
    par2Table.slice(0, 2).forEach((r) => {
      if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = 'paraguay_primera';
    });
  }

  // Compute promotions & relegations in Uruguay (2 up / 2 down)
  const uru1Table = calculateStandings('uruguay_primera', state);
  const uru2Table = calculateStandings('uruguay_segunda', state);
  if (uru1Table.length >= 12 && uru2Table.length >= 10) {
    uru1Table.slice(-2).forEach((r) => {
      if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = 'uruguay_segunda';
    });
    uru2Table.slice(0, 2).forEach((r) => {
      if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = 'uruguay_primera';
    });
  }

  // Compute promotions & relegations across European pyramids
  const euroPairs: [LeagueId, LeagueId, number][] = [
    ['premier_league', 'championship', 3],
    ['championship', 'league_one', 3],
    ['league_one', 'league_two', 4],
    ['laliga', 'laliga2', 3],
    ['serie_a_ita', 'serie_b_ita', 3],
    ['bundesliga', 'bundesliga2', 2],
    ['ligue1', 'ligue2', 2],
  ];
  for (const [topLid, secLid, slots] of euroPairs) {
    const topTbl = calculateStandings(topLid, state);
    const secTbl = calculateStandings(secLid, state);
    if (topTbl.length >= 10 && secTbl.length >= 10) {
      topTbl.slice(-slots).forEach((r) => {
        if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = secLid;
      });
      secTbl.slice(0, slots).forEach((r) => {
        if (state.clubs[r.clubId]) state.clubs[r.clubId].leagueId = topLid;
      });
    }
  }

  // Evolve AI club reputations and transfer budgets from previous season performance & division moves
  const leagueCounts: Record<string, number> = {};
  Object.values(seasonClubRecords).forEach((rec) => {
    leagueCounts[rec.leagueId] = (leagueCounts[rec.leagueId] || 0) + 1;
  });
  Object.values(state.clubs).forEach((club) => {
    if (club.id === userClubId) return;
    const rec = seasonClubRecords[club.id];
    const promoted = rec && club.leagueId !== rec.leagueId && (
      (rec.leagueId === 'serie_b' && club.leagueId === 'brasileirao') ||
      (rec.leagueId === 'serie_c' && club.leagueId === 'serie_b') ||
      (rec.leagueId === 'serie_d' && club.leagueId === 'serie_c') ||
      (rec.leagueId === 'championship' && club.leagueId === 'premier_league') ||
      (rec.leagueId === 'league_one' && club.leagueId === 'championship') ||
      (rec.leagueId === 'league_two' && club.leagueId === 'league_one') ||
      (rec.leagueId === 'laliga2' && club.leagueId === 'laliga') ||
      (rec.leagueId === 'serie_b_ita' && club.leagueId === 'serie_a_ita') ||
      (rec.leagueId === 'bundesliga2' && club.leagueId === 'bundesliga') ||
      (rec.leagueId === 'ligue2' && club.leagueId === 'ligue1') ||
      (rec.leagueId === 'argentina_nacional' && club.leagueId === 'argentina_primera') ||
      (rec.leagueId === 'paraguay_intermedia' && club.leagueId === 'paraguay_primera') ||
      (rec.leagueId === 'uruguay_segunda' && club.leagueId === 'uruguay_primera')
    );
    const relegated = rec && club.leagueId !== rec.leagueId && !promoted;
    const isChamp = rec && rec.position === 1 && rec.played >= 10;
    const totalTeams = rec ? leagueCounts[rec.leagueId] || 20 : 20;

    let repDelta = 0;
    let budgetFactor = 1.0;
    if (isChamp) {
      repDelta += 2;
      budgetFactor *= 1.16;
    } else if (rec && rec.played >= 10 && rec.position <= Math.max(4, Math.round(totalTeams * 0.22))) {
      repDelta += 1;
      budgetFactor *= 1.08;
    } else if (rec && rec.played >= 10 && rec.position > Math.round(totalTeams * 0.8)) {
      repDelta -= 1;
      budgetFactor *= 0.9;
    }
    if (promoted) {
      repDelta += 2;
      budgetFactor *= 1.2;
    } else if (relegated) {
      repDelta -= 2;
      budgetFactor *= 0.82;
    }
    if (repDelta !== 0) {
      club.reputation = clamp(club.reputation + repDelta, 28, 98);
    }
    if (budgetFactor !== 1.0) {
      club.transferBudget = Math.max(0, Math.round((club.transferBudget * budgetFactor) / 50_000) * 50_000);
    }
  });

  // Archive official annual season awards BEFORE resetting player stats
  const awardLeagueId = state.clubs[userClubId]?.leagueId || 'brasileirao';
  const awardClubIds = new Set(
    Object.values(state.clubs)
      .filter((c) => c.leagueId === awardLeagueId)
      .map((c) => c.id)
  );
  const awardPool = Object.values(state.players).filter((p) => awardClubIds.has(p.clubId) && p.stats.apps > 0);
  if (awardPool.length > 0) {
    const avgRat = (pl: Player) => (pl.stats.ratingCount > 0 ? pl.stats.ratingSum / pl.stats.ratingCount : 0);
    const awScore = (pl: Player) => avgRat(pl) * 10 + pl.stats.goals * 1.4 + pl.stats.assists * 0.9 + pl.stats.cleanSheets * 1.2;
    const toWinner = (pl: Player | undefined, label: string): SeasonAwardWinner | undefined =>
      pl ? { playerId: pl.id, playerName: pl.name, clubId: pl.clubId, position: pl.position, statLabel: label } : undefined;
    const mvp = [...awardPool].sort((a, b) => awScore(b) - awScore(a))[0];
    const topScorer = [...awardPool].sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)[0];
    const topAssister = [...awardPool].sort((a, b) => b.stats.assists - a.stats.assists || b.stats.goals - a.stats.goals)[0];
    const goldenGlove = [...awardPool].filter((p) => p.position === 'GOL').sort((a, b) => b.stats.cleanSheets - a.stats.cleanSheets || avgRat(b) - avgRat(a))[0];
    const goldenBoy = [...awardPool].filter((p) => p.age <= 21).sort((a, b) => awScore(b) - awScore(a))[0];
    const pickTots = (pos: string[], n: number) =>
      [...awardPool].filter((p) => pos.includes(p.position)).sort((a, b) => awScore(b) - awScore(a)).slice(0, n);
    const totsPlayers = [
      ...pickTots(['GOL'], 1),
      ...pickTots(['LE'], 1),
      ...pickTots(['ZAG'], 2),
      ...pickTots(['LD'], 1),
      ...pickTots(['VOL', 'MC', 'MEI', 'ME', 'MD'], 3),
      ...pickTots(['PE', 'PD', 'ATA'], 3),
    ];
    const rec: SeasonAwardsRecord = {
      year: oldYear,
      leagueId: awardLeagueId,
      mvp: toWinner(mvp, `Nota ${avgRat(mvp).toFixed(2)}`),
      topScorer: toWinner(topScorer, `${topScorer.stats.goals} gol(s)`),
      topAssister: toWinner(topAssister, `${topAssister.stats.assists} assist.`),
      goldenGlove: goldenGlove ? toWinner(goldenGlove, `${goldenGlove.stats.cleanSheets} jogo(s) s/ sofrer gol`) : undefined,
      goldenBoy: goldenBoy ? toWinner(goldenBoy, `${goldenBoy.age} anos · Nota ${avgRat(goldenBoy).toFixed(2)}`) : undefined,
      teamOfSeason: totsPlayers.map((pl) => ({
        playerId: pl.id,
        playerName: pl.name,
        clubId: pl.clubId,
        position: pl.position,
        statLabel: `${pl.stats.goals}G · ${pl.stats.assists}A`,
      })),
    };
    if (!state.seasonAwards) state.seasonAwards = [];
    state.seasonAwards.unshift(rec);
    state.inbox.unshift({
      id: `msg_awards_${oldYear}`,
      date: `${newYear}-01-01`,
      from: 'Cerimônia Oficial',
      role: getCompetitionName(awardLeagueId),
      subject: `Premiação Oficial da Temporada ${oldYear}`,
      body: [
        `Os vencedores oficiais da temporada ${oldYear} foram anunciados:`,
        mvp ? `• Craque da Temporada: ${mvp.name} (${state.clubs[mvp.clubId]?.shortName}) — nota ${avgRat(mvp).toFixed(2)}` : '',
        topScorer ? `• Artilheiro: ${topScorer.name} (${state.clubs[topScorer.clubId]?.shortName}) — ${topScorer.stats.goals} gols` : '',
        topAssister ? `• Líder em Assistências: ${topAssister.name} (${state.clubs[topAssister.clubId]?.shortName}) — ${topAssister.stats.assists} assistências` : '',
        goldenGlove ? `• Luva de Ouro: ${goldenGlove.name} (${state.clubs[goldenGlove.clubId]?.shortName}) — ${goldenGlove.stats.cleanSheets} jogos sem sofrer gol` : '',
        goldenBoy ? `• Revelação Sub-21: ${goldenBoy.name} (${state.clubs[goldenBoy.clubId]?.shortName})` : '',
        '',
        'Confira a Seleção da Temporada completa na aba Histórico → Prêmios & Recordes.',
      ]
        .filter(Boolean)
        .join('\n'),
      category: 'competicao',
      read: false,
      important: true,
    });
  }

  // Age players, process realistic veteran retirements (36+), and reset season stats
  const squadCountByClub = new Map<string, number>();
  Object.values(state.players).forEach((p) => {
    if (p.clubId !== 'free_agent') {
      squadCountByClub.set(p.clubId, (squadCountByClub.get(p.clubId) || 0) + 1);
    }
  });
  const retiredUserNames: string[] = [];
  const expiredUserNames: string[] = [];
  const preContractJoined: string[] = [];
  const preContractLeft: string[] = [];
  const retiredIds = new Set<string>();

  Object.values(state.players).forEach((p) => {
    p.age += 1;
    const clubCount = squadCountByClub.get(p.clubId) || 0;
    const retireChance =
      p.age >= 40 ? 0.85 : p.age === 39 ? 0.55 : p.age === 38 ? 0.35 : p.age === 37 ? 0.2 : p.age === 36 ? 0.1 : 0;
    if (p.clubId !== 'free_agent' && retireChance > 0 && clubCount > 16 && Math.random() < retireChance) {
      if (p.clubId === userClubId) retiredUserNames.push(`${p.name} (${p.age} anos, ${p.position})`);
      squadCountByClub.set(p.clubId, clubCount - 1);
      retiredIds.add(p.id);
      delete state.players[p.id];
      return;
    }

    if (p.age <= 22 && p.overall < p.potential) {
      p.overall = Math.min(p.potential, p.overall + 1);
    } else if (p.age >= 34 && Math.random() < 0.45) {
      p.overall = Math.max(48, p.overall - 1);
    }
    p.marketValue = estimateMarketValue(p.overall, p.age, p.position);
    p.condition = 96;
    p.sharpness = 78;
    p.injuryDays = 0;
    p.injuryName = undefined;
    p.suspendedMatches = 0;
    p.calledUpFor = undefined;
    if (p.preContractClubId && state.clubs[p.preContractClubId] && p.contractUntil <= oldYear) {
      const destId = p.preContractClubId;
      const oldClubId = p.clubId;
      if (destId === userClubId) {
        preContractJoined.push(`${p.name} (${p.position}, ex-${state.clubs[oldClubId]?.shortName || 'Livre'})`);
      } else if (oldClubId === userClubId) {
        preContractLeft.push(`${p.name} (${p.position}, para o ${state.clubs[destId].shortName})`);
      }
      p.clubId = destId;
      p.contractUntil = newYear + 3;
      p.transferListed = false;
      p.playingTimePromise = undefined;
      p.preContractClubId = undefined;
      p.morale = Math.max(75, p.morale);
      state.transfers.unshift({
        id: `tr_bosman_${p.id}_${newYear}`,
        date: `${newYear}-01-01`,
        playerId: p.id,
        playerName: p.name,
        fromClubId: oldClubId,
        toClubId: destId,
        fee: 0,
      });
    } else if (p.clubId !== userClubId && p.clubId !== 'free_agent' && !p.loan && p.contractUntil <= state.seasonYear) {
      p.contractUntil = newYear + 2;
    } else if (
      p.clubId === userClubId &&
      !p.loan &&
      p.contractUntil <= oldYear &&
      (squadCountByClub.get(userClubId) || 0) > 12
    ) {
      expiredUserNames.push(`${p.name} (${p.position}, ${p.age} anos, OVR ${p.overall})`);
      squadCountByClub.set(userClubId, (squadCountByClub.get(userClubId) || 1) - 1);
      p.clubId = 'free_agent';
      p.transferListed = false;
      p.playingTimePromise = undefined;
      p.pendingRegistration = false;
      p.pendingRegistrationReason = undefined;
      p.morale = Math.min(65, Math.max(45, p.morale));
    }
    if (p.stats.apps > 0) {
      p.careerApps = (p.careerApps || 0) + p.stats.apps;
      p.careerGoals = (p.careerGoals || 0) + p.stats.goals;
      p.careerAssists = (p.careerAssists || 0) + p.stats.assists;
    }
    p.stats = {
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
    };
    p.form = [];
  });

  if (retiredIds.size > 0) {
    state.scoutedIds = state.scoutedIds.filter((id) => !retiredIds.has(id));
    state.scouts.forEach((sc) => {
      sc.discoveredPlayerIds = sc.discoveredPlayerIds.filter((id) => !retiredIds.has(id));
    });
    if (state.newsSubscriptions) {
      state.newsSubscriptions.players = state.newsSubscriptions.players.filter((id) => !retiredIds.has(id));
    }
    state.inbox.forEach((m) => {
      if (
        m.action?.type === 'incoming_bid' &&
        m.action.status === 'pending' &&
        retiredIds.has(m.action.playerId)
      ) {
        m.action.status = 'rejected';
      }
    });
  }

  if (retiredIds.size > 0) {
    state.scoutedIds = state.scoutedIds.filter((id) => !retiredIds.has(id));
    state.scouts.forEach((sc) => {
      sc.discoveredPlayerIds = sc.discoveredPlayerIds.filter((id) => !retiredIds.has(id));
    });
    state.inbox.forEach((m) => {
      if (
        m.action?.type === 'incoming_bid' &&
        m.action.status === 'pending' &&
        retiredIds.has(m.action.playerId)
      ) {
        m.action.status = 'rejected';
      }
    });
  }

  // Return loaned players whose loan spell ends with the new season
  const returnedInNames: string[] = [];
  const returnedOutNames: string[] = [];
  Object.values(state.players).forEach((p) => {
    if (p.loan && p.loan.untilSeasonYear <= newYear) {
      const parentClub = state.clubs[p.loan.fromClubId];
      const currentClub = state.clubs[p.clubId];
      if (p.loan.buyObligation && p.loan.buyOptionFee && parentClub && currentClub && currentClub.balance >= p.loan.buyOptionFee * 0.5) {
        const fee = p.loan.buyOptionFee;
        currentClub.transferBudget = Math.max(0, currentClub.transferBudget - fee);
        currentClub.balance -= fee;
        parentClub.transferBudget += fee;
        parentClub.balance += fee;
        p.contractUntil = newYear + 3;
        state.transfers.unshift({
          id: `tr_oblig_${p.id}_${newYear}`,
          date: `${newYear}-01-01`,
          playerId: p.id,
          playerName: p.name,
          fromClubId: parentClub.id,
          toClubId: currentClub.id,
          fee,
        });
        if (currentClub.id === userClubId) {
          returnedOutNames.push(`${p.name} (compra obrigatória concluída por ${formatMoney(fee)})`);
        } else if (parentClub.id === userClubId) {
          returnedInNames.push(`${p.name} (vendido em definitivo por ${formatMoney(fee)})`);
        }
        delete p.loan;
        return;
      }
      if (parentClub) {
        if (parentClub.id === userClubId) {
          returnedInNames.push(`${p.name} (${p.position}, volta de ${currentClub?.shortName || p.clubId})`);
        } else if (p.clubId === userClubId) {
          returnedOutNames.push(`${p.name} (${p.position}, retorna ao ${parentClub.shortName})`);
        }
        p.clubId = parentClub.id;
        p.contractUntil = Math.max(p.contractUntil, newYear + 1);
        p.playingTimePromise = undefined;
        p.morale = Math.max(60, p.morale);
      }
      delete p.loan;
    }
  });
  if (preContractJoined.length > 0 || preContractLeft.length > 0) {
    const parts: string[] = [];
    if (preContractJoined.length > 0) parts.push(`Chegaram sem custo:\n${preContractJoined.map((x) => `• ${x}`).join('\n')}`);
    if (preContractLeft.length > 0) parts.push(`Saíram por pré-contrato:\n${preContractLeft.map((x) => `• ${x}`).join('\n')}`);
    state.inbox.unshift({
      id: `msg_bosman_${newYear}`,
      date: `${newYear}-01-01`,
      from: 'Departamento Jurídico',
      role: 'Pré-Contratos (Bosman)',
      subject: `Movimentações de pré-contrato — ${newYear}`,
      body: parts.join('\n\n'),
      category: 'transferencia',
      read: false,
      important: true,
    });
  }

  // Periodic staff evaluation & expiring contract alerts
  const staffAlerts = evaluateStaffAtSeasonEnd(state, newYear);
  if (staffAlerts.length > 0) {
    state.inbox.unshift({
      id: `msg_staff_eval_${newYear}`,
      date: `${newYear}-01-01`,
      from: 'Diretoria Executiva',
      role: 'Avaliação Anual da Comissão',
      subject: `Avaliação da comissão técnica (${newYear})`,
      body: `A avaliação anual dos departamentos técnicos foi concluída.\n\nProfissionais com contrato próximo do vencimento:\n${staffAlerts.map((a) => `• ${a}`).join('\n')}\n\nAcesse a aba Comissão Técnica para renovar ou buscar substitutos.`,
      category: 'diretoria',
      read: false,
    });
  }

  // Refresh lineups cleanly after retirements & loan returns
  Object.keys(state.clubs).forEach((cid) => ensureValidClubLineup(cid, state, true));
  if (retiredUserNames.length > 0) {
    state.inbox.unshift({
      id: `msg_retire_${newYear}`,
      date: `${newYear}-01-01`,
      from: 'Departamento de Futebol',
      role: 'Elenco',
      subject: `Aposentadoria(s) ao fim da temporada ${oldYear}`,
      body: `Os seguintes atletas anunciaram aposentadoria do futebol profissional:\n\n${retiredUserNames
        .map((n) => `• ${n}`)
        .join('\n')}\n\nAgradecemos pelos serviços prestados ao clube.`,
      category: 'diretoria',
      read: false,
    });
    logTimelineEvent(
      state,
      'carreira',
      `Aposentadoria(s) (${oldYear})`,
      retiredUserNames.join(', ')
    );
  }
  if (expiredUserNames.length > 0) {
    state.inbox.unshift({
      id: `msg_expired_${newYear}`,
      date: `${newYear}-01-01`,
      from: 'Departamento Jurídico',
      role: 'Contratos',
      subject: `Saída(s) por fim de contrato (${oldYear})`,
      body: `Os seguintes atletas não tiveram o vínculo renovado e deixaram o clube sem custos para o mercado livre:\n\n${expiredUserNames
        .map((n) => `• ${n}`)
        .join('\n')}`,
      category: 'contrato',
      read: false,
      important: true,
    });
    logTimelineEvent(
      state,
      'mercado',
      `Fim de contrato (${oldYear})`,
      expiredUserNames.join(', ')
    );
  }
  if (returnedInNames.length > 0 || returnedOutNames.length > 0) {
    const parts: string[] = [];
    if (returnedInNames.length > 0) {
      parts.push(`Retornaram ao clube:\n${returnedInNames.map((n) => `• ${n}`).join('\n')}`);
    }
    if (returnedOutNames.length > 0) {
      parts.push(`Encerraram empréstimo e saíram:\n${returnedOutNames.map((n) => `• ${n}`).join('\n')}`);
    }
    state.inbox.unshift({
      id: `msg_loans_${newYear}`,
      date: `${newYear}-01-01`,
      from: 'Diretoria de Futebol',
      role: 'Contratos & Empréstimos',
      subject: `Movimentação de empréstimos — Temporada ${newYear}`,
      body: parts.join('\n\n'),
      category: 'transferencia',
      read: false,
    });
  }

  // Advance season year & regenerate full calendar
  state.seasonYear = newYear;
  const userCountry = state.clubs[userClubId].country;
  const userCont = LEAGUES[state.clubs[userClubId].leagueId].continent;
  state.currentDate =
    userCountry === 'Brasil'
      ? `${newYear}-01-02`
      : userCont === 'america_sul' || userCont === 'america_norte' || state.clubs[userClubId].leagueId === 'j1_league' || state.clubs[userClubId].leagueId === 'chinese_super' || state.clubs[userClubId].leagueId === 'africa_elite'
      ? `${newYear}-02-01`
      : userCont === 'oceania'
      ? `${newYear}-10-08`
      : `${newYear}-08-08`;

  // Next year's Supercopa features previous Brasileirão champion × Copa do Brasil champion
  const cdbFinal = state.fixtures
    .filter((f) => f.competition === 'copa_brasil' && f.stage === 'knockout')
    .sort((a, b) => b.round - a.round)[0];
  const prevSerAChamp = aTable[0]?.clubId || 'flamengo';
  const prevCdbChamp = cdbFinal && cdbFinal.played ? getMatchWinner(cdbFinal) : aTable[1]?.clubId || 'palmeiras';
  const supercopaPair: [string, string] = [
    prevSerAChamp,
    prevCdbChamp === prevSerAChamp ? aTable[1]?.clubId || 'palmeiras' : prevCdbChamp,
  ];
  const libertadoresOverride = [
    ...aTable.slice(0, 8).map((r) => r.clubId),
    'river_plate',
    'boca_juniors',
    'rosario_central',
    'argentinos_jrs',
    'penarol',
    'olimpia',
    'colo_colo',
    'ind_del_valle',
  ];

  const { fixtures, stateGroups, serieDGroups, cupGroups } = generateSeasonFixtures(state.clubs, newYear, {
    activeCountries: state.activeCountries,
    supercopaPair,
    libertadoresOverride,
  });
  state.fixtures = fixtures;
  state.stateGroups = stateGroups;
  state.serieDGroups = serieDGroups;
  state.cupGroups = cupGroups;
  state.serieCQuadrangular = {};
  advanceInternationalSeason(state, newYear);

  // Check if user moved division
  const newUserLeague = state.clubs[userClubId].leagueId;
  const userMoveNote =
    newUserLeague !== oldUserLeague
      ? `Seu clube mudou da ${LEAGUES[oldUserLeague].shortName} para a ${LEAGUES[newUserLeague].shortName}!`
      : `Seu clube permanece na ${LEAGUES[newUserLeague].shortName}.`;

  // Inject new-season budget bonus
  const userClub = state.clubs[userClubId];
  const tierBonus =
    newUserLeague === 'brasileirao'
      ? 12_000_000
      : newUserLeague === 'serie_b'
      ? 4_000_000
      : newUserLeague === 'serie_c'
      ? 1_500_000
      : newUserLeague === 'serie_d'
      ? 700_000
      : newUserLeague === 'argentina_primera'
      ? 5_500_000
      : newUserLeague === 'argentina_nacional'
      ? 1_200_000
      : newUserLeague === 'paraguay_primera'
      ? 2_200_000
      : newUserLeague === 'paraguay_intermedia'
      ? 650_000
      : newUserLeague === 'colombia_primera_a'
      ? 3_500_000
      : newUserLeague === 'chile_primera'
      ? 3_200_000
      : newUserLeague === 'ecuador_serie_a'
      ? 3_000_000
      : newUserLeague === 'peru_liga1'
      ? 2_800_000
      : newUserLeague === 'uruguay_primera'
      ? 2_600_000
      : newUserLeague === 'bolivia_profesional'
      ? 2_200_000
      : newUserLeague === 'venezuela_primera'
      ? 2_000_000
      : newUserLeague === 'uruguay_segunda'
      ? 650_000
      : newUserLeague === 'premier_league'
      ? 40_000_000
      : newUserLeague === 'championship'
      ? 12_000_000
      : newUserLeague === 'league_one'
      ? 3_500_000
      : newUserLeague === 'league_two'
      ? 1_500_000
      : newUserLeague === 'laliga' || newUserLeague === 'serie_a_ita' || newUserLeague === 'bundesliga'
      ? 26_000_000
      : newUserLeague === 'ligue1'
      ? 22_000_000
      : newUserLeague === 'saudi_pro'
      ? 32_000_000
      : ['primeira_liga', 'eredivisie', 'mls', 'liga_mx'].includes(newUserLeague)
      ? 12_000_000
      : ['pro_league', 'super_lig', 'j1_league', 'chinese_super'].includes(newUserLeague)
      ? 8_000_000
      : ['scottish_prem', 'super_league_gre', 'austrian_bundesliga', 'swiss_super_league', 'danish_superliga', 'eliteserien', 'allsvenskan', 'africa_elite'].includes(newUserLeague)
      ? 4_500_000
      : ['laliga2', 'serie_b_ita', 'bundesliga2', 'ligue2', 'psl_africa_sul', 'a_league'].includes(newUserLeague)
      ? 5_500_000
      : newUserLeague === 'liga_fpd'
      ? 1_800_000
      : 10_000_000;
  userClub.transferBudget += tierBonus;
  userClub.balance += tierBonus;
  if (state.finances && state.finances.length > 0) {
    const last = state.finances[state.finances.length - 1];
    last.prizeMoney = (last.prizeMoney || 0) + tierBonus;
    last.income += tierBonus;
  }

  const summaryMessage = `Temporada ${newYear} iniciada! ${userMoveNote}`;
  logTimelineEvent(
    state,
    'diretoria',
    `Temporada ${newYear} iniciada`,
    `${userMoveNote} Aporte da diretoria: ${formatMoney(tierBonus)}.`
  );

  state.inbox.unshift({
    id: `msg_new_season_${newYear}`,
    date: state.currentDate,
    from: 'CBF — Boletim Oficial',
    role: 'Virada de Temporada',
    subject: `Temporada ${newYear}: Promoções e Rebaixamentos definidos`,
    body: `${userMoveNote}\n\n• Subiram para a Série A: ${promotedFromB.map((id) => state.clubs[id]?.shortName).join(', ') || '—'}\n• Caíram para a Série B: ${relegatedFromA.map((id) => state.clubs[id]?.shortName).join(', ') || '—'}\n• Subiram para a Série B: ${promotedFromC.map((id) => state.clubs[id]?.shortName).join(', ') || '—'}\n• Caíram para a Série C: ${relegatedFromB.map((id) => state.clubs[id]?.shortName).join(', ') || '—'}\n• Subiram para a Série C: ${promotedFromD.map((id) => state.clubs[id]?.shortName).join(', ') || '—'}\n• Caíram para a Série D: ${relegatedFromC.map((id) => state.clubs[id]?.shortName).join(', ') || '—'}\n\nOrçamento adicional liberado pela diretoria: ${formatMoney(tierBonus)}.`,
    category: 'diretoria',
    read: false,
    important: true,
  });

  return { newYear, summaryMessage };
}

export function getNextUserFixture(state: SaveState): Fixture | null {
  if (state.jobMarket?.isUnemployed) return null;
  const clubId = state.manager.clubId;
  return (
    state.fixtures
      .filter((f) => !f.played && (f.homeClubId === clubId || f.awayClubId === clubId))
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null
  );
}

/**
 * Advances the simulation by 1 day:
 * - Recovers player condition & heals injuries
 * - Applies training progress every week
 * - Simulates AI vs AI fixtures scheduled for today
 * - Generates organic transfer bids, scouting discoveries & news
 * - Returns matchToday if user has a match TODAY
 */
export function advanceOneDay(state: SaveState): { matchToday: Fixture | null; messagesAdded: number } {
  const nextDate = addDays(state.currentDate, 1);
  state.currentDate = nextDate;
  const userClubId = state.manager.clubId;
  const userClub = state.clubs[userClubId];
  let messagesAdded = 0;

  const userClubPlayedYesterday = state.fixtures.some(
    (f) =>
      f.played &&
      f.date === addDays(nextDate, -1) &&
      (f.homeClubId === userClubId || f.awayClubId === userClubId)
  );

  const staffBonus = getStaffBonuses(state);

  // Player daily recovery & injury healing
  Object.values(state.players).forEach((p) => {
    if (p.injuryDays > 0) {
      let healStep = 1;
      if (p.clubId === userClubId && staffBonus.extraHealChance > 0 && Math.random() < staffBonus.extraHealChance) {
        healStep = 2;
      }
      p.injuryDays = Math.max(0, p.injuryDays - healStep);
      if (p.injuryDays === 0 && p.clubId === userClubId) {
        p.injuryName = undefined;
        if (state.medicalTreatedIds) {
          state.medicalTreatedIds = state.medicalTreatedIds.filter((id) => id !== p.id);
        }
        state.inbox.unshift({
          id: `msg_heal_${p.id}_${nextDate}`,
          date: nextDate,
          from: 'Departamento Médico',
          role: 'Fisioterapia',
          subject: `${p.name} liberado para jogos`,
          body: `${p.name} concluiu a recuperação no departamento médico e está novamente à disposição para os treinamentos e partidas oficiais.`,
          category: 'lesao',
          read: false,
        });
        messagesAdded++;
      }
    }
    let recoveryRate =
      p.clubId === userClubId
        ? state.training.intensity === 'leve'
          ? 6
          : state.training.intensity === 'pesada'
          ? 2.5
          : 4
        : 4;
    if (p.clubId === userClubId) {
      if (state.training.focus === 'recuperacao') recoveryRate += 3;
      else if (state.training.focus === 'fisico') recoveryRate += 1;
      if (state.training.restAfterMatch && userClubPlayedYesterday) recoveryRate += 4;
      recoveryRate += staffBonus.recoveryBonus;
    }
    if (p.condition < 100) p.condition = Math.min(100, Math.round(p.condition + recoveryRate));
    if (p.clubId === userClubId && p.sharpness < 100 && p.injuryDays === 0) {
      const sharpGain = state.training.focus === 'fisico' ? 2 : state.training.focus === 'recuperacao' ? 0 : 1;
      p.sharpness = Math.min(100, p.sharpness + sharpGain);
    }
  });

  // Update weekly progress bar (Mon=1 .. Sun=0 -> 14%..100%)
  const dayOfWeek = new Date(nextDate + 'T12:00:00').getDay();
  state.training.weeklyProgress = dayOfWeek === 0 ? 100 : Math.round((dayOfWeek / 7) * 100);

  const isUnemployed = Boolean(state.jobMarket?.isUnemployed);

  // Weekly training & tactical familiarity tick (Sundays)
  if (!isUnemployed && dayOfWeek === 0 && userClub) {
    const tac = state.tactics[userClubId];
    if (tac) {
      const famGain =
        state.training.focus === 'tatico'
          ? 5
          : state.training.focus === 'equilibrado'
          ? 3
          : state.training.focus === 'recuperacao'
          ? 1
          : 2;
      tac.familiarity = Math.min(100, tac.familiarity + famGain + staffBonus.famBonus);
    }

    const squad = Object.values(state.players).filter((p) => p.clubId === userClubId);
    const focusBoost = (p: Player) => {
      let b = 0;
      if (state.training.focus === 'ofensivo' && ['MEI', 'PE', 'PD', 'ATA', 'ME', 'MD'].includes(p.position)) b += 0.06;
      if (state.training.focus === 'defensivo' && ['GOL', 'ZAG', 'LE', 'LD', 'VOL'].includes(p.position)) b += 0.06;
      if (state.training.focus === 'fisico') b += 0.05;
      if (state.training.focus === 'equilibrado') b += 0.03;
      if (p.position === 'GOL') b += staffBonus.gkGrowthBonus;
      return b;
    };
    const intensityChance =
      state.training.intensity === 'pesada' ? 0.06 : state.training.intensity === 'normal' ? 0.038 : 0.02;
    const baseInjuryChance =
      state.training.focus === 'recuperacao'
        ? 0.0018
        : state.training.intensity === 'pesada'
        ? 0.016
        : state.training.intensity === 'normal'
        ? 0.0065
        : 0.0022;
    const injuryChance = baseInjuryChance * staffBonus.injuryRiskMult;

    const applyIncrementalGrowth = (pl: Player) => {
      const a = pl.attributes;
      const bump = (key: keyof typeof a) => {
        a[key] = Math.min(20, a[key] + 1);
      };
      // Individual specialization focus
      if (pl.individualFocus === 'finalizacao') { bump('finishing'); bump('composure'); }
      else if (pl.individualFocus === 'passe') { bump('passing'); bump('vision'); }
      else if (pl.individualFocus === 'drible') { bump('dribbling'); bump('firstTouch'); }
      else if (pl.individualFocus === 'marcacao') { bump('tackling'); bump('marking'); }
      else if (pl.individualFocus === 'velocidade') { bump('pace'); bump('acceleration'); }
      else if (pl.individualFocus === 'resistencia') { bump('stamina'); bump('strength'); }
      else if (pl.individualFocus === 'goleiro') { bump('reflexes'); bump('handling'); }
      else if (pl.position === 'GOL') { bump('reflexes'); bump('handling'); bump('positioning'); }
      else if (['ZAG', 'LE', 'LD'].includes(pl.position)) { bump('tackling'); bump('marking'); bump('positioning'); }
      else if (['VOL', 'MC', 'MEI', 'ME', 'MD'].includes(pl.position)) { bump('passing'); bump('vision'); bump('firstTouch'); }
      else { bump('finishing'); bump('dribbling'); bump('pace'); }

      // Collective weekly training focus reinforcement
      if (state.training.focus === 'fisico') bump('stamina');
      else if (state.training.focus === 'tatico') bump('decisions');
      else if (state.training.focus === 'ofensivo') bump('composure');
      else if (state.training.focus === 'defensivo') bump('positioning');
    };

    const facilityMult = 0.8 + (userClub.reputation / 100) * 0.4;

    squad.forEach((p) => {
      const pers = getPlayerPersonality(p);
      if (p.age <= 25 && p.overall < p.potential && p.injuryDays === 0) {
        const ageMult = p.age <= 19 ? 1.25 : p.age <= 21 ? 1.1 : p.age <= 23 ? 0.9 : 0.6;
        const profMult = 0.72 + (pers.professionalism - 4) * 0.036;
        const moraleMult = 0.72 + (p.morale / 100) * 0.48;
        const condMult = p.condition < 65 ? 0.55 : p.condition < 78 ? 0.85 : 1.0;
        const indivBoost = p.individualFocus && p.individualFocus !== 'nenhum' ? 0.015 : 0;
        const rawChance = (intensityChance + focusBoost(p) * 0.35 + indivBoost) * ageMult * profMult * moraleMult * condMult * facilityMult;
        const chance = clamp(rawChance, 0.01, 0.11);
        if (Math.random() < chance) {
          p.overall = Math.min(p.potential, p.overall + 1);
          p.marketValue = estimateMarketValue(p.overall, p.age, p.position);
          applyIncrementalGrowth(p);
        }
      }
      const fatigueInjMult = p.condition < 60 ? 2.6 : p.condition < 72 ? 1.75 : 1.0;
      const profInjMult = pers.professionalism >= 15 ? 0.82 : pers.professionalism <= 8 ? 1.22 : 1.0;
      if (p.injuryDays === 0 && Math.random() < injuryChance * fatigueInjMult * profInjMult) {
        const isModerateTear = Math.random() < 0.12;
        const days = isModerateTear ? 20 + Math.floor(Math.random() * 19) : 3 + Math.floor(Math.random() * 16);
        const injNames = isModerateTear
          ? ['Estiramento muscular moderado', 'Lesão na coxa posterior', 'Entorse moderada no tornozelo']
          : ['Estiramento muscular leve', 'Contratura na panturrilha', 'Entorse leve no tornozelo', 'Desgaste muscular'];
        p.injuryDays = days;
        p.injuryName = injNames[Math.floor(Math.random() * injNames.length)];
        state.inbox.unshift({
          id: `msg_inj_${p.id}_${nextDate}`,
          date: nextDate,
          from: 'Departamento Médico',
          role: 'Médico do Clube',
          subject: `Lesão no treino: ${p.name}`,
          body: `Durante a sessão de treinamento (${state.training.intensity}), ${p.name} sofreu ${p.injuryName.toLowerCase()} e deve ficar fora por aproximadamente ${days} dias.${p.condition < 72 ? '\n\nObservação médica: a baixa condição física aumentou o risco muscular.' : ''}`,
          category: 'lesao',
          read: false,
          important: true,
        });
        if (days >= 12) {
          logTimelineEvent(
            state,
            'carreira',
            `Lesão no treino: ${p.name}`,
            `${p.injuryName} — previsão de ${days} dias fora.`
          );
        }
        messagesAdded++;
      }
    });

    // Weekly youth academy progression (gradual FM growth preserving prior attribute boosts)
    Object.values(state.youthPlayers).forEach((yp) => {
      if (yp.clubId && yp.clubId !== userClubId) return;
      const yPers = getPlayerPersonality(yp);
      const yProfMult = 0.78 + (yPers.professionalism - 4) * 0.032;
      const indivBoost = yp.individualFocus && yp.individualFocus !== 'nenhum' ? 0.02 : 0;
      const youthChance = clamp((0.045 + indivBoost + staffBonus.youthGrowthBonus * 0.25) * yProfMult * facilityMult, 0.015, 0.14);
      if (yp.overall < yp.potential && Math.random() < youthChance) {
        yp.overall = Math.min(yp.potential, yp.overall + 1);
        yp.marketValue = estimateMarketValue(yp.overall, yp.age, yp.position);
        applyIncrementalGrowth(yp);
      }
      if (yp.condition < 100) yp.condition = Math.min(100, yp.condition + 8);
    });

    const weeklyWages = squad.reduce((s, p) => s + p.salary, 0);
    userClub.balance -= weeklyWages;

    // Scout progress with genuine regional pools & shuffled sampling across all 6 continents
    const southAmericaNats = ['Brasil', 'Argentina', 'Uruguai', 'Colômbia', 'Equador', 'Paraguai', 'Chile', 'Peru', 'Bolívia', 'Venezuela'];
    const europeNats = ['Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França', 'Portugal', 'Holanda', 'Bélgica', 'Croácia', 'Sérvia', 'Suíça', 'Dinamarca', 'Noruega', 'Suécia', 'Polônia', 'Áustria', 'Escócia', 'País de Gales', 'Irlanda', 'Ucrânia', 'Turquia', 'Grécia'];
    const northAmericaNats = ['Estados Unidos', 'EUA', 'Canadá', 'México', 'Costa Rica', 'Jamaica', 'Panamá', 'Honduras'];
    const asiaNats = ['Arábia Saudita', 'Japão', 'China', 'Coreia do Sul', 'Irã', 'Uzbequistão', 'Catar', 'Emirados Árabes'];
    const africaNats = ['África do Sul', 'Egito', 'Marrocos', 'Tunísia', 'Argélia', 'RD Congo', 'Tanzânia', 'Angola', 'Costa do Marfim', 'Nigéria', 'Senegal', 'Camarões', 'Gana', 'Mali'];
    const oceaniaNats = ['Austrália', 'Nova Zelândia'];
    const clubRep = userClub?.reputation ?? 70;
    const saMinOvr = Math.min(68, Math.max(54, clubRep - 6));
    const euMinOvr = Math.min(72, Math.max(58, clubRep - 4));
    const otherMinOvr = Math.min(62, Math.max(52, clubRep - 8));
    const u21MinPot = Math.min(80, Math.max(68, clubRep + 6));
    state.scouts.forEach((sc) => {
      if (!sc.active) return;
      sc.progress = Math.min(100, sc.progress + 20 + staffBonus.scoutSpeedBonus);
      if (sc.progress >= 100) {
        sc.progress = 0;
        const candidates = Object.values(state.players).filter((p) => {
          if (p.clubId === userClubId || p.clubId === 'free_agent' || p.loan || state.scoutedIds.includes(p.id)) return false;
          if (p.overall > clubRep + 12 && !p.transferListed) return false;
          if (sc.region === 'sub21_global') return p.age <= 21 && p.potential >= u21MinPot;
          if (sc.region === 'america_sul') return southAmericaNats.includes(p.nationality) && p.overall >= saMinOvr;
          if (sc.region === 'america_norte') return northAmericaNats.includes(p.nationality) && p.overall >= otherMinOvr;
          if (sc.region === 'asia') return asiaNats.includes(p.nationality) && p.overall >= otherMinOvr - 2;
          if (sc.region === 'africa') return africaNats.includes(p.nationality) && p.overall >= otherMinOvr - 2;
          if (sc.region === 'oceania') return oceaniaNats.includes(p.nationality) && p.overall >= Math.max(50, otherMinOvr - 6);
          return europeNats.includes(p.nationality) && p.overall >= euMinOvr;
        });
        // Pick top + varied candidates instead of always insertion order
        const pool = candidates.sort((a, b) => b.potential - a.potential || b.overall - a.overall).slice(0, 30);
        const found: Player[] = [];
        while (found.length < 3 && pool.length > 0) {
          const idx = Math.floor(Math.random() * pool.length);
          found.push(pool.splice(idx, 1)[0]);
        }
        found.forEach((fp) => {
          state.scoutedIds.push(fp.id);
          sc.discoveredPlayerIds.unshift(fp.id);
        });
        if (found.length > 0) {
          const chiefScoutRating = state.staff?.members?.chefe_olheiros?.rating ?? 11;
          state.inbox.unshift({
            id: `msg_scout_rep_${sc.id}_${nextDate}`,
            date: nextDate,
            from: sc.scoutName,
            role: 'Olheiro Sênior',
            subject: `Novo relatório: ${sc.label}`,
            body: `Concluímos nossa missão em ${sc.label} (confiança da avaliação: ${getScoutEstimate(found[0], true, chiefScoutRating).confidence}%) e mapeamos ${found.length} jogadores recomendados:\n\n${found
              .map((p) => {
                const est = getScoutEstimate(p, true, chiefScoutRating);
                return `• ${p.name} (${p.position}, ${p.age} anos, OVR ${est.ovrLabel} / POT ${est.potLabel}) — Valor est. ${formatMoney(p.marketValue)}`;
              })
              .join('\n')}\n\nConfira a aba Olheiros ou Transferências para abrir negociação.`,
            category: 'olheiro',
            read: false,
          });
          messagesAdded++;
        }
      }
    });

    // Weekly personality-driven squad morale & playing-time reaction
    {
      const myTac = state.tactics[userClubId];
      const hasUserPlayed = state.fixtures.some(
        (f) => f.played && (f.homeClubId === userClubId || f.awayClubId === userClubId)
      );
      squad.forEach((p) => {
        if (p.injuryDays > 0 || p.suspendedMatches > 0 || p.pendingRegistration) return;
        const isRegular = myTac?.startingXI.includes(p.id) || false;
        const pers = getPlayerPersonality(p);
        if (!isRegular && hasUserPlayed) {
          if (p.playingTimePromise === 'titular' && pers.ambition >= 12) {
            p.morale = clamp(p.morale - 2, 20, 100);
          } else if (pers.ambition >= 16 && pers.loyalty <= 10 && p.overall >= 70 && Math.random() < 0.15) {
            p.morale = clamp(p.morale - 1, 25, 100);
          }
        } else if (isRegular && pers.professionalism >= 14 && p.morale < 85 && Math.random() < 0.2) {
          p.morale = clamp(p.morale + 1, 20, 100);
        }
      });
    }

    // Automated staff delegations (when enabled by user in StaffView)
    const del = state.delegations;
    if (del && userClub) {
      if (del.autoKeepScoutsActive) {
        state.scouts.forEach((sc) => {
          if (!sc.active) sc.active = true;
        });
      }
      if (del.autoTrainingRecovery) {
        const myTac = state.tactics[userClubId];
        const tiredStarters = (myTac?.startingXI || []).filter((id) => {
          const pl = state.players[id];
          return pl && pl.injuryDays <= 0 && pl.condition < 74;
        }).length;
        if (tiredStarters >= 3 && state.training.focus !== 'recuperacao') {
          state.training.focus = 'recuperacao';
          state.inbox.unshift({
            id: `msg_del_phys_${nextDate}`,
            date: nextDate,
            from: state.staff?.members?.preparador_fisico?.name || 'Preparação Física',
            role: 'Tarefa Delegada',
            subject: 'Foco de treino ajustado para Recuperação',
            body: `Identificamos ${tiredStarters} titulares com condição abaixo de 74%. Conforme sua delegação, ajustamos o treino semanal para Recuperação.`,
            category: 'diretoria',
            read: false,
          });
          messagesAdded++;
        }
      }
      if (del.autoRenewYouth) {
        const currentWages = squad.reduce((s, p) => s + p.salary, 0);
        let headroom = userClub.wageBudget - currentWages;
        const expiringYouth = squad.filter(
          (p) => p.age <= 21 && !p.loan && p.contractUntil <= state.seasonYear
        );
        expiringYouth.forEach((yp) => {
          const newSal = Math.round((yp.salary * 1.1) / 500) * 500;
          const delta = newSal - yp.salary;
          if (headroom >= delta) {
            yp.salary = newSal;
            yp.contractUntil = state.seasonYear + 3;
            headroom -= delta;
            logTimelineEvent(
              state,
              'base',
              `Renovação delegada: ${yp.name}`,
              `Diretor da Base renovou vínculo até ${yp.contractUntil} (${formatMoney(newSal)}/sem).`
            );
          }
        });
      }
    }

    // Personality-driven player requests (transfer request or contract renewal demand)
    {
      const unhappy = squad.filter((p) => {
        if (p.injuryDays > 0 || p.pendingRegistration || p.loan) return false;
        const pers = getPlayerPersonality(p);
        const alreadyAsked = state.inbox.some((m) => m.id.startsWith(`msg_req_${p.id}_`));
        if (alreadyAsked) return false;
        return (p.morale <= 42 && pers.ambition >= 13) || (p.morale <= 35 && pers.loyalty <= 10);
      });
      if (unhappy.length > 0 && Math.random() < 0.35) {
        const p = unhappy[0];
        p.transferListed = true;
        state.inbox.unshift({
          id: `msg_req_${p.id}_${nextDate}`,
          date: nextDate,
          from: p.name,
          role: 'Pedido do Atleta',
          subject: `${p.name} pediu para ser negociado`,
          body: `${p.name} (${p.position}, moral ${p.morale}%) manifestou insatisfação com o momento no clube e solicitou colocação na lista de transferências. Converse com o atleta, prometa minutos ou ouça propostas no mercado.`,
          category: 'contrato',
          read: false,
        });
        logTimelineEvent(
          state,
          'mercado',
          `Pedido de saída: ${p.name}`,
          `Atleta solicitou transferência (moral: ${p.morale}%).`
        );
        messagesAdded++;
      }

      // Player-initiated contract renewal demand for expiring regulars / top performers
      const myTacRenew = state.tactics[userClubId];
      const renewDemands = squad.filter((p) => {
        if (p.injuryDays > 0 || p.pendingRegistration || p.loan || p.transferListed) return false;
        if (p.contractUntil > state.seasonYear || p.morale < 52) return false;
        const alreadyAsked = state.inbox.some(
          (m) => m.id.startsWith(`msg_renew_req_${p.id}_`) || (m.action?.type === 'contract_alert' && m.action.playerId === p.id)
        );
        if (alreadyAsked) return false;
        const isStarter = myTacRenew?.startingXI.includes(p.id) || false;
        const avgR = p.stats.ratingCount > 0 ? p.stats.ratingSum / p.stats.ratingCount : 0;
        return isStarter || (p.stats.apps >= 5 && avgR >= 6.8) || p.overall >= 72;
      });
      if (renewDemands.length > 0 && Math.random() < 0.3) {
        const p = renewDemands.sort((a, b) => b.overall - a.overall)[0];
        const pers = getPlayerPersonality(p);
        const expectedSal = Math.round(
          (Math.max(p.salary * 1.15, p.salary + 1000) * (1 + Math.max(0, pers.ambition - 12) * 0.03)) / 500
        ) * 500;
        state.inbox.unshift({
          id: `msg_renew_req_${p.id}_${nextDate}`,
          date: nextDate,
          from: p.name,
          role: 'Pedido de Renovação',
          subject: `${p.name} deseja renovar o contrato`,
          body: `O representante de ${p.name} (${p.position}, ${p.age} anos, OVR ${p.overall}) entrou em contato informando que o atleta está feliz no clube, mas gostaria de iniciar conversas para estender o vínculo que vence em Jun/${p.contractUntil}.\n\nExpectativa salarial aproximada: ${formatMoney(expectedSal)}/sem.`,
          category: 'contrato',
          read: false,
          action: {
            type: 'contract_alert',
            playerId: p.id,
            status: 'pending',
          },
        });
        logTimelineEvent(
          state,
          'carreira',
          `Pedido de renovação: ${p.name}`,
          `Atleta solicitou conversa de renovação (contrato até ${p.contractUntil}).`
        );
        messagesAdded++;
      }
    }

    // Realistic AI transfer bid targeting an eligible user player (no duplicates, strict budget & reputation check)
    if (Math.random() < 0.16 && squad.length > 14) {
      const pendingPlayerIds = new Set(
        state.inbox
          .filter((m) => m.action?.type === 'incoming_bid' && m.action.status === 'pending')
          .map((m) => (m.action?.type === 'incoming_bid' ? m.action.playerId : ''))
      );
      const eligible = squad.filter(
        (p) =>
          !pendingPlayerIds.has(p.id) &&
          p.injuryDays === 0 &&
          !p.pendingRegistration &&
          !p.loan &&
          (p.transferListed || p.overall >= 65)
      );
      const listedFirst = eligible.filter((p) => p.transferListed);
      const pool = listedFirst.length > 0 && Math.random() < 0.65 ? listedFirst : eligible;
      const target = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : undefined;
      if (target) {
        const bidAmount =
          Math.round((target.marketValue * (target.transferListed ? 0.92 : 1.08 + Math.random() * 0.15)) / 50_000) * 50_000;
        const aiClubs = Object.values(state.clubs).filter((c) => {
          if (c.id === userClubId) return false;
          if (c.transferBudget < bidAmount || c.balance < bidAmount * 0.6) return false;
          const buyerWages = Object.values(state.players)
            .filter((pl) => pl.clubId === c.id)
            .reduce((s, pl) => s + pl.salary, 0);
          if (buyerWages + target.salary > c.wageBudget * 1.15) return false;
          const repDiff = Math.abs(c.reputation - userClub.reputation);
          if (!target.transferListed && repDiff > 20 && c.reputation < userClub.reputation) return false;
          return target.overall >= c.reputation - 24;
        });
        if (aiClubs.length > 0) {
          const buyer = aiClubs[Math.floor(Math.random() * aiClubs.length)];
          state.inbox.unshift({
            id: `msg_bid_${target.id}_${nextDate}`,
            date: nextDate,
            from: buyer.name,
            role: 'Proposta Oficial',
            subject: `Oferta por ${target.name}: ${formatMoney(bidAmount)}`,
            body: `O ${buyer.name} enviou uma proposta oficial de ${formatMoney(bidAmount)} para contratar ${target.name} (${target.position}, ${target.age} anos).\n\nValor de mercado estimado: ${formatMoney(target.marketValue)}.\nVocê pode aceitar ou recusar a proposta diretamente abaixo.`,
            category: 'transferencia',
            read: false,
            important: true,
            action: {
              type: 'incoming_bid',
              playerId: target.id,
              fromClubId: buyer.id,
              amount: bidAmount,
              status: 'pending',
            },
          });
          messagesAdded++;
        }
      }
    }

    // Living football ecosystem: 1-2 realistic budget-checked AI-vs-AI transfers every Sunday
    const aiClubList = Object.values(state.clubs).filter(
      (c) => c.id !== userClubId && c.transferBudget >= 500_000 && c.balance > 0
    );
    if (aiClubList.length >= 2 && Math.random() < 0.7) {
      const buyer = aiClubList[Math.floor(Math.random() * aiClubList.length)];
      const buyerPlayers = Object.values(state.players).filter((p) => p.clubId === buyer.id);
      if (buyerPlayers.length < 28) {
        const buyerWages = buyerPlayers.reduce((s, p) => s + p.salary, 0);
        const maxBudgetRatio = buyer.leagueId === 'serie_d' ? 0.55 : buyer.leagueId === 'serie_c' ? 0.65 : 0.8;
        const posCounts = new Map<string, number>();
        buyerPlayers.forEach((p) => posCounts.set(p.position, (posCounts.get(p.position) || 0) + 1));
        const weakestPos = (['GOL', 'ZAG', 'LE', 'LD', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'] as PositionCode[])
          .sort((a, b) => (posCounts.get(a) || 0) - (posCounts.get(b) || 0))[0];

        const sellers = Object.values(state.clubs).filter(
          (c) => c.id !== userClubId && c.id !== buyer.id && c.country === buyer.country
        );
        if (sellers.length > 0) {
          const seller = sellers[Math.floor(Math.random() * sellers.length)];
          const sellerSquad = Object.values(state.players).filter((p) => p.clubId === seller.id);
          if (sellerSquad.length >= 18) {
            const targets = sellerSquad.filter(
              (p) =>
                p.injuryDays === 0 &&
                !p.pendingRegistration &&
                !p.loan &&
                p.marketValue > 0 &&
                p.marketValue <= buyer.transferBudget * maxBudgetRatio &&
                buyerWages + p.salary <= buyer.wageBudget * 1.15 &&
                (p.position === weakestPos || p.transferListed) &&
                p.overall >= Math.max(50, buyer.reputation - 18) &&
                p.overall <= buyer.reputation + 8
            );
            if (targets.length > 0) {
              const p = targets[Math.floor(Math.random() * targets.length)];
              const fee = Math.round((p.marketValue * (0.9 + Math.random() * 0.2)) / 25_000) * 25_000;
              if (fee <= buyer.transferBudget && buyer.balance >= fee * 0.6) {
                buyer.transferBudget -= fee;
                buyer.balance -= fee;
                seller.transferBudget += fee;
                seller.balance += fee;
                p.clubId = buyer.id;
                p.transferListed = false;
                p.playingTimePromise = undefined;
                p.contractUntil = state.seasonYear + 2 + (Math.random() < 0.5 ? 1 : 0);
                ensureValidClubLineup(seller.id, state, true);
                ensureValidClubLineup(buyer.id, state, true);
                state.transfers.unshift({
                  id: `tr_ai_${p.id}_${nextDate}`,
                  date: nextDate,
                  playerId: p.id,
                  playerName: p.name,
                  fromClubId: seller.id,
                  toClubId: buyer.id,
                  fee,
                });
                if (fee >= 10_000_000) {
                  logTimelineEvent(
                    state,
                    'mercado',
                    `${p.name} vendido ao ${buyer.shortName}`,
                    `Negociação entre ${seller.shortName} e ${buyer.shortName} concluída por ${formatMoney(fee)}.`
                  );
                }
                const subs = ensureNewsSubscriptions(state);
                if (
                  subs.categories.transferencias &&
                  (subs.clubs.includes(seller.id) || subs.clubs.includes(buyer.id) || subs.players.includes(p.id))
                ) {
                  const writer = pickJournalist('mercado', `sub_tr_${p.id}_${nextDate}`, inferClubRegion(buyer));
                  state.inbox.unshift({
                    id: `msg_sub_tr_${p.id}_${nextDate}`,
                    date: nextDate,
                    from: writer.name,
                    role: writer.role,
                    pressOutlet: writer.outlet,
                    relatedPlayerId: p.id,
                    relatedClubId: buyer.id,
                    subject: `Mercado fechado: ${p.name} troca o ${seller.shortName} pelo ${buyer.shortName}`,
                    body: `Apuração de ${writer.name} (${writer.outlet}): o ${buyer.name} acertou oficialmente a contratação de ${p.name} (${p.position}, ${p.age} anos) junto ao ${seller.name} por ${formatMoney(fee)}.\n\nO negócio movimenta os bastidores da janela e altera diretamente o planejamento esportivo dos dois clubes.\n\nVocê recebeu esta notícia porque segue ${subs.players.includes(p.id) ? p.name : subs.clubs.includes(buyer.id) ? buyer.shortName : seller.shortName}.`,
                    category: 'transferencia',
                    read: false,
                    isSubscription: true,
                  });
                  messagesAdded++;
                }
                if (state.transfers.length > 120) state.transfers = state.transfers.slice(0, 120);
              }
            }
          }
        }
      }
    }

    // Weekly AI free-agent signing to keep unattached market alive & realistic
    const freeAgents = Object.values(state.players).filter((p) => p.clubId === 'free_agent' && p.injuryDays === 0);
    if (freeAgents.length > 0 && Math.random() < 0.45) {
      const fa = freeAgents[Math.floor(Math.random() * freeAgents.length)];
      const suitors = Object.values(state.clubs).filter((c) => {
        if (c.id === userClubId || c.balance <= 0) return false;
        const matchCountry = c.country === fa.nationality || fa.overall >= 72;
        if (!matchCountry) return false;
        if (fa.overall < Math.max(50, c.reputation - 18) || fa.overall > c.reputation + 8) return false;
        return true;
      });
      if (suitors.length > 0) {
        const startIdx = Math.floor(Math.random() * suitors.length);
        for (let attempt = 0; attempt < Math.min(20, suitors.length); attempt++) {
          const club = suitors[(startIdx + attempt) % suitors.length];
          const clubSquad = Object.values(state.players).filter((p) => p.clubId === club.id);
          const curWages = clubSquad.reduce((s, p) => s + p.salary, 0);
          const canAfford =
            curWages + fa.salary <= club.wageBudget * 1.15 ||
            (club.balance >= fa.salary * 104 && curWages <= club.wageBudget * 1.65);
          if (clubSquad.length < 26 && canAfford) {
            fa.clubId = club.id;
            fa.contractUntil = state.seasonYear + 2;
            fa.morale = 74;
            fa.transferListed = false;
            ensureValidClubLineup(club.id, state, true);
            state.transfers.unshift({
              id: `tr_fa_${fa.id}_${nextDate}`,
              date: nextDate,
              playerId: fa.id,
              playerName: fa.name,
              fromClubId: 'free_agent',
              toClubId: club.id,
              fee: 0,
            });
            const subs = ensureNewsSubscriptions(state);
            if (
              subs.categories.transferencias &&
              (subs.clubs.includes(club.id) || subs.players.includes(fa.id))
            ) {
              const writer = pickJournalist('mercado', `sub_fa_${fa.id}_${nextDate}`, inferClubRegion(club));
              state.inbox.unshift({
                id: `msg_sub_fa_${fa.id}_${nextDate}`,
                date: nextDate,
                from: writer.name,
                role: writer.role,
                pressOutlet: writer.outlet,
                relatedPlayerId: fa.id,
                relatedClubId: club.id,
                subject: `Reforço sem custos: ${club.shortName} anuncia ${fa.name}`,
                body: `O ${club.name} confirmou a chegada de ${fa.name} (${fa.position}, ${fa.age} anos), que estava livre no mercado. Segundo ${writer.name} (${writer.outlet}), o atleta já realiza exames médicos e assina até ${fa.contractUntil}.\n\nVocê recebeu esta notícia porque segue ${subs.players.includes(fa.id) ? fa.name : club.shortName}.`,
                category: 'transferencia',
                read: false,
                isSubscription: true,
              });
              messagesAdded++;
            }
            if (state.transfers.length > 120) state.transfers = state.transfers.slice(0, 120);
            break;
          }
        }
      }
    }
  }

  // Monthly financial summary & contract expiration alerts on the 1st of the month
  if (!isUnemployed && nextDate.endsWith('-01') && userClub) {
    const squad = Object.values(state.players).filter((p) => p.clubId === userClubId);
    const monthlyWages = squad.reduce((s, p) => s + p.salary, 0) * 4;
    const overhead = Math.round(monthlyWages * 0.12);
    const tickets = Math.round(userClub.stadiumCapacity * (35 + Math.random() * 14));
    const tv = Math.round(userClub.reputation * 62_000);
    const sponsors = Math.round(userClub.reputation * 50_000);
    const merchandising = Math.round(userClub.reputation * (12_000 + Math.random() * 6_000) * (0.7 + userClub.fanConfidence / 200));
    const prizeMoney = Math.round(state.fixtures.filter((f) => f.played && f.date.startsWith(state.currentDate.slice(0, 7)) && (f.homeClubId === userClubId || f.awayClubId === userClubId)).length * userClub.reputation * 2_200);
    const travel = Math.round(userClub.reputation * 6_500);
    const debtService = userClub.debtBalance && userClub.debtBalance > 0
      ? Math.min(userClub.debtBalance, userClub.monthlyLoanPayment || Math.round(userClub.debtBalance * 0.04))
      : 0;
    if (debtService > 0 && userClub.debtBalance) {
      userClub.debtBalance = Math.max(0, userClub.debtBalance - debtService);
    }
    const income = tickets + tv + sponsors + merchandising + prizeMoney;
    const expenses = monthlyWages + overhead + travel + debtService;
    // Weekly wages are already deducted on Sundays; apply monthly net non-wage items
    userClub.balance += income - overhead - travel - debtService;

    const d = new Date(nextDate + 'T12:00:00');
    const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '');
    state.finances.push({
      label,
      income,
      expenses,
      tickets,
      tv,
      sponsors,
      wages: monthlyWages,
      transfers: 0,
      merchandising,
      prizeMoney,
      travel,
      debtService,
    });
    if (state.finances.length > 10) state.finances.shift();

    // Alert once per expiring player whose contract ends this season
    const expiring = squad.filter((p) => p.contractUntil <= state.seasonYear);
    for (const ep of expiring.slice(0, 3)) {
      const alreadyAlerted = state.inbox.some(
        (m) => m.action?.type === 'contract_alert' && m.action.playerId === ep.id
      );
      if (!alreadyAlerted) {
        state.inbox.unshift({
          id: `msg_contract_${ep.id}_${nextDate}`,
          date: nextDate,
          from: 'Departamento Jurídico',
          role: 'Contratos',
          subject: `Contrato perto do fim: ${ep.name} (Jun/${ep.contractUntil})`,
          body: `O vínculo de ${ep.name} (${ep.position}, ${ep.age} anos, OVR ${ep.overall}) vence no fim da temporada ${ep.contractUntil}. Abra o perfil do atleta para negociar a renovação ou colocá-lo no mercado.`,
          category: 'contrato',
          read: false,
          action: {
            type: 'contract_alert',
            playerId: ep.id,
            status: 'pending',
          },
        });
        messagesAdded++;
      }
    }
  }

  // Monthly automated staff department briefing on the 15th
  if (!isUnemployed && nextDate.endsWith('-15') && userClub) {
    const recs = getStaffRecommendations(state);
    if (recs.length > 0) {
      state.inbox.unshift({
        id: `msg_staff_brief_${nextDate}`,
        date: nextDate,
        from: state.staff?.members?.auxiliar?.name || 'Comissão Técnica',
        role: 'Relatório dos Departamentos',
        subject: `Relatório mensal da comissão — ${nextDate}`,
        body: recs.map((r) => `• ${r.department}: ${r.message}`).join('\n'),
        category: 'diretoria',
        read: false,
      });
      messagesAdded++;
    }
  }

  // Simulate AI vs AI matches scheduled on or before today
  let matchToday: Fixture | null = null;
  const subFixturesToday: Fixture[] = [];
  for (const f of state.fixtures) {
    if (f.played || f.date > nextDate) continue;
    if (!isUnemployed && (f.homeClubId === userClubId || f.awayClubId === userClubId)) {
      if (!matchToday) matchToday = f;
    } else {
      const res = simulateQuickMatch(f, state, false);
      f.played = true;
      f.homeGoals = res.homeGoals;
      f.awayGoals = res.awayGoals;
      f.homeXg = res.homeXg;
      f.awayXg = res.awayXg;
      f.homePossession = res.homePossession;
      f.motmPlayerId = res.motmPlayerId;
      if ((f.stage === 'knockout' || f.competition === 'copa_mundial') && res.homeGoals === res.awayGoals) {
        f.penaltyWinnerId = Math.random() > 0.5 ? f.homeClubId : f.awayClubId;
      }
      subFixturesToday.push(f);
    }
  }

  // Deliver concise FM-style news subscription bulletins (max 2/day to avoid inbox spam)
  if (subFixturesToday.length > 0) {
    const subs = ensureNewsSubscriptions(state);
    if (subs.categories.resultados) {
      let sentToday = 0;
      const followedClubMatches = subFixturesToday.filter(
        (f) => subs.clubs.includes(f.homeClubId) || subs.clubs.includes(f.awayClubId)
      );
      if (followedClubMatches.length > 0 && sentToday < 2) {
        const lines = followedClubMatches.slice(0, 5).map((f) => {
          const h = state.clubs[f.homeClubId]?.shortName || f.homeClubId;
          const a = state.clubs[f.awayClubId]?.shortName || f.awayClubId;
          const pen = f.penaltyWinnerId
            ? ` (pên.: ${state.clubs[f.penaltyWinnerId]?.shortName || f.penaltyWinnerId})`
            : '';
          return `• [${getCompetitionShortName(f.competition)}] ${h} ${f.homeGoals}×${f.awayGoals} ${a}${pen}`;
        });
        const firstFx = followedClubMatches[0];
        const firstClub = state.clubs[firstFx.homeClubId];
        const clubWriter = pickJournalist('jogo', `sub_clubs_${nextDate}`, inferClubRegion(firstClub));
        state.inbox.unshift({
          id: `msg_sub_clubs_${nextDate}`,
          date: nextDate,
          from: clubWriter.name,
          role: clubWriter.role,
          pressOutlet: clubWriter.outlet,
          relatedClubId: firstFx.homeClubId,
          relatedCompetition: firstFx.competition,
          subject:
            followedClubMatches.length === 1
              ? `Placar seguido: ${state.clubs[firstFx.homeClubId]?.shortName} ${firstFx.homeGoals}×${firstFx.awayGoals} ${state.clubs[firstFx.awayClubId]?.shortName}`
              : `Resultados dos clubes que você segue (${followedClubMatches.length})`,
          body: `Confira os placares do dia envolvendo os clubes assinados:\n\n${lines.join('\n')}\n\n— ${clubWriter.name}, ${clubWriter.outlet}`,
          category: 'competicao',
          read: false,
          isSubscription: true,
        });
        messagesAdded++;
        sentToday++;
      }

      if (sentToday < 2) {
        const compCounts = new Map<string, Fixture[]>();
        for (const f of subFixturesToday) {
          if (!subs.competitions.includes(f.competition)) continue;
          const arr = compCounts.get(f.competition) || [];
          arr.push(f);
          compCounts.set(f.competition, arr);
        }
        const topComp = Array.from(compCounts.entries()).sort((a, b) => b[1].length - a[1].length)[0];
        if (topComp && topComp[1].length >= 3) {
          const [compId, matches] = topComp;
          const lines = matches.slice(0, 6).map((f) => {
            const h = state.clubs[f.homeClubId]?.shortName || f.homeClubId;
            const a = state.clubs[f.awayClubId]?.shortName || f.awayClubId;
            return `• ${h} ${f.homeGoals}×${f.awayGoals} ${a}`;
          });
          const compName = getCompetitionName(compId as CompetitionType);
          const compWriter = pickJournalist('jogo', `sub_comp_${compId}_${nextDate}`, inferClubRegion(state.clubs[matches[0].homeClubId]));
          state.inbox.unshift({
            id: `msg_sub_comp_${compId}_${nextDate}`,
            date: nextDate,
            from: compWriter.name,
            role: `${compWriter.outlet} · ${compName}`,
            pressOutlet: compWriter.outlet,
            relatedCompetition: compId as CompetitionType,
            subject: `Resumo da rodada: ${compName} (${matches.length} jogos)`,
            body: `Principais resultados do dia na competição que você segue:\n\n${lines.join('\n')}${matches.length > 6 ? `\n\n...e mais ${matches.length - 6} partida(s).` : ''}\n\nCobertura: ${compWriter.name} (${compWriter.outlet}).`,
            category: 'competicao',
            read: false,
            isSubscription: true,
          });
          messagesAdded++;
        }
      }
    }
  }

  checkAndAdvanceCupRounds(state);
  const intlMsgs = advanceInternationalDay(state);
  const jmMsgs = advanceJobMarketDay(state);
  // Tag newly arrived international/job-market bulletins matching user subscriptions
  if (intlMsgs > 0 || jmMsgs > 0) {
    const subs = ensureNewsSubscriptions(state);
    for (let i = 0; i < Math.min(state.inbox.length, intlMsgs + jmMsgs); i++) {
      const m = state.inbox[i];
      if (m.isSubscription) continue;
      if (subs.categories.selecoes && /seleç|convocaç|data fifa|copa do mundo|copa américa|eurocopa/i.test(`${m.from} ${m.subject}`)) {
        m.isSubscription = true;
      }
      if (subs.categories.demissoes && m.category === 'diretoria' && /demitid|demiss|vaga|técnico/i.test(m.subject)) {
        m.isSubscription = true;
      }
    }
  }
  messagesAdded += intlMsgs + jmMsgs;

  // Daily realistic press dispatch (rumors, derby previews, columns, wonderkids, round reviews)
  const pressMsg = generateDailyJournalistNews(state, nextDate, getCompetitionShortName);
  if (pressMsg) {
    state.inbox.unshift(pressMsg);
    messagesAdded++;
  }

  return { matchToday, messagesAdded };
}

export function ensureNewsSubscriptions(state: SaveState): NewsSubscriptionsState {
  if (!state.newsSubscriptions) {
    const club = state.clubs[state.manager.clubId];
    const defaultClubs: string[] = [];
    if (club?.rivalId && state.clubs[club.rivalId]) defaultClubs.push(club.rivalId);
    const defaultComps: string[] = [];
    if (club?.leagueId) defaultComps.push(club.leagueId);
    if (club?.country === 'Brasil' && !defaultComps.includes('copa_brasil')) {
      defaultComps.push('copa_brasil');
    }
    state.newsSubscriptions = {
      clubs: defaultClubs,
      players: [],
      competitions: defaultComps,
      categories: {
        transferencias: true,
        resultados: true,
        lesoes: true,
        demissoes: true,
        selecoes: true,
      },
    };
  }
  return state.newsSubscriptions;
}

export function getCompetitionName(comp: CompetitionType): string {
  if (comp === 'amistoso') return 'Amistoso';
  if (comp in CUP_META) return CUP_META[comp as keyof typeof CUP_META].name;
  if (comp in LEAGUES) return LEAGUES[comp as LeagueId].name;
  if (comp in STATE_COMPETITIONS) return STATE_COMPETITIONS[comp as StateCompId].name;
  return String(comp);
}

export function getCompetitionShortName(comp: CompetitionType): string {
  if (comp === 'amistoso') return 'Amist.';
  if (comp in CUP_META) return CUP_META[comp as keyof typeof CUP_META].shortName;
  if (comp in LEAGUES) return LEAGUES[comp as LeagueId].shortName;
  if (comp in STATE_COMPETITIONS) return STATE_COMPETITIONS[comp as StateCompId].shortName;
  return String(comp);
}

export function getTopScorers(competition: CompetitionType, state: SaveState, limit = 10): Player[] {
  let clubIds: Set<string>;
  if (competition in LEAGUES) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.leagueId === competition).map((c) => c.id));
  } else if (competition in STATE_COMPETITIONS) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.stateCompId === competition).map((c) => c.id));
  } else {
    clubIds = new Set(Object.keys(state.clubs));
  }
  return Object.values(state.players)
    .filter((p) => clubIds.has(p.clubId) && p.stats.goals > 0)
    .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)
    .slice(0, limit);
}

export function getTopAssists(competition: CompetitionType, state: SaveState, limit = 10): Player[] {
  let clubIds: Set<string>;
  if (competition in LEAGUES) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.leagueId === competition).map((c) => c.id));
  } else if (competition in STATE_COMPETITIONS) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.stateCompId === competition).map((c) => c.id));
  } else {
    clubIds = new Set(Object.keys(state.clubs));
  }
  return Object.values(state.players)
    .filter((p) => clubIds.has(p.clubId) && p.stats.assists > 0)
    .sort((a, b) => b.stats.assists - a.stats.assists || b.stats.goals - a.stats.goals)
    .slice(0, limit);
}

export function getTopCleanSheets(competition: CompetitionType, state: SaveState, limit = 8): Player[] {
  let clubIds: Set<string>;
  if (competition in LEAGUES) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.leagueId === competition).map((c) => c.id));
  } else if (competition in STATE_COMPETITIONS) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.stateCompId === competition).map((c) => c.id));
  } else {
    clubIds = new Set(Object.keys(state.clubs));
  }
  return Object.values(state.players)
    .filter((p) => clubIds.has(p.clubId) && p.position === 'GOL')
    .sort((a, b) => b.stats.cleanSheets - a.stats.cleanSheets || b.overall - a.overall)
    .slice(0, limit);
}

export function getTopDiscipline(competition: CompetitionType, state: SaveState, limit = 12): Player[] {
  let clubIds: Set<string>;
  if (competition in LEAGUES) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.leagueId === competition).map((c) => c.id));
  } else if (competition in STATE_COMPETITIONS) {
    clubIds = new Set(Object.values(state.clubs).filter((c) => c.stateCompId === competition).map((c) => c.id));
  } else {
    clubIds = new Set(Object.keys(state.clubs));
  }
  return Object.values(state.players)
    .filter((p) => clubIds.has(p.clubId) && (p.stats.yellowCards > 0 || p.stats.redCards > 0))
    .sort(
      (a, b) =>
        b.stats.redCards * 3 + b.stats.yellowCards - (a.stats.redCards * 3 + a.stats.yellowCards) ||
        b.stats.redCards - a.stats.redCards
    )
    .slice(0, limit);
}

export function getPlayerReleaseClause(player: Player): number {
  if (player.releaseClause && player.releaseClause > 0) return player.releaseClause;
  if (player.clubId === 'free_agent') return 0;
  const ageMult = player.age <= 22 ? 2.4 : player.age <= 26 ? 2.0 : player.age <= 29 ? 1.7 : 1.35;
  return Math.max(500_000, Math.round((player.marketValue * ageMult) / 100_000) * 100_000);
}

export interface HeadToHeadSummary {
  played: number;
  aWins: number;
  draws: number;
  bWins: number;
  aGoals: number;
  bGoals: number;
  recent: { date: string; homeClubId: string; awayClubId: string; homeGoals: number; awayGoals: number; competition: CompetitionType }[];
}

export function getHeadToHead(clubAId: string, clubBId: string, state: SaveState): HeadToHeadSummary {
  const matches = state.fixtures
    .filter(
      (f) =>
        f.played &&
        f.homeGoals !== undefined &&
        f.awayGoals !== undefined &&
        ((f.homeClubId === clubAId && f.awayClubId === clubBId) ||
          (f.homeClubId === clubBId && f.awayClubId === clubAId))
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  let aWins = 0;
  let draws = 0;
  let bWins = 0;
  let aGoals = 0;
  let bGoals = 0;
  for (const f of matches) {
    const gA = f.homeClubId === clubAId ? (f.homeGoals ?? 0) : (f.awayGoals ?? 0);
    const gB = f.homeClubId === clubAId ? (f.awayGoals ?? 0) : (f.homeGoals ?? 0);
    aGoals += gA;
    bGoals += gB;
    if (gA > gB) aWins++;
    else if (gA < gB) bWins++;
    else draws++;
  }
  return {
    played: matches.length,
    aWins,
    draws,
    bWins,
    aGoals,
    bGoals,
    recent: matches.slice(0, 4).map((f) => ({
      date: f.date,
      homeClubId: f.homeClubId,
      awayClubId: f.awayClubId,
      homeGoals: f.homeGoals ?? 0,
      awayGoals: f.awayGoals ?? 0,
      competition: f.competition,
    })),
  };
}

