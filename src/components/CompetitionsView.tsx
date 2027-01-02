import React, { useMemo, useState } from 'react';
import { LEAGUES, STATE_COMPETITIONS } from '../data/clubs';
import { CompetitionType, Fixture, LeagueId, Player, SaveState, StandingRow, StateCompId } from '../types/fm';
import {
  calculateStandings,
  CUP_META,
  getTopAssists,
  getTopCleanSheets,
  getTopDiscipline,
  getTopScorers,
  isNationalSeasonFinished,
} from '../engine/season';
import { ClubCrest } from './ClubCrest';
import { formatDatePt } from '../engine/attributes';
import { ArrowRight, Bell, ChevronLeft, ChevronRight, History, Trophy } from 'lucide-react';
import { getCompetitionAllTimeRanking, getCompetitionFullHistory } from '../data/clubHistory';

interface CompetitionsViewProps {
  state: SaveState;
  onStartNextSeason: () => void;
  onOpenClub?: (clubId: string) => void;
  onSelectPlayer?: (player: Player) => void;
  onToggleFollowCompetition?: (compId: CompetitionType) => void;
}

const BRAZIL_LEAGUES: LeagueId[] = ['brasileirao', 'serie_b', 'serie_c', 'serie_d'];
const BRAZIL_CUPS: CompetitionType[] = ['supercopa_brasil', 'copa_brasil'];
const INTL_LEAGUES: LeagueId[] = Object.values(LEAGUES)
  .filter(
    (league) =>
      league.continent !== undefined &&
      ['america_sul', 'europa', 'america_norte', 'asia', 'africa', 'oceania'].includes(league.continent)
  )
  .map((league) => league.id);
const CONTINENTAL_CUPS: CompetitionType[] = [
  'libertadores',
  'sulamericana',
  'champions_league',
  'europa_league',
  'conference_league',
  'uefa_super_cup',
  'concacaf_champions',
  'afc_champions',
  'caf_champions',
  'ofc_champions',
  'copa_mundial',
];
const EURO_DOMESTIC_CUPS: CompetitionType[] = [
  'fa_cup',
  'efl_cup',
  'copa_del_rey',
  'coppa_italia',
  'dfb_pokal',
  'coupe_france',
  'taca_portugal',
];
const INTL_CUPS: CompetitionType[] = [...CONTINENTAL_CUPS, ...EURO_DOMESTIC_CUPS];
const INTL_COMPS: CompetitionType[] = [...INTL_LEAGUES, ...INTL_CUPS];
const STATE_IDS: StateCompId[] = [
  'paulistao',
  'carioca',
  'mineiro',
  'gaucho',
  'paranaense',
  'catarinense',
  'pernambucano',
  'cearense',
  'baiano',
  'goiano',
  'paraense',
  'alagoano',
  'potiguar',
  'paraibano',
  'maranhense',
  'sergipano',
  'amazonense',
  'matogrossense',
  'candango',
  'capixaba',
  'piauiense',
  'sulmatogrossense',
  'acreano',
];

