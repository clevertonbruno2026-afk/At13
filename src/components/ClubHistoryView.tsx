import React, { useMemo, useState } from 'react';
import { Award, Crown, Globe2, History, Search, Shield, Star, Trophy, Users } from 'lucide-react';
import {
  COMPETITION_PAST_WINNERS,
  getClubFullHistory,
  getCompetitionAllTimeRanking,
  getCompetitionFullHistory,
} from '../data/clubHistory';
import { LEAGUES } from '../data/clubs';
import { CompetitionType, ContinentId, LeagueId, SaveState } from '../types/fm';
import { getCompetitionName } from '../engine/season';
import { formatMoney, getPositionColorClass } from '../engine/attributes';
import { ClubCrest } from './ClubCrest';
import { CountryFlag } from './CountryFlag';

interface ClubHistoryViewProps {
  state: SaveState;
}

type HistorySubTab = 'clube' | 'explorar' | 'campeoes' | 'premios';

const FEATURED_COMPS: CompetitionType[] = [
  'brasileirao',
  'copa_brasil',
  'supercopa_brasil',
  'libertadores',
  'sulamericana',
  'champions_league',
  'europa_league',
  'conference_league',
  'copa_mundial',
  'premier_league',
  'fa_cup',
  'laliga',
  'copa_del_rey',
  'serie_a_ita',
  'bundesliga',
  'ligue1',
  'primeira_liga',
  'eredivisie',
  'concacaf_champions',
  'afc_champions',
  'caf_champions',
  'mls',
  'liga_mx',
  'saudi_pro',
  'j1_league',
];

const CONTINENT_LABELS: Record<'all' | ContinentId, string> = {
  all: 'Todos',
  america_sul: 'Am. Sul',
  europa: 'Europa',
  america_norte: 'Am. Norte',
  asia: 'Ásia',
  africa: 'África',
  oceania: 'Oceania',
};

