import React, { useMemo, useState } from 'react';
import { ActiveTab, Fixture, NewsSubscriptionsState, SaveState } from '../types/fm';
import { formatDatePt } from '../engine/attributes';
import { calculateStandings, getCompetitionName, getTeamStrength } from '../engine/season';
import { ClubCrest } from './ClubCrest';
import { CountryFlag } from './CountryFlag';
import { InboxPanel } from './InboxPanel';
import { AlertTriangle, Briefcase, Calendar, FastForward, Mic, Play } from 'lucide-react';

interface DashboardViewProps {
  state: SaveState;
  nextFixture: Fixture | null;
  onPlayMatch: (fixture: Fixture) => void;
  onAdvanceDay: () => void;
  onAdvanceToEvent: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onMarkRead: (msgId: string) => void;
  onToggleRead: (msgId: string) => void;
  onToggleStar: (msgId: string) => void;
  onDeleteMessage: (msgId: string) => void;
  onClearRead: () => void;
  onMarkAllRead: () => void;
  onRespondBid: (msgId: string, accept: boolean) => void;
  onRespondYouth: (msgId: string, promote: boolean) => void;
  onRespondNationalOffer: (msgId: string, accept: boolean) => void;
  onRespondClubOffer: (msgId: string, accept: boolean) => void;
  onOpenPressConference?: () => void;
  onOpenPlayer?: (playerId: string) => void;
  onOpenClub?: (clubId: string) => void;
  onUpdateSubscriptions?: (next: NewsSubscriptionsState) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  nextFixture,
  onPlayMatch,
  onAdvanceDay,
  onAdvanceToEvent,
  onNavigate,
  onMarkRead,
  onToggleRead,
  onToggleStar,
  onDeleteMessage,
  onClearRead,
  onMarkAllRead,
  onRespondBid,
  onRespondYouth,
  onRespondNationalOffer,
  onRespondClubOffer,
  onOpenPressConference,
  onOpenPlayer,
  onOpenClub,
  onUpdateSubscriptions,
}) => {
  const isUnemployed = Boolean(state.jobMarket?.isUnemployed);
  const club = state.clubs[state.manager.clubId];
  const month = Number(state.currentDate.slice(5, 7));
  const useStateMiniTable = Boolean(club.stateCompId && (month <= 4 || club.leagueId === 'estadual'));
  const miniComp = useStateMiniTable && club.stateCompId ? club.stateCompId : club.leagueId;
  const miniGroup =
    useStateMiniTable && club.stateCompId
      ? state.stateGroups?.[club.stateCompId]?.[club.id]
      : miniComp === 'serie_d'
      ? state.serieDGroups?.[club.id]
      : undefined;
  const standings = calculateStandings(
    miniComp,
    state,
    miniGroup ? { group: miniGroup } : undefined
  );
  const myPos = standings.findIndex((r) => r.clubId === club.id) + 1;
  const strength = getTeamStrength(club.id, state);
  const isMatchToday = nextFixture && nextFixture.date <= state.currentDate;

  const [inboxExpanded, setInboxExpanded] = useState(false);

  const oppClub = nextFixture
    ? state.clubs[
        nextFixture.homeClubId === club.id ? nextFixture.awayClubId : nextFixture.homeClubId
      ]
    : null;
  const oppStrength = oppClub ? getTeamStrength(oppClub.id, state) : null;

  const recentResults = useMemo(() => {
    return state.fixtures
      .filter((f) => f.played && (f.homeClubId === club.id || f.awayClubId === club.id))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .reverse();
  }, [state.fixtures, club.id]);

  const mySquad = Object.values(state.players).filter((p) => p.clubId === club.id);
  const injuredCount = mySquad.filter((p) => p.injuryDays > 0).length;
  const expiringCount = mySquad.filter((p) => p.contractUntil <= state.seasonYear).length;
  const avgCond = mySquad.length
    ? Math.round(mySquad.reduce((s, p) => s + p.condition, 0) / mySquad.length)
    : 0;
  const userTac = state.tactics[club.id];
  const xiUnavailable = userTac
    ? userTac.startingXI.filter((id) => {
        const p = state.players[id];
        return !p || p.injuryDays > 0 || p.suspendedMatches > 0 || Boolean(p.calledUpFor);
      }).length
    : 0;
  const xiMissing = userTac ? Math.max(0, 11 - userTac.startingXI.length) : 0;
  const lowMoraleCount = mySquad.filter((p) => p.morale < 55).length;
  const pendingActions = state.inbox.filter((m) => m.action?.status === 'pending').length;

  const alerts: { label: string; tab: ActiveTab; tone: 'rose' | 'amber' | 'sky' }[] = [];
  if (!isUnemployed) {
    if (xiMissing > 0) alerts.push({ label: `${xiMissing} vaga(s) em aberto no XI titular`, tab: 'taticas', tone: 'rose' });
    if (xiUnavailable > 0) alerts.push({ label: `${xiUnavailable} titular(es) indisponível(is) (lesão, suspensão ou seleção)`, tab: 'taticas', tone: 'rose' });
    if (pendingActions > 0) alerts.push({ label: `${pendingActions} decisão(ões) pendente(s) na Caixa de Entrada`, tab: 'inicio', tone: 'amber' });
    if (expiringCount > 0) alerts.push({ label: `${expiringCount} jogador(es) em fim de contrato`, tab: 'elenco', tone: 'amber' });
    if (lowMoraleCount > 0) alerts.push({ label: `${lowMoraleCount} jogador(es) com moral baixa`, tab: 'elenco', tone: 'sky' });
  }

  return (
    <div className="space-y-6">
      {/* Top hero split: Manager office banner + Next Fixture */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 relative rounded-lg overflow-hidden border border-slate-800 min-h-[220px] flex items-end">
          <img
            src="/src/assets/images/manager_office_view_1798630829500.jpg"
            alt="Escritório do treinador com vista para o estádio"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080d17] via-[#080d17]/75 to-[#080d17]/20" />
          <div className="relative z-10 p-6 w-full flex flex-col justify-between h-full gap-4">
            {isUnemployed ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                  <span>Carreira de Técnico · Temporada {state.seasonYear}</span>
                  <span className="font-mono-num text-amber-300">Livre no Mercado</span>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-[58px] h-[58px] rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
                      <Briefcase className="w-7 h-7 text-amber-400" />
                    </div>
                    <div>
                      <h2 className="font-display text-3xl font-bold text-white leading-tight">
                        {state.manager.name}
                      </h2>
                      <div className="text-xs text-slate-300 mt-1">
                        Sem clube atual · Estilo {state.manager.style}
                      </div>
                      {state.international?.userNationCode && state.international.teams[state.international.userNationCode] && (
                        <button
                          onClick={() => onNavigate('selecoes')}
                          className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          <CountryFlag country={state.international.userNationCode} size="sm" />
                          <span>
                            Seleção: {state.international.teams[state.international.userNationCode].name}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right">
                    <div>
                      <div className="text-[11px] text-slate-300">Reputação</div>
                      <div className="font-mono-num text-xl font-bold text-amber-300">{state.manager.reputation}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-300">Jogos</div>
                      <div className="font-mono-num text-xl font-bold text-white">{state.careerStats.played}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-300">Vitórias</div>
                      <div className="font-mono-num text-xl font-bold text-emerald-400">{state.careerStats.won}</div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                  <span>
                    {getCompetitionName(club.leagueId)} · Temporada {state.seasonYear}
                  </span>
                  <span className="font-mono-num">
                    Condição {avgCond}% · {injuredCount} no DM · {expiringCount} fim de contrato
                  </span>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <ClubCrest
                      clubId={club.id}
                      size={58}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      accentColor={club.accentColor}
                      abbr={club.abbr}
                      pattern={club.crestPattern}
                    />
                    <div>
                      <h2 className="font-display text-3xl font-bold text-white leading-tight">
                        {club.name}
                      </h2>
                      <div className="text-xs text-slate-300 mt-1">
                        {myPos > 0 ? `${myPos}º no ${getCompetitionName(miniComp)}${miniGroup ? ` (Gr. ${miniGroup})` : ''}` : 'Pré-temporada'} · Objetivo: {club.objective}
                      </div>
                      {state.international?.userNationCode && state.international.teams[state.international.userNationCode] && (
                        <button
                          onClick={() => onNavigate('selecoes')}
                          className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          <CountryFlag country={state.international.userNationCode} size="sm" />
                          <span>
                            Seleção: {state.international.teams[state.international.userNationCode].name}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right">
                    <div>
                      <div className="text-[11px] text-slate-300">Força XI</div>
                      <div className="font-mono-num text-xl font-bold text-emerald-400">{strength.overall}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-300">Diretoria</div>
                      <div className="font-mono-num text-xl font-bold text-white">{club.boardConfidence}%</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-300">Torcida</div>
                      <div className="font-mono-num text-xl font-bold text-white">{club.fanConfidence}%</div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Next fixture card */}
        <div className="xl:col-span-5 bg-[#0e1625] border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-slate-800/80">
              <span>{isUnemployed ? 'Situação Profissional' : 'Próxima Partida'}</span>
              <span className="font-mono-num truncate ml-2">
                {isUnemployed
                  ? 'Livre no Mercado'
                  : nextFixture
                  ? getCompetitionName(nextFixture.competition)
                  : 'Fim da temporada'}
              </span>
            </div>

            {isUnemployed ? (
              <div className="py-10 text-center space-y-2">
                <div className="font-display text-xl font-bold text-amber-300">Sem clube no momento</div>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Candidate-se a uma vaga aberta na aba Empregos ou aceite uma proposta na Caixa de Entrada.
                </p>
              </div>
            ) : nextFixture && oppClub ? (
              <div className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col items-center text-center flex-1 min-w-0">
                    <ClubCrest
                      clubId={nextFixture.homeClubId}
                      size={48}
                      primaryColor={state.clubs[nextFixture.homeClubId]?.primaryColor}
                      secondaryColor={state.clubs[nextFixture.homeClubId]?.secondaryColor}
                      accentColor={state.clubs[nextFixture.homeClubId]?.accentColor}
                      abbr={state.clubs[nextFixture.homeClubId]?.abbr}
                      pattern={state.clubs[nextFixture.homeClubId]?.crestPattern}
                    />
                    <span className="font-display text-lg font-bold text-white mt-2 truncate w-full">
                      {state.clubs[nextFixture.homeClubId]?.shortName}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      Força {nextFixture.homeClubId === club.id ? strength.overall : oppStrength?.overall}
                    </span>
                  </div>
                  <div className="text-center shrink-0 px-2">
                    <div className="font-display text-2xl font-bold text-slate-500">×</div>
                    <div className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                      {nextFixture.roundLabel}
                    </div>
                  </div>
                  <div className="flex flex-col items-center text-center flex-1 min-w-0">
                    <ClubCrest
                      clubId={nextFixture.awayClubId}
                      size={48}
                      primaryColor={state.clubs[nextFixture.awayClubId]?.primaryColor}
                      secondaryColor={state.clubs[nextFixture.awayClubId]?.secondaryColor}
                      accentColor={state.clubs[nextFixture.awayClubId]?.accentColor}
                      abbr={state.clubs[nextFixture.awayClubId]?.abbr}
                      pattern={state.clubs[nextFixture.awayClubId]?.crestPattern}
                    />
                    <span className="font-display text-lg font-bold text-white mt-2 truncate w-full">
                      {state.clubs[nextFixture.awayClubId]?.shortName}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      Força {nextFixture.awayClubId === club.id ? strength.overall : oppStrength?.overall}
                    </span>
                  </div>
                </div>
                <div className="text-center text-xs text-slate-400 mt-3 flex items-center justify-center gap-2 flex-wrap">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{formatDatePt(nextFixture.date, true)}</span>
                  <span>·</span>
                  <span className="truncate max-w-[200px]">{state.clubs[nextFixture.homeClubId]?.stadium}</span>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">
                Todas as partidas programadas foram disputadas.
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80">
            {isUnemployed ? (
              <>
                <button
                  onClick={() => onNavigate('empregos')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Procurar Emprego
                </button>
                <button
                  onClick={onAdvanceToEvent}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Avançar Dias
                </button>
              </>
            ) : isMatchToday && nextFixture ? (
              <button
                onClick={() => onPlayMatch(nextFixture)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Ir para o Estádio (Ao Vivo)
              </button>
            ) : (
              <>
                <button
                  onClick={onAdvanceToEvent}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Avançar ao Jogo
                </button>
                <button
                  onClick={onAdvanceDay}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  +1 dia
                </button>
                <button
                  onClick={() => onNavigate('taticas')}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Táticas
                </button>
                {onOpenPressConference && (
                  <button
                    onClick={onOpenPressConference}
                    className="px-3 py-2.5 bg-slate-800 hover:bg-sky-600/25 border border-slate-700 hover:border-sky-500/40 text-sky-300 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                    title="Coletiva de Imprensa"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    Coletiva
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Actionable Squad & Club Alerts */}
      {alerts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          {alerts.map((al, idx) => (
            <button
              key={idx}
              onClick={() => onNavigate(al.tab)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                al.tone === 'rose'
                  ? 'bg-rose-500/10 border-rose-500/35 text-rose-200 hover:bg-rose-500/20'
                  : al.tone === 'amber'
                  ? 'bg-amber-500/10 border-amber-500/35 text-amber-200 hover:bg-amber-500/20'
                  : 'bg-sky-500/10 border-sky-500/35 text-sky-200 hover:bg-sky-500/20'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{al.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main workspace: Inbox + Mini Standings */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className={inboxExpanded ? 'xl:col-span-12' : 'xl:col-span-8'}>
          <InboxPanel
            state={state}
            expanded={inboxExpanded}
            onToggleExpand={() => setInboxExpanded((v) => !v)}
            onNavigate={onNavigate}
            onMarkRead={onMarkRead}
            onToggleRead={onToggleRead}
            onToggleStar={onToggleStar}
            onDeleteMessage={onDeleteMessage}
            onClearRead={onClearRead}
            onMarkAllRead={onMarkAllRead}
            onRespondBid={onRespondBid}
            onRespondYouth={onRespondYouth}
            onRespondNationalOffer={onRespondNationalOffer}
            onRespondClubOffer={onRespondClubOffer}
            onOpenPlayer={onOpenPlayer}
            onOpenClub={onOpenClub}
            onUpdateSubscriptions={onUpdateSubscriptions}
          />
        </div>

        {/* Mini Standings + Career Stats + Quick Form */}
        <section
          className={
            inboxExpanded
              ? 'xl:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-5 items-start'
              : 'xl:col-span-4 space-y-5'
          }
        >
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white truncate">
                {getCompetitionName(miniComp)}
                {miniGroup ? ` · Gr. ${miniGroup}` : ''}
              </h3>
              <button
                onClick={() => onNavigate('competicoes')}
                className="text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer shrink-0 ml-2"
              >
                Ver tabela
              </button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="py-2 pl-3 text-left font-medium">#</th>
                  <th className="py-2 text-left font-medium">Clube</th>
                  <th className="py-2 text-right font-medium">J</th>
                  <th className="py-2 text-right font-medium">SG</th>
                  <th className="py-2 pr-3 text-right font-medium">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {standings.slice(0, 8).map((row, idx) => {
                  const c = state.clubs[row.clubId];
                  const isMe = row.clubId === club.id;
                  return (
                    <tr key={row.clubId} className={isMe ? 'bg-emerald-600/12' : 'hover:bg-slate-800/30'}>
                      <td className="py-2 pl-3 font-mono-num text-slate-400 w-7">{idx + 1}</td>
                      <td className="py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <ClubCrest
                            clubId={row.clubId}
                            size={18}
                            primaryColor={c?.primaryColor}
                            secondaryColor={c?.secondaryColor}
                            accentColor={c?.accentColor}
                            abbr={c?.abbr}
                            pattern={c?.crestPattern}
                          />
                          <span className={`truncate ${isMe ? 'text-emerald-300 font-semibold' : 'text-slate-200'}`}>
                            {c?.shortName}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 text-right font-mono-num text-slate-400">{row.played}</td>
                      <td className="py-2 text-right font-mono-num text-slate-400">
                        {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono-num font-semibold text-white">
                        {row.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
            <h3 className="font-display text-base font-bold text-white pb-2.5 border-b border-slate-800/80">
              Retrospecto na Temporada
            </h3>
            <div className="grid grid-cols-4 gap-3 pt-3 text-center">
              <div>
                <div className="font-mono-num text-lg font-bold text-white">{state.careerStats.played}</div>
                <div className="text-[11px] text-slate-400">Jogos</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-emerald-400">{state.careerStats.won}</div>
                <div className="text-[11px] text-slate-400">Vitórias</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-amber-300">{state.careerStats.drawn}</div>
                <div className="text-[11px] text-slate-400">Empates</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-rose-400">{state.careerStats.lost}</div>
                <div className="text-[11px] text-slate-400">Derrotas</div>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs text-slate-400">
              <span>Saldo de gols</span>
              <span className="font-mono-num text-slate-200">
                {state.careerStats.goalsFor} pró · {state.careerStats.goalsAgainst} contra
              </span>
            </div>
            {recentResults.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs">
                <span className="text-slate-400">Últimos {recentResults.length} jogos</span>
                <div className="flex items-center gap-1">
                  {recentResults.map((f) => {
                    const isHome = f.homeClubId === club.id;
                    const gf = isHome ? f.homeGoals ?? 0 : f.awayGoals ?? 0;
                    const ga = isHome ? f.awayGoals ?? 0 : f.homeGoals ?? 0;
                    const code = gf > ga ? 'V' : gf === ga ? 'E' : 'D';
                    const cls =
                      code === 'V'
                        ? 'bg-emerald-600/30 text-emerald-300'
                        : code === 'E'
                        ? 'bg-amber-600/30 text-amber-300'
                        : 'bg-rose-600/30 text-rose-300';
                    return (
                      <span
                        key={f.id}
                        title={`${state.clubs[f.homeClubId]?.shortName} ${f.homeGoals}×${f.awayGoals} ${state.clubs[f.awayClubId]?.shortName}`}
                        className={`w-5 h-5 rounded-sm font-mono-num text-[10px] font-bold flex items-center justify-center ${cls}`}
                      >
                        {code}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