export const CompetitionsView: React.FC<CompetitionsViewProps> = ({
  state,
  onStartNextSeason,
  onOpenClub,
  onSelectPlayer,
  onToggleFollowCompetition,
}) => {
  const userClub = state.clubs[state.manager.clubId];
  const initialCategory =
    userClub.leagueId === 'estadual'
      ? 'estaduais'
      : BRAZIL_LEAGUES.includes(userClub.leagueId)
      ? 'nacionais'
      : 'internacional';
  const initialComp: CompetitionType =
    userClub.leagueId === 'estadual' && userClub.stateCompId
      ? userClub.stateCompId
      : userClub.leagueId;
  const [category, setCategory] = useState<'nacionais' | 'estaduais' | 'internacional'>(initialCategory);
  const [comp, setComp] = useState<CompetitionType>(initialComp);
  const [section, setSection] = useState<'tabela' | 'rodadas' | 'artilharia' | 'assistencias' | 'goleiros' | 'disciplina' | 'campeoes'>('tabela');
  const [serieCPhase, setSerieCPhase] = useState<'fase1' | 'quadrangular' | 'final'>('fase1');
  const [onlyMyClubStats, setOnlyMyClubStats] = useState(false);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);

  const seasonFinished = isNationalSeasonFinished(state);
  const isFollowedComp = Boolean(state.newsSubscriptions?.competitions.includes(comp));

  const handleCategorySwitch = (cat: 'nacionais' | 'estaduais' | 'internacional') => {
    setCategory(cat);
    setSection('tabela');
    if (cat === 'nacionais') {
      setComp(BRAZIL_LEAGUES.includes(userClub.leagueId) ? userClub.leagueId : 'brasileirao');
    } else if (cat === 'estaduais') {
      setComp(userClub.stateCompId && STATE_IDS.includes(userClub.stateCompId) ? userClub.stateCompId : 'paulistao');
    } else {
      setComp(INTL_COMPS.includes(userClub.leagueId) ? userClub.leagueId : 'libertadores');
    }
  };

  const renderClubButton = (
    clubId: string,
    label: string | undefined,
    size = 20,
    textClass = 'text-slate-100 font-medium',
    extra?: React.ReactNode
  ) => {
    const canOpen = Boolean(onOpenClub && state.clubs[clubId]);
    if (!canOpen) {
      return (
        <span className="inline-flex items-center gap-2 min-w-0">
          {renderCrest(clubId, size)}
          <span className={`truncate ${textClass}`}>{label || clubId}</span>
          {extra}
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onOpenClub?.(clubId)}
        title={`Ver informações de ${state.clubs[clubId]?.name || label || clubId}`}
        className="inline-flex items-center gap-2 min-w-0 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500 rounded-sm"
      >
        <span className="shrink-0 transition-transform group-hover:scale-105">
          {renderCrest(clubId, size)}
        </span>
        <span className={`truncate group-hover:text-emerald-300 group-hover:underline underline-offset-2 transition-colors ${textClass}`}>
          {label || clubId}
        </span>
        {extra}
      </button>
    );
  };

  const renderCrest = (clubId: string, size = 20) => {
    const c = state.clubs[clubId];
    return (
      <ClubCrest
        clubId={clubId}
        size={size}
        primaryColor={c?.primaryColor}
        secondaryColor={c?.secondaryColor}
        accentColor={c?.accentColor}
        abbr={c?.abbr}
        pattern={c?.crestPattern}
      />
    );
  };

  const getRowZoneColor = (index: number, total: number, compId: CompetitionType, stage?: string): string => {
    if (compId === 'brasileirao') {
      if (index < 6) return 'text-emerald-400 font-bold';
      if (index < 12) return 'text-sky-400 font-semibold';
      if (index >= total - 4 && total >= 12) return 'text-rose-400 font-semibold';
    } else if (compId === 'serie_b') {
      if (index < 4) return 'text-emerald-400 font-bold';
      if (index >= total - 4 && total >= 12) return 'text-rose-400 font-semibold';
    } else if (compId === 'serie_c') {
      if (stage === 'quadrangular') {
        if (index < 2) return 'text-emerald-400 font-bold';
      } else {
        if (index < 8) return 'text-sky-400 font-semibold';
        const relCount = state.seasonYear === 2027 ? 2 : 4;
        if (index >= total - relCount && total >= 12) return 'text-rose-400 font-semibold';
      }
    } else if (compId === 'serie_d') {
      if (index < 4) return 'text-emerald-400 font-bold';
    } else if (compId === 'libertadores' || compId === 'champions_league' || compId === 'europa_league') {
      if (index < 2) return 'text-emerald-400 font-bold';
    } else if (compId === 'championship' || compId === 'league_one') {
      if (index < 3) return 'text-emerald-400 font-bold';
      if (index >= total - (compId === 'league_one' ? 4 : 3) && total >= 12) return 'text-rose-400 font-semibold';
    } else if (compId === 'league_two') {
      if (index < 4) return 'text-emerald-400 font-bold';
    } else if (compId === 'paulistao') {
      if (index < 8) return 'text-emerald-400 font-bold';
      if (index >= total - 2 && total >= 12) return 'text-rose-400 font-semibold';
    } else if (compId === 'piauiense' || compId === 'sulmatogrossense' || compId === 'acreano') {
      if (index < 2) return 'text-emerald-400 font-bold';
    } else if (compId in STATE_COMPETITIONS) {
      if (index < 4) return 'text-emerald-400 font-bold';
    } else if (index === 0) {
      return 'text-amber-300 font-bold';
    } else if (index < 4) {
      return 'text-emerald-400 font-semibold';
    }
    return 'text-slate-400';
  };

  const renderStandingsTable = (rows: StandingRow[], compId: CompetitionType, title?: string, stage?: string) => (
    <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-x-auto">
      {title && (
        <div className="px-4 py-2.5 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between">
          <h4 className="font-display text-base font-bold text-white">{title}</h4>
          <span className="text-[11px] text-slate-400">{rows.length} clubes</span>
        </div>
      )}
      <table className="w-full text-xs whitespace-nowrap">
        <thead>
          <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]/70">
            <th className="py-2.5 pl-4 text-left font-medium w-9">#</th>
            <th className="py-2.5 px-2 text-left font-medium">Clube</th>
            <th className="py-2.5 px-2 text-right font-medium">PTS</th>
            <th className="py-2.5 px-2 text-right font-medium">J</th>
            <th className="py-2.5 px-2 text-right font-medium">V</th>
            <th className="py-2.5 px-2 text-right font-medium">E</th>
            <th className="py-2.5 px-2 text-right font-medium">D</th>
            <th className="py-2.5 px-2 text-right font-medium">GP</th>
            <th className="py-2.5 px-2 text-right font-medium">GC</th>
            <th className="py-2.5 px-2 text-right font-medium">SG</th>
            {!title && <th className="py-2.5 px-2 text-right font-medium">%</th>}
            {!title && <th className="py-2.5 pr-4 text-right font-medium">Últimos 5</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {rows.map((r, idx) => {
            const c = state.clubs[r.clubId];
            const isMe = r.clubId === userClub.id;
            const zoneCls = getRowZoneColor(idx, rows.length, compId, stage);
            const pct = r.played > 0 ? Math.round((r.points / (r.played * 3)) * 100) : 0;
            return (
              <tr key={r.clubId} className={isMe ? 'bg-emerald-600/15' : 'hover:bg-[#152238]/60'}>
                <td className={`py-2.5 pl-4 font-mono-num ${zoneCls}`}>{idx + 1}</td>
                <td className="py-2.5 px-2">
                  {renderClubButton(
                    r.clubId,
                    title ? c?.shortName : c?.name,
                    20,
                    isMe ? 'font-semibold text-emerald-300' : 'text-slate-100 font-medium',
                    c?.state && !title ? (
                      <span className="text-[10px] text-slate-500 font-mono-num shrink-0">{c.state}</span>
                    ) : undefined
                  )}
                </td>
                <td className="py-2.5 px-2 text-right font-mono-num font-bold text-white">{r.points}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{r.played}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-emerald-400">{r.won}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-amber-300">{r.drawn}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-rose-400">{r.lost}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{r.goalsFor}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{r.goalsAgainst}</td>
                <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                  {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                </td>
                {!title && (
                  <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{pct}%</td>
                )}
                {!title && (
                  <td className="py-2.5 pr-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {r.form.length === 0 ? (
                        <span className="text-slate-500">-</span>
                      ) : (
                        r.form.map((res, i) => (
                          <span
                            key={i}
                            className={`w-4 h-4 rounded-sm font-mono-num text-[10px] font-bold flex items-center justify-center ${
                              res === 'V'
                                ? 'bg-emerald-600/30 text-emerald-300'
                                : res === 'E'
                                ? 'bg-amber-600/30 text-amber-300'
                                : 'bg-rose-600/30 text-rose-300'
                            }`}
                          >
                            {res}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderKnockoutCards = (matches: Fixture[], heading: string) => {
    const grouped = new Map<string, Fixture[]>();
    matches.forEach((m) => {
      const list = grouped.get(m.roundLabel) || [];
      list.push(m);
      grouped.set(m.roundLabel, list);
    });
    const entries = Array.from(grouped.entries());

    return (
      <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4 space-y-4">
        <h4 className="font-display text-lg font-bold text-amber-300 pb-2 border-b border-slate-800">
          {heading}
        </h4>
        {entries.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center">
            O mata-mata será definido automaticamente ao término da fase classificatória.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {entries.map(([label, list]) => (
              <div key={label} className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">{label}</div>
                {list.map((m) => {
                  const h = state.clubs[m.homeClubId];
                  const a = state.clubs[m.awayClubId];
                  const isMine = m.homeClubId === userClub.id || m.awayClubId === userClub.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-md border text-xs space-y-2 ${
                        isMine ? 'bg-emerald-600/12 border-emerald-500/40' : 'bg-[#0b1220] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {renderClubButton(m.homeClubId, h?.shortName, 18, 'text-slate-200')}
                        <span className="font-mono-num font-bold text-white shrink-0">
                          {m.played ? m.homeGoals : '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {renderClubButton(m.awayClubId, a?.shortName, 18, 'text-slate-200')}
                        <span className="font-mono-num font-bold text-white shrink-0">
                          {m.played ? m.awayGoals : '-'}
                        </span>
                      </div>
                      {m.penaltyWinnerId ? (
                        <div className="text-[10px] text-amber-300 pt-1 border-t border-slate-800/70">
                          Pênaltis
                          {m.homePenalties !== undefined && m.awayPenalties !== undefined
                            ? ` (${m.homePenalties}×${m.awayPenalties})`
                            : ''}
                          : {state.clubs[m.penaltyWinnerId]?.shortName} avançou
                        </div>
                      ) : m.wentToExtraTime ? (
                        <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800/70">
                          Decidido na prorrogação
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const isCupMeta = comp in CUP_META;
  const formatSummary =
    comp in LEAGUES
      ? LEAGUES[comp as LeagueId].formatSummary
      : comp in STATE_COMPETITIONS
      ? STATE_COMPETITIONS[comp as StateCompId].formatSummary
      : isCupMeta
      ? CUP_META[comp as keyof typeof CUP_META].formatSummary
      : '';

  const compTitle =
    comp in LEAGUES
      ? LEAGUES[comp as LeagueId].name
      : comp in STATE_COMPETITIONS
      ? STATE_COMPETITIONS[comp as StateCompId].name
      : isCupMeta
      ? CUP_META[comp as keyof typeof CUP_META].name
      : String(comp);

  const isCopa = comp === 'copa_mundial';
  const isPureKnockoutCup =
    comp === 'supercopa_brasil' ||
    comp === 'copa_brasil' ||
    comp === 'sulamericana' ||
    comp === 'conference_league' ||
    comp === 'uefa_super_cup' ||
    comp === 'fa_cup' ||
    comp === 'efl_cup' ||
    comp === 'copa_del_rey' ||
    comp === 'coppa_italia' ||
    comp === 'dfb_pokal' ||
    comp === 'coupe_france' ||
    comp === 'taca_portugal' ||
    comp === 'concacaf_champions' ||
    comp === 'afc_champions' ||
    comp === 'caf_champions' ||
    comp === 'ofc_champions';
  const isGroupCup = comp === 'libertadores' || comp === 'champions_league' || comp === 'europa_league';
  const hideStatTabs = isCopa || isPureKnockoutCup;

  const topScorers = !hideStatTabs ? getTopScorers(comp, state) : [];
  const topAssists = !hideStatTabs ? getTopAssists(comp, state) : [];
  const topGKs = !hideStatTabs ? getTopCleanSheets(comp, state) : [];
  const topDiscipline = !hideStatTabs ? getTopDiscipline(comp, state) : [];
  const compPastWinners = getCompetitionFullHistory(comp, state);
  const compRanking = getCompetitionAllTimeRanking(comp, state);

  const cupMatches = state.fixtures.filter((f) => f.competition === 'copa_mundial');
  const koMatches = state.fixtures.filter((f) => f.competition === comp && f.stage === 'knockout');

  const compFixtures = useMemo(
    () => state.fixtures.filter((f) => f.competition === comp),
    [state.fixtures, comp]
  );
  const availableRounds = useMemo(
    () => Array.from(new Set(compFixtures.map((f) => f.round))).sort((a, b) => a - b),
    [compFixtures]
  );
  const activeRound = useMemo(() => {
    if (selectedRound !== null && availableRounds.includes(selectedRound)) return selectedRound;
    const nextUnplayed = compFixtures.filter((f) => !f.played).sort((a, b) => a.round - b.round)[0];
    return nextUnplayed?.round ?? availableRounds[availableRounds.length - 1] ?? 1;
  }, [selectedRound, availableRounds, compFixtures]);
  const roundMatches = useMemo(
    () => compFixtures.filter((f) => f.round === activeRound).sort((a, b) => a.date.localeCompare(b.date)),
    [compFixtures, activeRound]
  );
  const leagueSummary = useMemo(() => {
    if (!(comp in LEAGUES) || comp === 'serie_c' || comp === 'serie_d') return null;
    const rows = calculateStandings(comp, state);
    if (rows.length === 0) return null;
    const playedFixtures = compFixtures.filter((f) => f.played && f.homeGoals !== undefined && f.awayGoals !== undefined);
    const totalGoals = playedFixtures.reduce((s, f) => s + (f.homeGoals ?? 0) + (f.awayGoals ?? 0), 0);
    const bestAttack = [...rows].sort((a, b) => b.goalsFor - a.goalsFor)[0];
    const bestDefense = [...rows].filter((r) => r.played > 0).sort((a, b) => a.goalsAgainst - b.goalsAgainst)[0] || rows[0];
    return {
      leader: rows[0],
      bestAttack,
      bestDefense,
      playedCount: playedFixtures.length,
      totalCount: compFixtures.length,
      goalsPerMatch: playedFixtures.length > 0 ? (totalGoals / playedFixtures.length).toFixed(2) : '—',
    };
  }, [comp, state, compFixtures]);

  return (
    <div className="space-y-5">
      {/* Season turnover banner when user's national league ends */}
      {seasonFinished && (
        <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xl font-bold text-white">
              Temporada {state.seasonYear} concluída!
            </div>
            <p className="text-xs text-emerald-200/90 mt-0.5">
              Todas as partidas da sua liga nacional terminaram. Avance para {state.seasonYear + 1} para aplicar promoções e rebaixamentos entre as Séries A, B, C e D e iniciar os Estaduais.
            </p>
          </div>
          <button
            onClick={onStartNextSeason}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Iniciar Temporada {state.seasonYear + 1}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary scope switcher + sub-selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0e1625] border border-slate-800 rounded-md">
          {([
            ['nacionais', 'Nacionais (A–D)'],
            ['estaduais', 'Estaduais'],
            ['internacional', 'Internacional'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => handleCategorySwitch(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Sub-competition bar */}
        {category === 'nacionais' && (
          <div className="flex items-center gap-1 p-1 bg-[#0e1625] border border-slate-800 rounded-md overflow-x-auto max-w-full">
            {BRAZIL_LEAGUES.map((lid) => (
              <button
                key={lid}
                onClick={() => {
                  setComp(lid);
                  setSection('tabela');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  comp === lid ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {LEAGUES[lid].shortName}
              </button>
            ))}
            <span className="w-px h-4 bg-slate-800 mx-0.5 shrink-0" />
            {BRAZIL_CUPS.map((cid) => (
              <button
                key={cid}
                onClick={() => {
                  setComp(cid);
                  setSection('tabela');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  comp === cid ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                {CUP_META[cid as keyof typeof CUP_META].shortName}
              </button>
            ))}
          </div>
        )}

        {category === 'estaduais' && (
          <select
            value={comp in STATE_COMPETITIONS ? comp : 'paulistao'}
            onChange={(e) => {
              setComp(e.target.value as StateCompId);
              setSection('tabela');
            }}
            className="px-3.5 py-2 bg-[#0e1625] border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            {STATE_IDS.map((sid) => (
              <option key={sid} value={sid}>
                {STATE_COMPETITIONS[sid].name} ({STATE_COMPETITIONS[sid].uf})
              </option>
            ))}
          </select>
        )}

        {category === 'internacional' && (
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <select
              value={CONTINENTAL_CUPS.includes(comp) || EURO_DOMESTIC_CUPS.includes(comp) ? comp : ''}
              onChange={(e) => {
                if (!e.target.value) return;
                setComp(e.target.value as CompetitionType);
                setSection('tabela');
              }}
              className="px-3 py-2 bg-[#0e1625] border border-amber-500/40 rounded-md text-xs text-amber-200 focus:outline-none focus:border-amber-400 min-w-[210px]"
            >
              <option value="" disabled>
                Copas & Torneios Continentais...
              </option>
              <optgroup label="Copas Continentais">
                {CONTINENTAL_CUPS.map((cid) => (
                  <option key={cid} value={cid}>
                    {CUP_META[cid as keyof typeof CUP_META].name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Copas Nacionais da Europa">
                {EURO_DOMESTIC_CUPS.map((cid) => (
                  <option key={cid} value={cid}>
                    {CUP_META[cid as keyof typeof CUP_META].name}
                  </option>
                ))}
              </optgroup>
            </select>
            <select
              value={INTL_LEAGUES.includes(comp as LeagueId) ? comp : ''}
              onChange={(e) => {
                if (!e.target.value) return;
                setComp(e.target.value as LeagueId);
                setSection('tabela');
              }}
              className="px-3.5 py-2 bg-[#0e1625] border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:border-emerald-500 min-w-[240px]"
            >
              <option value="" disabled>
                Selecionar Liga Estrangeira...
              </option>
              {([
                ['europa', 'Europa (1ª a 4ª Divisão)'],
                ['america_sul', 'América do Sul'],
                ['america_norte', 'América do Norte & Central'],
                ['asia', 'Ásia (AFC)'],
                ['africa', 'África (CAF)'],
                ['oceania', 'Oceania (OFC)'],
              ] as const).map(([cont, label]) => {
                const list = INTL_LEAGUES.filter(
                  (lid) =>
                    LEAGUES[lid].continent === cont &&
                    Object.values(state.clubs).some((c) => c.leagueId === lid)
                );
                if (list.length === 0) return null;
                return (
                  <optgroup key={cont} label={label}>
                    {list.map((lid) => (
                      <option key={lid} value={lid}>
                        {LEAGUES[lid].country} — {LEAGUES[lid].name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {/* Format info bar + view toggle */}
      <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex items-start gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="font-display text-lg font-bold text-white leading-tight">{compTitle}</div>
              {onToggleFollowCompetition && (
                <button
                  type="button"
                  onClick={() => onToggleFollowCompetition(comp)}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                    isFollowedComp
                      ? 'bg-sky-600/20 border-sky-500/50 text-sky-300'
                      : 'bg-[#080d17] border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Bell className="w-3 h-3" />
                  {isFollowedComp ? 'Seguindo' : 'Seguir'}
                </button>
              )}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">{formatSummary}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#080d17] border border-slate-800 rounded-md">
          {(hideStatTabs
            ? ([
                ['tabela', 'Mata-Mata'],
                ['rodadas', 'Jogos'],
                ['campeoes', 'Últimos Campeões'],
              ] as const)
            : ([
                ['tabela', 'Tabela'],
                ['rodadas', 'Rodadas'],
                ['artilharia', 'Artilharia'],
                ['assistencias', 'Assistências'],
                ['goleiros', 'Sem Sofrer Gol'],
                ['disciplina', 'Disciplina'],
                ['campeoes', 'Últimos Campeões'],
              ] as const)
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                section === id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      {section === 'campeoes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-amber-300">
                <History className="w-4 h-4" />
                Últimos Campeões — {compTitle}
              </div>
              <span className="text-[11px] text-slate-400">
                {compPastWinners.length} {compPastWinners.length === 1 ? 'temporada' : 'temporadas'}
              </span>
            </div>
            {compPastWinners.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Ainda não há histórico registrado para esta competição. Os próximos campeões da sua carreira aparecerão aqui automaticamente.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]/70">
                      <th className="py-2.5 pl-4 text-left font-medium w-24">Temporada</th>
                      <th className="py-2.5 px-2 text-left font-medium">Campeão</th>
                      <th className="py-2.5 pr-4 text-left font-medium">Vice-Campeão</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {compPastWinners.map((entry, idx) => {
                      const isCareer = entry.source === 'carreira';
                      const isUserChamp = entry.championId === userClub.id;
                      return (
                        <tr
                          key={`${entry.year}-${idx}`}
                          className={
                            isUserChamp
                              ? 'bg-emerald-600/15'
                              : isCareer
                              ? 'bg-amber-500/5 hover:bg-[#152238]/60'
                              : 'hover:bg-[#152238]/60'
                          }
                        >
                          <td className="py-2.5 pl-4 font-mono-num text-slate-300 whitespace-nowrap">
                            {entry.year}
                            {isCareer && (
                              <span className="ml-1.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-400">
                                Carreira
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2">
                            {entry.championId && state.clubs[entry.championId] ? (
                              renderClubButton(
                                entry.championId,
                                entry.championName,
                                18,
                                `font-semibold ${isUserChamp ? 'text-emerald-300' : 'text-amber-300'}`
                              )
                            ) : (
                              <div className="flex items-center gap-2 min-w-0">
                                <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span className={`font-semibold truncate ${isUserChamp ? 'text-emerald-300' : 'text-amber-300'}`}>
                                  {entry.championName}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-4">
                            {entry.runnerUpId && state.clubs[entry.runnerUpId] ? (
                              renderClubButton(entry.runnerUpId, entry.runnerUpName || '—', 16, 'text-slate-400')
                            ) : (
                              <span className="text-slate-400 truncate">{entry.runnerUpName || '—'}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] flex items-center gap-2 text-sm font-display font-bold text-white">
              <Trophy className="w-4 h-4 text-amber-400" />
              Maiores Vencedores
            </div>
            {compRanking.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Ranking indisponível para esta competição.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {compRanking.slice(0, 12).map((row, idx) => {
                  const isMe = row.clubId === userClub.id;
                  return (
                    <div
                      key={`${row.clubId || row.name}-${idx}`}
                      className={`px-4 py-2.5 flex items-center justify-between gap-2 text-xs ${
                        isMe ? 'bg-emerald-600/15' : 'hover:bg-[#152238]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num text-[11px] text-slate-500 w-5 shrink-0">
                          {idx + 1}º
                        </span>
                        {row.clubId && state.clubs[row.clubId] ? (
                          renderClubButton(
                            row.clubId,
                            row.name,
                            18,
                            isMe ? 'text-emerald-300 font-semibold' : 'text-slate-200'
                          )
                        ) : (
                          <span className={`truncate ${isMe ? 'text-emerald-300 font-semibold' : 'text-slate-200'}`}>
                            {row.name}
                          </span>
                        )}
                      </div>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono-num font-bold text-amber-300">
                          {row.count}
                        </span>
                        {row.careerAdded > 0 && (
                          <span className="font-mono-num text-[10px] font-semibold text-emerald-400">
                            +{row.careerAdded}
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : isCopa ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((r) => {
            const labels: Record<number, string> = {
              1: 'Oitavas de Final',
              2: 'Quartas de Final',
              3: 'Semifinais',
              4: 'Grande Final',
            };
            const matches = cupMatches.filter((m) => m.round === r);
            return (
              <div key={r} className="bg-[#0e1625] border border-slate-800 rounded-lg p-4 space-y-3">
                <h3 className="font-display text-lg font-bold text-amber-300 pb-2 border-b border-slate-800">
                  {labels[r]}
                </h3>
                {matches.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">
                    Aguardando definição da fase anterior.
                  </div>
                ) : (
                  matches.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-md border text-xs space-y-2 ${
                        m.homeClubId === userClub.id || m.awayClubId === userClub.id
                          ? 'bg-emerald-600/12 border-emerald-500/40'
                          : 'bg-[#0b1220] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {renderClubButton(m.homeClubId, state.clubs[m.homeClubId]?.shortName, 18, 'text-slate-200')}
                        <span className="font-mono-num font-bold text-white shrink-0">{m.played ? m.homeGoals : '-'}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {renderClubButton(m.awayClubId, state.clubs[m.awayClubId]?.shortName, 18, 'text-slate-200')}
                        <span className="font-mono-num font-bold text-white shrink-0">{m.played ? m.awayGoals : '-'}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      ) : section === 'rodadas' ? (
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-display font-bold text-white">
              {roundMatches[0]?.roundLabel || `Rodada ${activeRound}`}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={availableRounds.indexOf(activeRound) <= 0}
                onClick={() => {
                  const idx = availableRounds.indexOf(activeRound);
                  if (idx > 0) setSelectedRound(availableRounds[idx - 1]);
                }}
                className="p-1.5 rounded bg-[#080d17] border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Rodada anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={activeRound}
                onChange={(e) => setSelectedRound(Number(e.target.value))}
                className="px-3 py-1 bg-[#080d17] border border-slate-700 rounded text-xs font-mono-num text-white"
              >
                {availableRounds.map((rn) => (
                  <option key={rn} value={rn}>
                    Rodada {rn}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={availableRounds.indexOf(activeRound) >= availableRounds.length - 1}
                onClick={() => {
                  const idx = availableRounds.indexOf(activeRound);
                  if (idx >= 0 && idx < availableRounds.length - 1) setSelectedRound(availableRounds[idx + 1]);
                }}
                className="p-1.5 rounded bg-[#080d17] border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Próxima rodada"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          {roundMatches.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              Nenhuma partida agendada nesta competição ainda.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {roundMatches.map((m) => {
                const h = state.clubs[m.homeClubId];
                const a = state.clubs[m.awayClubId];
                const isMine = m.homeClubId === userClub.id || m.awayClubId === userClub.id;
                return (
                  <div
                    key={m.id}
                    className={`px-4 py-3 grid grid-cols-12 items-center gap-2 text-xs ${
                      isMine ? 'bg-emerald-600/12' : 'hover:bg-[#152238]/50'
                    }`}
                  >
                    <div className="col-span-2 text-[11px] font-mono-num text-slate-500">
                      {formatDatePt(m.date)}
                    </div>
                    <div className="col-span-4 flex justify-end min-w-0">
                      {renderClubButton(m.homeClubId, h?.shortName, 20, m.homeClubId === userClub.id ? 'text-emerald-300 font-semibold' : 'text-slate-100 font-medium')}
                    </div>
                    <div className="col-span-2 text-center font-mono-num font-bold text-white">
                      {m.played ? `${m.homeGoals} × ${m.awayGoals}` : 'vs'}
                    </div>
                    <div className="col-span-4 flex justify-start min-w-0">
                      {renderClubButton(m.awayClubId, a?.shortName, 20, m.awayClubId === userClub.id ? 'text-emerald-300 font-semibold' : 'text-slate-100 font-medium')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : isPureKnockoutCup ? (
        <div className="space-y-4">
          {koMatches.length === 0 ? (
            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-400">
              Esta competição não foi ativada na base de países selecionada para esta carreira.
            </div>
          ) : (
            renderKnockoutCards(koMatches, `${compTitle} ${state.seasonYear} — Confrontos Eliminatórios`)
          )}
        </div>
      ) : section === 'tabela' ? (
        <div className="space-y-5">
          {leagueSummary && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3 min-w-0">
                <div className="text-[10px] text-slate-400">Líder</div>
                <div className="mt-1 truncate">
                  {renderClubButton(
                    leagueSummary.leader.clubId,
                    state.clubs[leagueSummary.leader.clubId]?.shortName,
                    18,
                    'text-sm font-semibold text-white'
                  )}
                </div>
                <div className="text-[11px] font-mono-num text-emerald-400 mt-0.5">
                  {leagueSummary.leader.points} pts · {leagueSummary.leader.played}J
                </div>
              </div>
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3 min-w-0">
                <div className="text-[10px] text-slate-400">Melhor Ataque</div>
                <div className="mt-1 truncate">
                  {renderClubButton(
                    leagueSummary.bestAttack.clubId,
                    state.clubs[leagueSummary.bestAttack.clubId]?.shortName,
                    18,
                    'text-sm font-semibold text-white'
                  )}
                </div>
                <div className="text-[11px] font-mono-num text-sky-400 mt-0.5">
                  {leagueSummary.bestAttack.goalsFor} gols marcados
                </div>
              </div>
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3 min-w-0">
                <div className="text-[10px] text-slate-400">Melhor Defesa</div>
                <div className="mt-1 truncate">
                  {renderClubButton(
                    leagueSummary.bestDefense.clubId,
                    state.clubs[leagueSummary.bestDefense.clubId]?.shortName,
                    18,
                    'text-sm font-semibold text-white'
                  )}
                </div>
                <div className="text-[11px] font-mono-num text-amber-300 mt-0.5">
                  {leagueSummary.bestDefense.goalsAgainst} gols sofridos
                </div>
              </div>
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3">
                <div className="text-[10px] text-slate-400">Média de Gols</div>
                <div className="text-xl font-mono-num font-bold text-white mt-0.5">
                  {leagueSummary.goalsPerMatch}
                </div>
                <div className="text-[11px] text-slate-500">por partida</div>
              </div>
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg px-4 py-3 col-span-2 lg:col-span-1">
                <div className="text-[10px] text-slate-400">Andamento</div>
                <div className="text-xl font-mono-num font-bold text-emerald-400 mt-0.5">
                  {leagueSummary.totalCount > 0
                    ? `${Math.round((leagueSummary.playedCount / leagueSummary.totalCount) * 100)}%`
                    : '0%'}
                </div>
                <div className="text-[11px] font-mono-num text-slate-500">
                  {leagueSummary.playedCount} / {leagueSummary.totalCount} jogos
                </div>
              </div>
            </div>
          )}
          {/* Continental Group + KO cups (Libertadores & Champions League) */}
          {isGroupCup && (
            Object.keys(state.cupGroups?.[comp] || {}).length === 0 ? (
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-400">
                Esta competição não foi ativada na base de países selecionada para esta carreira.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {['A', 'B', 'C', 'D'].map((gKey) =>
                    renderStandingsTable(
                      calculateStandings(comp, state, { stage: 'group', group: gKey }),
                      comp,
                      `${
                        comp === 'libertadores'
                          ? 'Libertadores'
                          : comp === 'champions_league'
                          ? 'Champions League'
                          : 'Europa League'
                      } — Grupo ${gKey} (Top 2 avançam)`
                    )
                  )}
                </div>
                {renderKnockoutCards(koMatches, `Mata-Mata — ${compTitle} (Quartas → Semi → Final)`)}
              </>
            )
          )}

          {/* Série C real multi-phase switcher */}
          {comp === 'serie_c' && (
            <>
              <div className="flex items-center gap-1 p-1 bg-[#0e1625] border border-slate-800 rounded-md w-fit">
                {([
                  ['fase1', '1ª Fase (Turno Único)'],
                  ['quadrangular', 'Quadrangular do Acesso'],
                  ['final', 'Final'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setSerieCPhase(id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      serieCPhase === id ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {serieCPhase === 'fase1' &&
                renderStandingsTable(calculateStandings('serie_c', state, { stage: 'league' }), 'serie_c')}
              {serieCPhase === 'quadrangular' &&
                (Object.keys(state.serieCQuadrangular || {}).length === 0 ? (
                  <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-400">
                    Os 2 Quadrangulares do Acesso (Grupos A e B) serão gerados automaticamente após as 19 rodadas da 1ª Fase.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {renderStandingsTable(
                      calculateStandings('serie_c', state, { stage: 'quadrangular', group: 'A' }),
                      'serie_c',
                      'Quadrangular — Grupo A (2 sobem)',
                      'quadrangular'
                    )}
                    {renderStandingsTable(
                      calculateStandings('serie_c', state, { stage: 'quadrangular', group: 'B' }),
                      'serie_c',
                      'Quadrangular — Grupo B (2 sobem)',
                      'quadrangular'
                    )}
                  </div>
                ))}
              {serieCPhase === 'final' && renderKnockoutCards(koMatches, 'Final do Brasileirão Série C')}
            </>
          )}

          {/* Série D: 8 Regional Groups (A1-A8) + 32-Team Knockout */}
          {comp === 'serie_d' && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'].map((gKey) =>
                  renderStandingsTable(
                    calculateStandings('serie_d', state, { stage: 'group', group: gKey }),
                    'serie_d',
                    `Grupo ${gKey} (Top 4 avançam)`
                  )
                )}
              </div>
              {renderKnockoutCards(koMatches, 'Mata-Mata da Série D (2ª Fase → Oitavas → Quartas → Semi → Final)')}
            </>
          )}

          {/* Paulistão: Real 2027 FPF 16-club League Phase (or legacy 4 groups) + Knockout */}
          {comp === 'paulistao' && (
            <>
              {state.stateGroups?.paulistao && Object.keys(state.stateGroups.paulistao).length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {['A', 'B', 'C', 'D'].map((gKey) =>
                    renderStandingsTable(
                      calculateStandings('paulistao', state, { group: gKey }),
                      'paulistao',
                      `Paulistão — Grupo ${gKey} (2 avançam)`
                    )
                  )}
                </div>
              ) : (
                renderStandingsTable(calculateStandings('paulistao', state), 'paulistao')
              )}
              {renderKnockoutCards(koMatches, 'Mata-Mata do Paulistão (Quartas → Semi → Final)')}
            </>
          )}

          {/* Other State Championships */}
          {comp !== 'paulistao' && comp in STATE_COMPETITIONS && (
            <>
              {renderStandingsTable(calculateStandings(comp, state), comp)}
              {renderKnockoutCards(koMatches, `Fase Final — ${STATE_COMPETITIONS[comp as StateCompId].shortName}`)}
            </>
          )}

          {/* Standard Round-Robin Leagues (Série A, B, Premier League, Europa Elite) */}
          {comp !== 'serie_c' && comp !== 'serie_d' && comp in LEAGUES && (
            renderStandingsTable(calculateStandings(comp, state), comp)
          )}

          {/* Color Zone Legend */}
          <div className="flex flex-wrap items-center gap-5 text-[11px] text-slate-400 px-1">
            {comp === 'brasileirao' && (
              <>
                <span className="text-emerald-400">● 1º–6º Libertadores</span>
                <span className="text-sky-400">● 7º–12º Sul-Americana</span>
                <span className="text-rose-400">● 17º–20º Rebaixamento à Série B</span>
              </>
            )}
            {comp === 'serie_b' && (
              <>
                <span className="text-emerald-400">● 1º–4º Acesso à Série A</span>
                <span className="text-rose-400">● 17º–20º Rebaixamento à Série C</span>
              </>
            )}
            {comp === 'serie_c' && (
              <>
                <span className="text-sky-400">● 1º–8º Classificados ao Quadrangular</span>
                <span className="text-emerald-400">● Top 2 de cada Quadrangular sobem à Série B</span>
                <span className="text-rose-400">
                  ● {state.seasonYear === 2027 ? '23º–24º' : 'Últimos 4'} Rebaixamento à Série D
                </span>
              </>
            )}
            {comp === 'serie_d' && (
              <span className="text-emerald-400">● Top 4 de cada grupo (A1–A8) vão à 2ª Fase • 4 semifinalistas sobem à Série C</span>
            )}
            {isGroupCup && (
              <span className="text-emerald-400">● 1º e 2º de cada grupo (A–D) avançam às Quartas de Final</span>
            )}
            {comp === 'paulistao' ? (
              state.stateGroups?.paulistao && Object.keys(state.stateGroups.paulistao).length > 0 ? (
                <span className="text-emerald-400">● 1º e 2º de cada grupo avançam às Quartas de Final</span>
              ) : (
                <>
                  <span className="text-emerald-400">● 1º–8º Quartas de Final</span>
                  <span className="text-rose-400">● 15º–16º Rebaixamento à Série A2</span>
                </>
              )
            ) : (
              comp in STATE_COMPETITIONS && (
                <span className="text-emerald-400">● Zona destacada em verde avança à fase final estadual</span>
              )
            )}
          </div>
        </div>
      ) : section === 'disciplina' ? (
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-200">Ranking de Disciplina (Cartões)</span>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={onlyMyClubStats}
                onChange={(e) => setOnlyMyClubStats(e.target.checked)}
                className="accent-emerald-500 cursor-pointer"
              />
              Apenas meu elenco
            </label>
          </div>
          {(() => {
            const list = onlyMyClubStats
              ? topDiscipline.filter((p) => p.clubId === userClub.id)
              : topDiscipline;
            if (list.length === 0) {
              return (
                <div className="p-10 text-center text-sm text-slate-400">
                  Nenhum cartão registrado nesta competição ainda.
                </div>
              );
            }
            return (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]/70">
                    <th className="py-3 pl-4 text-left font-medium w-10">#</th>
                    <th className="py-3 px-2 text-left font-medium">Jogador</th>
                    <th className="py-3 px-2 text-left font-medium">Clube</th>
                    <th className="py-3 px-2 text-right font-medium">Jogos</th>
                    <th className="py-3 px-2 text-right font-medium">Amarelos</th>
                    <th className="py-3 pr-4 text-right font-medium">Vermelhos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {list.map((p, i) => {
                    const isMe = p.clubId === userClub.id;
                    return (
                      <tr key={p.id} className={isMe ? 'bg-emerald-600/15' : 'hover:bg-[#152238]/60'}>
                        <td className="py-2.5 pl-4 font-mono-num text-slate-400">{i + 1}</td>
                        <td className="py-2.5 px-2">
                          {onSelectPlayer ? (
                            <button
                              type="button"
                              onClick={() => onSelectPlayer(p)}
                              className={`font-medium hover:underline cursor-pointer text-left ${isMe ? 'text-emerald-300' : 'text-white hover:text-emerald-300'}`}
                            >
                              {p.name}
                            </button>
                          ) : (
                            <span className={`font-medium ${isMe ? 'text-emerald-300' : 'text-white'}`}>{p.name}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {renderClubButton(p.clubId, state.clubs[p.clubId]?.shortName, 18, 'text-slate-300')}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{p.stats.apps}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-amber-300">{p.stats.yellowCards}</td>
                        <td className="py-2.5 pr-4 text-right font-mono-num font-bold text-rose-400">{p.stats.redCards}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            );
          })()}
        </div>
      ) : (
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-200">
              {section === 'artilharia'
                ? 'Artilharia da Competição'
                : section === 'assistencias'
                ? 'Líderes de Assistências'
                : 'Goleiros com Mais Jogos Sem Sofrer Gol'}
            </span>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={onlyMyClubStats}
                onChange={(e) => setOnlyMyClubStats(e.target.checked)}
                className="accent-emerald-500 cursor-pointer"
              />
              Apenas meu elenco
            </label>
          </div>
          {(() => {
            const rawList = section === 'artilharia' ? topScorers : section === 'assistencias' ? topAssists : topGKs;
            const list = onlyMyClubStats ? rawList.filter((p) => p.clubId === userClub.id) : rawList;
            if (list.length === 0) {
              return (
                <div className="p-10 text-center text-sm text-slate-400">
                  {onlyMyClubStats
                    ? 'Nenhum atleta do seu elenco aparece neste ranking ainda.'
                    : 'As estatísticas individuais aparecerão assim que as rodadas forem disputadas.'}
                </div>
              );
            }
            return (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]/70">
                    <th className="py-3 pl-4 text-left font-medium w-10">#</th>
                    <th className="py-3 px-2 text-left font-medium">Jogador</th>
                    <th className="py-3 px-2 text-left font-medium">Clube</th>
                    <th className="py-3 px-2 text-right font-medium">Jogos</th>
                    <th className="py-3 px-2 text-right font-medium">Média/J</th>
                    <th className="py-3 pr-4 text-right font-medium">
                      {section === 'artilharia' ? 'Gols' : section === 'assistencias' ? 'Assist.' : 'Clean Sheets'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {list.map((p, i) => {
                    const total =
                      section === 'artilharia'
                        ? p.stats.goals
                        : section === 'assistencias'
                        ? p.stats.assists
                        : p.stats.cleanSheets;
                    const avg = p.stats.apps > 0 ? (total / p.stats.apps).toFixed(2) : '0.00';
                    const isMe = p.clubId === userClub.id;
                    return (
                      <tr key={p.id} className={isMe ? 'bg-emerald-600/15' : 'hover:bg-[#152238]/60'}>
                        <td className="py-2.5 pl-4 font-mono-num text-slate-400">{i + 1}</td>
                        <td className="py-2.5 px-2">
                          {onSelectPlayer ? (
                            <button
                              type="button"
                              onClick={() => onSelectPlayer(p)}
                              className={`font-medium hover:underline cursor-pointer text-left ${isMe ? 'text-emerald-300' : 'text-white hover:text-emerald-300'}`}
                            >
                              {p.name}
                            </button>
                          ) : (
                            <span className={`font-medium ${isMe ? 'text-emerald-300' : 'text-white'}`}>{p.name}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {renderClubButton(p.clubId, state.clubs[p.clubId]?.shortName, 18, 'text-slate-300')}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{p.stats.apps}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{avg}</td>
                        <td className="py-2.5 pr-4 text-right font-mono-num font-bold text-emerald-400">
                          {total}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            );
          })()}
        </div>
      )}

      {/* Trophy Cabinet */}
      {section !== 'campeoes' && state.trophies.length > 0 && (
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-amber-300 mb-3">
            <Trophy className="w-4 h-4" />
            Galeria de Campeões
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {state.trophies.slice(0, 12).map((t, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0b1220] border border-slate-800 rounded">
                <div className="min-w-0 truncate">
                  {renderClubButton(t.clubId, t.competition, 18, 'text-slate-200')}
                </div>
                <span className="font-semibold text-amber-300 shrink-0">{state.clubs[t.clubId]?.shortName}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