export const ClubHistoryView: React.FC<ClubHistoryViewProps> = ({ state }) => {
  const userClubId = state.manager.clubId;
  const [subTab, setSubTab] = useState<HistorySubTab>('clube');
  const [selectedClubId, setSelectedClubId] = useState<string>(userClubId);
  const [selectedComp, setSelectedComp] = useState<CompetitionType>(
    COMPETITION_PAST_WINNERS[state.clubs[userClubId]?.leagueId]
      ? state.clubs[userClubId].leagueId
      : 'brasileirao'
  );
  const [clubQuery, setClubQuery] = useState('');
  const [continentFilter, setContinentFilter] = useState<'all' | ContinentId>('all');

  const inspectedClub = state.clubs[selectedClubId] || state.clubs[userClubId];
  const rivalClub = inspectedClub?.rivalId ? state.clubs[inspectedClub.rivalId] : undefined;

  const history = useMemo(
    () => (inspectedClub ? getClubFullHistory(inspectedClub, state) : null),
    [inspectedClub, state]
  );

  const compRows = useMemo(
    () => getCompetitionFullHistory(selectedComp, state),
    [selectedComp, state]
  );

  const compRanking = useMemo(
    () => getCompetitionAllTimeRanking(selectedComp, state),
    [selectedComp, state]
  );

  const filteredClubs = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    return Object.values(state.clubs)
      .filter((c) => {
        if (continentFilter !== 'all') {
          const cont = LEAGUES[c.leagueId]?.continent;
          if (cont !== continentFilter) return false;
        }
        if (q) {
          return (
            c.name.toLowerCase().includes(q) ||
            c.shortName.toLowerCase().includes(q) ||
            c.country.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.reputation - a.reputation || a.name.localeCompare(b.name, 'pt-BR'))
      .slice(0, 60);
  }, [state.clubs, clubQuery, continentFilter]);

  const renderCrest = (clubId?: string, size = 24) => {
    if (!clubId) return null;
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

  const openClubHistory = (clubId: string) => {
    if (!state.clubs[clubId]) return;
    setSelectedClubId(clubId);
    setSubTab('clube');
  };

  const bestSeason = useMemo(() => {
    if (!history || history.seasonHistory.length === 0) return null;
    return [...history.seasonHistory].sort((a, b) => a.position - b.position || b.points - a.points)[0];
  }, [history]);

  return (
    <div className="space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <History className="w-6 h-6 text-amber-400" />
            Histórico & Sala de Troféus
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Títulos oficiais, lendas, temporadas anteriores e galeria de campeões integrada à sua carreira.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0e1625] border border-slate-800 rounded-md">
          {([
            ['clube', 'Histórico do Clube'],
            ['premios', 'Prêmios & Recordes'],
            ['explorar', 'Pesquisar Clubes'],
            ['campeoes', 'Galeria de Campeões'],
          ] as [HistorySubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                subTab === id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: CLUB HISTORY ==================== */}
      {subTab === 'clube' && inspectedClub && history && (
        <div className="space-y-5">
          {/* Club Banner */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              {renderCrest(inspectedClub.id, 64)}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl font-bold text-white truncate">
                    {inspectedClub.name}
                  </h3>
                  {inspectedClub.id === userClubId && (
                    <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-600/20 px-2 py-0.5 rounded">
                      Seu Clube
                    </span>
                  )}
                </div>
                {history.profile.nickname && (
                  <div className="text-xs font-medium text-amber-300 mt-0.5">
                    {history.profile.nickname}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400 mt-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <CountryFlag country={inspectedClub.country} size="sm" />
                    {inspectedClub.country}
                  </span>
                  <span>·</span>
                  <span>{inspectedClub.city}</span>
                  <span>·</span>
                  <span>Fundado em {inspectedClub.founded}</span>
                  <span>·</span>
                  <span>{LEAGUES[inspectedClub.leagueId]?.name}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {inspectedClub.id !== userClubId && (
                <button
                  onClick={() => setSelectedClubId(userClubId)}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer"
                >
                  Voltar ao meu clube
                </button>
              )}
              {rivalClub && (
                <button
                  onClick={() => openClubHistory(rivalClub.id)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-[#080d17] border border-slate-800 hover:border-slate-600 rounded-md text-xs text-slate-300 cursor-pointer"
                >
                  <span className="text-slate-500">Maior Rival:</span>
                  {renderCrest(rivalClub.id, 18)}
                  <span className="font-medium text-white">{rivalClub.shortName}</span>
                </button>
              )}
            </div>
          </div>

          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Trophy className="w-4 h-4 text-amber-400" />
                Títulos Oficiais
              </div>
              <div className="font-mono-num text-2xl font-bold text-white mt-1.5">
                {history.totalAll}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {history.totalReal} históricos
                {history.totalCareer > 0 && (
                  <span className="text-emerald-400"> · +{history.totalCareer} na carreira</span>
                )}
              </div>
            </div>

            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Globe2 className="w-4 h-4 text-sky-400" />
                Internacionais
              </div>
              <div className="font-mono-num text-2xl font-bold text-sky-300 mt-1.5">
                {history.totalInternational}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Mundiais e continentais
              </div>
            </div>

            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Crown className="w-4 h-4 text-emerald-400" />
                Nacionais
              </div>
              <div className="font-mono-num text-2xl font-bold text-emerald-300 mt-1.5">
                {history.totalNational}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Ligas, copas e supercopas
              </div>
            </div>

            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Award className="w-4 h-4 text-purple-400" />
                Melhor na Carreira
              </div>
              <div className="font-mono-num text-2xl font-bold text-white mt-1.5">
                {bestSeason ? `${bestSeason.position}º lugar` : '—'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {bestSeason
                  ? `${LEAGUES[bestSeason.leagueId as LeagueId]?.shortName || bestSeason.leagueId} ${bestSeason.year}`
                  : `${history.seasonHistory.length} temp. registradas`}
              </div>
            </div>
          </div>

          {/* Club Profile & Legends */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-[#0e1625] border border-slate-800 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <Shield className="w-4 h-4 text-emerald-400" />
                Identidade & História
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{history.profile.summary}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/70 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500">Estádio</div>
                  <div className="text-slate-200 font-medium truncate">{inspectedClub.stadium}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Capacidade</div>
                  <div className="text-slate-200 font-mono-num font-medium">
                    {inspectedClub.stadiumCapacity.toLocaleString('pt-BR')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Reputação</div>
                  <div className="text-amber-300 font-mono-num font-bold">
                    {inspectedClub.reputation}/99
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#0e1625] border border-slate-800 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <Star className="w-4 h-4 text-amber-400" />
                Ídolos & Lendas
              </div>
              {history.profile.legends.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Ainda não há lendas cadastradas para este clube. Conquiste títulos na carreira para escrever sua história!
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {history.profile.legends.map((leg) => (
                    <span
                      key={leg}
                      className="px-2.5 py-1 bg-[#080d17] border border-slate-800 rounded text-xs text-slate-200"
                    >
                      {leg}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Trophy Cabinet (Palmarés) */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-amber-300">
                <Trophy className="w-4 h-4" />
                Sala de Troféus (Palmarés)
              </div>
              <span className="text-[11px] text-slate-400">
                {history.honours.length} competição(ões)
              </span>
            </div>

            {history.honours.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Nenhum título oficial registrado ainda para {inspectedClub.shortName}.
                As conquistas ganhas a partir da temporada {state.seasonYear} aparecerão automaticamente aqui!
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {history.honours.map((h) => (
                  <div
                    key={h.key}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#152238]/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-md flex items-center justify-center font-mono-num text-sm font-bold shrink-0 ${
                          h.scope === 'internacional'
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : h.scope === 'nacional'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        }`}
                      >
                        {h.totalCount}×
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate flex items-center gap-2">
                          <span>{h.name}</span>
                          {h.careerCount > 0 && (
                            <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-600/20 px-1.5 py-0.5 rounded">
                              +{h.careerCount} carreira
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {[...h.careerYears, h.yearsText].filter(Boolean).join(', ') || 'Conquista oficial'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {h.competitionId && COMPETITION_PAST_WINNERS[h.competitionId] && (
                        <button
                          onClick={() => {
                            setSelectedComp(h.competitionId!);
                            setSubTab('campeoes');
                          }}
                          className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
                        >
                          Ver campeões →
                        </button>
                      )}
                      <span className="text-[10px] uppercase tracking-wider text-slate-500">
                        {h.scope}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Season-by-Season Career Log */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between gap-2">
              <div className="font-display text-base font-bold text-white">
                Histórico Temporada a Temporada (Carreira)
              </div>
              <span className="text-[11px] text-slate-400">
                {history.seasonHistory.length} temporada(s) encerrada(s)
              </span>
            </div>

            {history.seasonHistory.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Ao encerrar a temporada {state.seasonYear}, a posição final, pontos, vitórias, saldo de gols e o campeão da liga serão salvos aqui permanentemente.
              </div>
            ) : (
              <table className="w-full text-xs whitespace-nowrap">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]/70">
                    <th className="py-2.5 pl-4 text-left font-medium">Ano</th>
                    <th className="py-2.5 px-2 text-left font-medium">Liga</th>
                    <th className="py-2.5 px-2 text-right font-medium">Pos.</th>
                    <th className="py-2.5 px-2 text-right font-medium">PTS</th>
                    <th className="py-2.5 px-2 text-right font-medium">J</th>
                    <th className="py-2.5 px-2 text-right font-medium">V</th>
                    <th className="py-2.5 px-2 text-right font-medium">E</th>
                    <th className="py-2.5 px-2 text-right font-medium">D</th>
                    <th className="py-2.5 px-2 text-right font-medium">GP</th>
                    <th className="py-2.5 px-2 text-right font-medium">GC</th>
                    <th className="py-2.5 px-2 text-right font-medium">SG</th>
                    <th className="py-2.5 pr-4 text-left font-medium">Campeão da Liga</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {history.seasonHistory.map((row) => {
                    const isChamp = row.position === 1;
                    const gd = row.goalsFor - row.goalsAgainst;
                    return (
                      <tr key={row.year} className="hover:bg-[#152238]/60">
                        <td className="py-2.5 pl-4 font-mono-num font-bold text-white">{row.year}</td>
                        <td className="py-2.5 px-2 text-slate-300">
                          {LEAGUES[row.leagueId as LeagueId]?.name || row.leagueId}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono-num font-bold ${
                            isChamp ? 'text-amber-300' : row.position <= 4 ? 'text-emerald-400' : 'text-slate-200'
                          }`}
                        >
                          {row.position}º
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num font-bold text-white">{row.points}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.played}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-emerald-400">{row.won}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-amber-300">{row.drawn}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-rose-400">{row.lost}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.goalsFor}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.goalsAgainst}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                          {gd > 0 ? `+${gd}` : gd}
                        </td>
                        <td className="py-2.5 pr-4">
                          {row.championId ? (
                            <button
                              onClick={() => openClubHistory(row.championId!)}
                              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-amber-300 cursor-pointer"
                            >
                              {renderCrest(row.championId, 16)}
                              <span>{state.clubs[row.championId]?.shortName}</span>
                            </button>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {inspectedClub.id === userClubId && state.timeline && state.timeline.length > 0 && (
            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">
                  Linha do Tempo da Carreira
                </h3>
                <span className="text-[11px] text-slate-500">
                  {state.timeline.length} registro(s)
                </span>
              </div>
              <div className="divide-y divide-slate-800/70 max-h-72 overflow-y-auto">
                {state.timeline.slice(0, 20).map((ev) => (
                  <div key={ev.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-white">{ev.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{ev.detail}</div>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-500 shrink-0">{ev.date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: EXPLORE ALL CLUBS ==================== */}
      {subTab === 'explorar' && (
        <div className="space-y-4">
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clubQuery}
                onChange={(e) => setClubQuery(e.target.value)}
                placeholder="Buscar clube, país ou cidade..."
                className="w-full pl-9 pr-3 py-2 bg-[#080d17] border border-slate-700 rounded-md text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#080d17] border border-slate-800 rounded-md">
              {(Object.keys(CONTINENT_LABELS) as ('all' | ContinentId)[]).map((cont) => (
                <button
                  key={cont}
                  onClick={() => setContinentFilter(cont)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    continentFilter === cont
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {CONTINENT_LABELS[cont]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredClubs.map((c) => {
              const info = getClubFullHistory(c, state);
              return (
                <button
                  key={c.id}
                  onClick={() => openClubHistory(c.id)}
                  className="bg-[#0e1625] border border-slate-800 hover:border-emerald-500/50 rounded-lg p-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {renderCrest(c.id, 34)}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{c.shortName}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate mt-0.5">
                        <CountryFlag country={c.country} size="sm" />
                        <span className="truncate">{LEAGUES[c.leagueId]?.shortName}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-sm font-bold text-amber-300">
                      {info.totalAll}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {info.totalAll === 1 ? 'título' : 'títulos'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          {filteredClubs.length === 0 && (
            <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-8 text-center text-xs text-slate-400">
              Nenhum clube encontrado para esta busca.
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: COMPETITION PAST WINNERS ==================== */}
      {subTab === 'campeoes' && (
        <div className="space-y-4">
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
              <Users className="w-4 h-4 text-amber-400" />
              Selecione a Competição
            </div>
            <select
              value={selectedComp}
              onChange={(e) => setSelectedComp(e.target.value as CompetitionType)}
              className="px-3.5 py-2 bg-[#080d17] border border-slate-700 rounded-md text-xs text-white focus:outline-none focus:border-emerald-500 min-w-[260px]"
            >
              {FEATURED_COMPS.map((cid) => (
                <option key={cid} value={cid}>
                  {getCompetitionName(cid)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Year-by-year table */}
            <div className="lg:col-span-8 bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between">
                <div className="font-display text-base font-bold text-amber-300">
                  {getCompetitionName(selectedComp)} — Campeões por Ano
                </div>
                <span className="text-[11px] text-slate-400">{compRows.length} edições</span>
              </div>
              {compRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Ainda não há histórico registrado para esta competição.
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]/70">
                      <th className="py-2.5 pl-4 text-left font-medium w-16">Ano</th>
                      <th className="py-2.5 px-2 text-left font-medium">Campeão</th>
                      <th className="py-2.5 px-2 text-left font-medium">Vice-campeão</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Origem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {compRows.map((row) => (
                      <tr key={row.year} className="hover:bg-[#152238]/60">
                        <td className="py-2.5 pl-4 font-mono-num font-bold text-white">{row.year}</td>
                        <td className="py-2.5 px-2">
                          {row.championId && state.clubs[row.championId] ? (
                            <button
                              onClick={() => openClubHistory(row.championId!)}
                              className="inline-flex items-center gap-2 text-amber-300 font-semibold hover:text-amber-200 cursor-pointer"
                            >
                              {renderCrest(row.championId, 18)}
                              <span>{state.clubs[row.championId]?.shortName || row.championName}</span>
                            </button>
                          ) : (
                            <span className="text-amber-300 font-semibold">{row.championName}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-slate-300">
                          {row.runnerUpId && state.clubs[row.runnerUpId] ? (
                            <button
                              onClick={() => openClubHistory(row.runnerUpId!)}
                              className="inline-flex items-center gap-2 hover:text-white cursor-pointer"
                            >
                              {renderCrest(row.runnerUpId, 16)}
                              <span>{state.clubs[row.runnerUpId]?.shortName || row.runnerUpName}</span>
                            </button>
                          ) : (
                            <span>{row.runnerUpName || '—'}</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-right text-[11px]">
                          <span
                            className={
                              row.source === 'carreira'
                                ? 'text-emerald-400 font-semibold'
                                : 'text-slate-500'
                            }
                          >
                            {row.source === 'carreira' ? 'Carreira' : 'Histórico'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Ranking of biggest winners */}
            <div className="lg:col-span-4 bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden h-fit">
              <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1220] font-display text-base font-bold text-white">
                Maiores Vencedores (Recente)
              </div>
              <div className="divide-y divide-slate-800/60">
                {compRanking.slice(0, 12).map((item, i) => (
                  <div
                    key={`${item.name}_${i}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num text-slate-500 w-4">{i + 1}</span>
                      {item.clubId && renderCrest(item.clubId, 18)}
                      {item.clubId && state.clubs[item.clubId] ? (
                        <button
                          onClick={() => openClubHistory(item.clubId!)}
                          className="text-slate-200 hover:text-amber-300 font-medium truncate cursor-pointer"
                        >
                          {item.name}
                        </button>
                      ) : (
                        <span className="text-slate-200 font-medium truncate">{item.name}</span>
                      )}
                    </div>
                    <span className="font-mono-num font-bold text-amber-300 shrink-0">
                      {item.count}×
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: SEASON AWARDS & CLUB RECORDS ==================== */}
      {subTab === 'premios' && (() => {
        const userClub = state.clubs[userClubId];
        const leagueId = userClub.leagueId;
        const leagueClubIds = new Set(
          Object.values(state.clubs)
            .filter((c) => c.leagueId === leagueId)
            .map((c) => c.id)
        );
        const leaguePlayers = Object.values(state.players).filter((p) => leagueClubIds.has(p.clubId));
        const activePlayers = leaguePlayers.filter((p) => p.stats.apps > 0);
        const avgRat = (p: (typeof leaguePlayers)[0]) =>
          p.stats.ratingCount > 0 ? p.stats.ratingSum / p.stats.ratingCount : 0;

        const awardScore = (p: (typeof leaguePlayers)[0]) =>
          avgRat(p) * 10 + p.stats.goals * 1.4 + p.stats.assists * 0.9 + p.stats.cleanSheets * 1.2;

        const ballonDor = [...(activePlayers.length ? activePlayers : leaguePlayers)].sort(
          (a, b) => awardScore(b) - awardScore(a) || b.overall - a.overall
        )[0];
        const goldenBoot = [...(activePlayers.length ? activePlayers : leaguePlayers)].sort(
          (a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists || b.overall - a.overall
        )[0];
        const goldenGlove = [...leaguePlayers]
          .filter((p) => p.position === 'GOL')
          .sort((a, b) => b.stats.cleanSheets - a.stats.cleanSheets || avgRat(b) - avgRat(a) || b.overall - a.overall)[0];
        const goldenBoy = [...leaguePlayers]
          .filter((p) => p.age <= 21)
          .sort((a, b) => awardScore(b) - awardScore(a) || b.potential - a.potential || b.overall - a.overall)[0];

        // Team of the Season (4-3-3)
        const pickTop = (posList: string[], count: number) =>
          [...leaguePlayers]
            .filter((p) => posList.includes(p.position))
            .sort((a, b) => awardScore(b) - awardScore(a) || b.overall - a.overall)
            .slice(0, count);

        const tots = [
          ...pickTop(['GOL'], 1),
          ...pickTop(['LE'], 1),
          ...pickTop(['ZAG'], 2),
          ...pickTop(['LD'], 1),
          ...pickTop(['VOL', 'MC', 'MEI', 'ME', 'MD'], 3),
          ...pickTop(['PE', 'PD', 'ATA'], 3),
        ];

        // Club Career Records
        const userPlayed = state.fixtures.filter(
          (f) => f.played && (f.homeClubId === userClubId || f.awayClubId === userClubId)
        );
        let bestWin: { diff: number; text: string; date: string } | null = null;
        let worstLoss: { diff: number; text: string; date: string } | null = null;
        for (const f of userPlayed) {
          const isH = f.homeClubId === userClubId;
          const gf = (isH ? f.homeGoals : f.awayGoals) ?? 0;
          const ga = (isH ? f.awayGoals : f.homeGoals) ?? 0;
          const opp = state.clubs[isH ? f.awayClubId : f.homeClubId]?.shortName || 'Adversário';
          const diff = gf - ga;
          if (diff > 0 && (!bestWin || diff > bestWin.diff)) {
            bestWin = { diff, text: `${userClub.shortName} ${gf}×${ga} ${opp}`, date: f.date };
          }
          if (diff < 0 && (!worstLoss || diff < worstLoss.diff)) {
            worstLoss = { diff, text: `${userClub.shortName} ${gf}×${ga} ${opp}`, date: f.date };
          }
        }
        const biggestBuy = [...state.transfers]
          .filter((t) => t.toClubId === userClubId)
          .sort((a, b) => b.fee - a.fee)[0];
        const biggestSale = [...state.transfers]
          .filter((t) => t.fromClubId === userClubId)
          .sort((a, b) => b.fee - a.fee)[0];
        const mostValuable = Object.values(state.players)
          .filter((p) => p.clubId === userClubId)
          .sort((a, b) => b.marketValue - a.marketValue)[0];

        return (
          <div className="space-y-6">
            {/* 4 Major Season Awards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {([
                { title: 'Bola de Ouro da Liga', p: ballonDor, icon: Crown, accent: 'text-amber-300', border: 'border-amber-500/40', stat: ballonDor ? `Nota ${avgRat(ballonDor).toFixed(2)} · ${ballonDor.stats.goals}G ${ballonDor.stats.assists}A` : '-' },
                { title: 'Chuteira de Ouro', p: goldenBoot, icon: Trophy, accent: 'text-emerald-400', border: 'border-emerald-500/40', stat: goldenBoot ? `${goldenBoot.stats.goals} gol(s) em ${goldenBoot.stats.apps}j` : '-' },
                { title: 'Luva de Ouro', p: goldenGlove, icon: Shield, accent: 'text-sky-400', border: 'border-sky-500/40', stat: goldenGlove ? `${goldenGlove.stats.cleanSheets} jogo(s) sem sofrer gol` : '-' },
                { title: 'Golden Boy (Sub-21)', p: goldenBoy, icon: Star, accent: 'text-purple-300', border: 'border-purple-500/40', stat: goldenBoy ? `${goldenBoy.age} anos · POT ${goldenBoy.potential}` : '-' },
              ]).map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.title} className={`bg-[#0e1625] border ${card.border} rounded-lg p-5 space-y-3`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${card.accent}`}>
                        {card.title}
                      </span>
                      <Icon className={`w-4 h-4 ${card.accent}`} />
                    </div>
                    {card.p ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2.5">
                          {renderCrest(card.p.clubId, 28)}
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">{card.p.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {state.clubs[card.p.clubId]?.shortName} · {card.p.position}
                            </div>
                          </div>
                        </div>
                        <div className="text-xs font-mono-num text-slate-200 pt-2 border-t border-slate-800/80">
                          {card.stat}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">Sem dados ainda.</div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Team of the Season */}
              <div className="lg:col-span-2 bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between">
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <Award className="w-4 h-4 text-amber-400" />
                    Seleção da Temporada (4-3-3) — {LEAGUES[leagueId]?.shortName || 'Liga'}
                  </div>
                  <span className="text-[11px] text-slate-400">{state.seasonYear}</span>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {tots.map((p) => {
                    const isMe = p.clubId === userClubId;
                    return (
                      <div
                        key={p.id}
                        className={`px-5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                          isMe ? 'bg-emerald-600/12' : 'hover:bg-[#152238]/50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`font-mono-num font-bold w-8 shrink-0 ${getPositionColorClass(p.position)}`}>
                            {p.position}
                          </span>
                          {renderCrest(p.clubId, 20)}
                          <div className="min-w-0">
                            <div className={`font-semibold truncate ${isMe ? 'text-emerald-300' : 'text-white'}`}>
                              {p.name}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {state.clubs[p.clubId]?.shortName}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 font-mono-num shrink-0">
                          <span className="text-slate-400 text-[11px]">
                            {p.stats.goals}G · {p.stats.assists}A
                          </span>
                          <span className="font-bold text-amber-300 w-10 text-right">
                            {avgRat(p) > 0 ? avgRat(p).toFixed(2) : `OVR ${p.overall}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Club Career Records */}
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-3 h-fit">
                <div className="flex items-center gap-2 font-display text-lg font-bold text-white pb-2 border-b border-slate-800">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  Recordes — {userClub.shortName}
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded bg-[#0b1220] border border-slate-800">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Maior Vitória</div>
                    <div className="font-semibold text-emerald-400 mt-0.5">
                      {bestWin ? `${bestWin.text} (${bestWin.date})` : 'Aguardando jogos'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0b1220] border border-slate-800">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Pior Derrota</div>
                    <div className="font-semibold text-rose-400 mt-0.5">
                      {worstLoss ? `${worstLoss.text} (${worstLoss.date})` : 'Nenhuma derrota!'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0b1220] border border-slate-800">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Maior Contratação</div>
                    <div className="font-semibold text-white mt-0.5">
                      {biggestBuy ? `${biggestBuy.playerName} (${formatMoney(biggestBuy.fee)})` : 'Nenhuma compra ainda'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0b1220] border border-slate-800">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Maior Venda</div>
                    <div className="font-semibold text-amber-300 mt-0.5">
                      {biggestSale ? `${biggestSale.playerName} (${formatMoney(biggestSale.fee)})` : 'Nenhuma venda ainda'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0b1220] border border-slate-800">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Jogador Mais Valioso</div>
                    <div className="font-semibold text-sky-300 mt-0.5">
                      {mostValuable ? `${mostValuable.name} (${formatMoney(mostValuable.marketValue)})` : '-'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Archived Official Season Awards */}
            {(state.seasonAwards?.length ?? 0) > 0 && (
              <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <Award className="w-4 h-4 text-amber-400" />
                    Histórico de Premiações Anuais
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {state.seasonAwards!.length} {state.seasonAwards!.length === 1 ? 'temporada' : 'temporadas'}
                  </span>
                </div>
                <div className="divide-y divide-slate-800/70">
                  {[...state.seasonAwards!]
                    .sort((a, b) => b.year - a.year)
                    .map((rec) => {
                      const items = [
                        { label: 'MVP', w: rec.mvp, accent: 'text-amber-300' },
                        { label: 'Artilheiro', w: rec.topScorer, accent: 'text-emerald-300' },
                        { label: 'Assistências', w: rec.topAssister, accent: 'text-sky-300' },
                        { label: 'Luva de Ouro', w: rec.goldenGlove, accent: 'text-emerald-200' },
                        { label: 'Revelação Sub-21', w: rec.goldenBoy, accent: 'text-amber-200' },
                      ].filter((x) => x.w);
                      return (
                        <div key={`${rec.year}_${rec.leagueId}`} className="p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-sm font-semibold text-white">
                              Temporada <span className="font-mono-num text-amber-300">{rec.year}</span> ·{' '}
                              <span className="text-slate-300">{getCompetitionName(rec.leagueId)}</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                            {items.map(({ label, w, accent }) => (
                              <div
                                key={label}
                                className="p-3 rounded bg-[#0b1220] border border-slate-800/80 space-y-1 min-w-0"
                              >
                                <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
                                <div className={`font-semibold truncate ${accent}`}>{w!.playerName}</div>
                                <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                                  <span className="inline-flex items-center gap-1 min-w-0 truncate">
                                    {renderCrest(w!.clubId, 14)}
                                    <span className="truncate">{state.clubs[w!.clubId]?.shortName || w!.clubId}</span>
                                  </span>
                                  <span className="font-mono-num text-slate-300 shrink-0">{w!.statLabel}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                          {rec.teamOfSeason.length > 0 && (
                            <div className="pt-2 border-t border-slate-800/60">
                              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                                Seleção da Temporada
                              </div>
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300">
                                {rec.teamOfSeason.map((p, idx) => (
                                  <span key={p.playerId} className="inline-flex items-center gap-1">
                                    <span className={`font-mono-num font-semibold ${getPositionColorClass(p.position)}`}>
                                      {p.position}
                                    </span>
                                    <span className={p.clubId === userClubId ? 'text-emerald-300 font-semibold' : ''}>
                                      {p.playerName}
                                    </span>
                                    {idx < rec.teamOfSeason.length - 1 && (
                                      <span className="text-slate-600 ml-1">·</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
