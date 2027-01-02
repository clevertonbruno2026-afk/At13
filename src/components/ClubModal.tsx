import React, { useMemo } from 'react';
import { Club, Player, SaveState } from '../types/fm';
import { calculateStandings, getCompetitionName, getHeadToHead, getTeamStrength } from '../engine/season';
import { formatMoney, getOverallColorClass, getPositionColorClass } from '../engine/attributes';
import { ClubCrest } from './ClubCrest';
import { PlayerFace } from './PlayerFace';
import { Bell, MapPin, Shield, Users, X } from 'lucide-react';

interface ClubModalProps {
  club: Club;
  state: SaveState;
  isFollowed: boolean;
  onToggleFollow: (clubId: string) => void;
  onSelectPlayer: (player: Player) => void;
  onOpenClub?: (clubId: string) => void;
  onClose: () => void;
}

export const ClubModal: React.FC<ClubModalProps> = ({
  club,
  state,
  isFollowed,
  onToggleFollow,
  onSelectPlayer,
  onOpenClub,
  onClose,
}) => {
  const squad = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.clubId === club.id)
        .sort((a, b) => b.overall - a.overall),
    [state.players, club.id]
  );

  const strength = useMemo(() => getTeamStrength(club.id, state), [club.id, state]);

  const leaguePos = useMemo(() => {
    const group =
      club.leagueId === 'serie_d' ? state.serieDGroups?.[club.id] : undefined;
    const table = calculateStandings(
      club.leagueId,
      state,
      group ? { group } : undefined
    );
    const idx = table.findIndex((r) => r.clubId === club.id);
    return idx >= 0 ? idx + 1 : 0;
  }, [club.id, club.leagueId, state]);

  const rival = state.clubs[club.rivalId];
  const userClub = state.clubs[state.manager.clubId];
  const h2h = useMemo(
    () => (club.id !== state.manager.clubId ? getHeadToHead(state.manager.clubId, club.id, state) : null),
    [club.id, state]
  );
  const avgAge = squad.length
    ? (squad.reduce((s, p) => s + p.age, 0) / squad.length).toFixed(1)
    : '0';
  const weeklyPayroll = squad.reduce((s, p) => s + p.salary, 0);
  const topScorer = useMemo(
    () => [...squad].sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)[0],
    [squad]
  );
  const recentResults = useMemo(
    () =>
      state.fixtures
        .filter(
          (f) =>
            f.played &&
            f.homeGoals !== undefined &&
            f.awayGoals !== undefined &&
            (f.homeClubId === club.id || f.awayClubId === club.id)
        )
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5)
        .reverse(),
    [state.fixtures, club.id]
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[820px] max-h-[88vh] flex flex-col bg-[#0e1625] border border-slate-700/80 rounded-lg text-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <ClubCrest
              clubId={club.id}
              size={58}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              accentColor={club.accentColor}
              abbr={club.abbr}
              pattern={club.crestPattern}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display text-3xl font-bold text-white leading-none truncate">
                  {club.name}
                </h2>
                <button
                  type="button"
                  onClick={() => onToggleFollow(club.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                    isFollowed
                      ? 'bg-sky-600/20 border-sky-500/60 text-sky-300'
                      : 'bg-[#080d17] border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Bell className="w-3 h-3" />
                  {isFollowed ? 'Seguindo' : 'Seguir'}
                </button>
              </div>
              <div className="text-xs text-slate-400 mt-1.5 flex items-center gap-2 flex-wrap">
                <span>{getCompetitionName(club.leagueId)}</span>
                {leaguePos > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-300 font-semibold">{leaguePos}º colocado</span>
                  </>
                )}
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-500" />
                  {club.city} ({club.country})
                </span>
                <span>·</span>
                <span>Fundado em {club.founded}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-[#080d17] hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Info Strip */}
        <div className="px-6 py-3.5 bg-[#0b1220] border-b border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-3 shrink-0">
          <div>
            <div className="text-[10px] text-slate-400">Força do XI</div>
            <div className="font-mono-num text-lg font-bold text-emerald-400">{strength.overall}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Reputação</div>
            <div className="font-mono-num text-lg font-bold text-amber-300">{club.reputation}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Estádio</div>
            <div className="text-xs font-semibold text-white truncate" title={club.stadium}>
              {club.stadium}
            </div>
            <div className="text-[10px] font-mono-num text-slate-500">
              {club.stadiumCapacity.toLocaleString('pt-BR')} lug.
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Caixa</div>
            <div className={`font-mono-num text-sm font-bold ${club.balance >= 0 ? 'text-white' : 'text-rose-400'}`}>
              {formatMoney(club.balance)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Orç. Transf.</div>
            <div className="font-mono-num text-sm font-bold text-emerald-400">
              {formatMoney(club.transferBudget)}
            </div>
          </div>
        </div>

        {/* Secondary Metadata */}
        <div className="px-6 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              {squad.length} jogadores · Média {avgAge} anos
            </span>
            <span className="inline-flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-slate-500" />
              Formação: <strong className="text-slate-200">{state.tactics[club.id]?.formation || club.defaultFormation}</strong>
            </span>
            <span className="font-mono-num">
              Folha: <strong className="text-slate-200">{formatMoney(weeklyPayroll)}/sem</strong>
            </span>
            {topScorer && topScorer.stats.goals > 0 && (
              <span>
                Artilheiro:{' '}
                <button
                  type="button"
                  onClick={() => {
                    onSelectPlayer(topScorer);
                    onClose();
                  }}
                  className="font-semibold text-emerald-300 hover:underline cursor-pointer"
                >
                  {topScorer.name} ({topScorer.stats.goals}G)
                </button>
              </span>
            )}
            {rival && (
              <span>
                Rival:{' '}
                {onOpenClub ? (
                  <button
                    type="button"
                    onClick={() => onOpenClub(rival.id)}
                    className="font-semibold text-slate-200 hover:text-emerald-300 hover:underline cursor-pointer"
                  >
                    {rival.shortName}
                  </button>
                ) : (
                  <strong className="text-slate-200">{rival.shortName}</strong>
                )}
              </span>
            )}
          </div>
          <span className="text-slate-500 truncate">Objetivo: {club.objective}</span>
        </div>

        {/* Recent Form Strip */}
        {recentResults.length > 0 && (
          <div className="px-6 py-2 bg-[#0a111f] border-b border-slate-800 flex flex-wrap items-center gap-3 text-[11px] shrink-0">
            <span className="text-slate-400">Últimos {recentResults.length}:</span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {recentResults.map((f) => {
                const isHome = f.homeClubId === club.id;
                const oppId = isHome ? f.awayClubId : f.homeClubId;
                const opp = state.clubs[oppId];
                const gf = isHome ? (f.homeGoals ?? 0) : (f.awayGoals ?? 0);
                const ga = isHome ? (f.awayGoals ?? 0) : (f.homeGoals ?? 0);
                const cls =
                  gf > ga ? 'text-emerald-400' : gf < ga ? 'text-rose-400' : 'text-amber-300';
                const letter = gf > ga ? 'V' : gf < ga ? 'D' : 'E';
                return (
                  <span key={f.id} className="inline-flex items-center gap-1 font-mono-num">
                    <span className={`font-bold ${cls}`}>{letter}</span>
                    <span className="text-slate-300">
                      {gf}×{ga}
                    </span>
                    {onOpenClub && opp ? (
                      <button
                        type="button"
                        onClick={() => onOpenClub(opp.id)}
                        className="text-slate-500 hover:text-emerald-300 cursor-pointer"
                      >
                        {opp.abbr}
                      </button>
                    ) : (
                      <span className="text-slate-500">{opp?.abbr}</span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Head-to-Head against Manager's Club */}
        {h2h && h2h.played > 0 && userClub && (
          <div className="px-6 py-2 bg-[#080d17] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
            <div className="flex items-center gap-2 text-slate-300">
              <span className="text-slate-400">Confronto direto ({userClub.shortName} × {club.shortName}):</span>
              <span className="font-mono-num font-semibold text-emerald-400">{h2h.aWins}V</span>
              <span className="font-mono-num text-amber-300">{h2h.draws}E</span>
              <span className="font-mono-num text-rose-400">{h2h.bWins}D</span>
              <span className="text-slate-500 font-mono-num">({h2h.aGoals}×{h2h.bGoals})</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 font-mono-num">
              {h2h.recent.slice(0, 3).map((r, i) => (
                <span key={i}>
                  {state.clubs[r.homeClubId]?.abbr} {r.homeGoals}×{r.awayGoals} {state.clubs[r.awayClubId]?.abbr}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Roster Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-xs whitespace-nowrap">
            <thead className="sticky top-0 bg-[#0b1220] border-b border-slate-800 text-[11px] text-slate-400 z-10">
              <tr>
                <th className="py-2.5 pl-6 pr-2 text-left font-medium">Pos</th>
                <th className="py-2.5 px-2 text-left font-medium">Jogador</th>
                <th className="py-2.5 px-2 text-right font-medium">Idade</th>
                <th className="py-2.5 px-2 text-right font-medium">OVR</th>
                <th className="py-2.5 px-2 text-right font-medium">Contrato</th>
                <th className="py-2.5 pr-6 pl-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {squad.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => {
                    onSelectPlayer(p);
                    onClose();
                  }}
                  className="hover:bg-[#152238] cursor-pointer transition-colors"
                >
                  <td className={`py-2 pl-6 pr-2 font-mono-num font-bold ${getPositionColorClass(p.position)}`}>
                    {p.position}
                  </td>
                  <td className="py-2 px-2">
                    <div className="flex items-center gap-2.5">
                      <PlayerFace
                        playerId={p.id}
                        name={p.name}
                        size={26}
                        primaryColor={club.primaryColor}
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-100">{p.name}</div>
                        <div className="text-[10px] text-slate-500">{p.nationality}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-right font-mono-num text-slate-300">{p.age}</td>
                  <td className={`py-2 px-2 text-right font-mono-num font-bold ${getOverallColorClass(p.overall)}`}>
                    {p.overall}
                  </td>
                  <td className="py-2 px-2 text-right font-mono-num text-slate-400">
                    {p.contractUntil}
                  </td>
                  <td className="py-2 pr-6 pl-2 text-right font-mono-num text-emerald-400">
                    {formatMoney(p.marketValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
