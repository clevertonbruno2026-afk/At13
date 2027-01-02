import React, { useMemo, useState } from 'react';
import { Fixture, SaveState } from '../types/fm';
import { LEAGUES } from '../data/clubs';
import { calculateStandings, getNextUserFixture } from '../engine/season';
import { getOverallColorClass, getPositionColorClass } from '../engine/attributes';
import { ClubCrest } from './ClubCrest';
import { PlayerFace } from './PlayerFace';
import { BarChart3, Crosshair, Shield, TrendingUp, Users } from 'lucide-react';

interface DataHubViewProps {
  state: SaveState;
  onSelectPlayer?: (playerId: string) => void;
}

export const DataHubView: React.FC<DataHubViewProps> = ({ state, onSelectPlayer }) => {
  const clubId = state.manager.clubId;
  const userClub = state.clubs[clubId];
  const league = LEAGUES[userClub.leagueId];
  const [hoveredClubId, setHoveredClubId] = useState<string | null>(null);

  const standings = useMemo(
    () => calculateStandings(userClub.leagueId, state),
    [userClub.leagueId, state]
  );

  const userStanding = standings.find((r) => r.clubId === clubId);

  const userFixturesPlayed = useMemo(
    () =>
      state.fixtures
        .filter((f) => f.played && (f.homeClubId === clubId || f.awayClubId === clubId))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.fixtures, clubId]
  );

  const squad = useMemo(
    () => Object.values(state.players).filter((p) => p.clubId === clubId),
    [state.players, clubId]
  );

  // Totals for xG vs Goals
  const xgTotals = useMemo(() => {
    let totalXg = 0;
    let totalGoals = 0;
    let totalXgAgainst = 0;
    let totalConceded = 0;
    let posSum = 0;
    let posCount = 0;
    userFixturesPlayed.forEach((f) => {
      const isHome = f.homeClubId === clubId;
      totalGoals += (isHome ? f.homeGoals : f.awayGoals) || 0;
      totalConceded += (isHome ? f.awayGoals : f.homeGoals) || 0;
      totalXg += (isHome ? f.homeXg : f.awayXg) || 0;
      totalXgAgainst += (isHome ? f.awayXg : f.homeXg) || 0;
      if (typeof f.homePossession === 'number') {
        posSum += isHome ? f.homePossession : 100 - f.homePossession;
        posCount++;
      }
    });
    const avgPoss = posCount > 0 ? Math.round(posSum / posCount) : 50;
    return { totalXg, totalGoals, totalXgAgainst, totalConceded, avgPoss };
  }, [userFixturesPlayed, clubId]);

  // Top finishers xG vs Gols
  const finishers = useMemo(() => {
    return [...squad]
      .filter((p) => p.stats.goals > 0 || p.stats.xg >= 0.4)
      .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.xg - a.stats.xg)
      .slice(0, 7);
  }, [squad]);

  // Next opponent scouting briefing
  const nextFix: Fixture | null = useMemo(() => getNextUserFixture(state), [state]);
  const oppId = nextFix ? (nextFix.homeClubId === clubId ? nextFix.awayClubId : nextFix.homeClubId) : null;
  const oppClub = oppId ? state.clubs[oppId] : null;
  const oppPlayers = useMemo(() => {
    if (!oppId) return [];
    return Object.values(state.players)
      .filter((p) => p.clubId === oppId)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 3);
  }, [oppId, state.players]);

  const oppRecent = useMemo(() => {
    if (!oppId) return [];
    return state.fixtures
      .filter((f) => f.played && (f.homeClubId === oppId || f.awayClubId === oppId))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [oppId, state.fixtures]);

  const h2hFixtures = useMemo(() => {
    if (!oppId) return [];
    return state.fixtures
      .filter(
        (f) =>
          f.played &&
          ((f.homeClubId === clubId && f.awayClubId === oppId) ||
            (f.homeClubId === oppId && f.awayClubId === clubId))
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [oppId, clubId, state.fixtures]);

  // League Scatter Plot points (Goals For / Match vs Goals Against / Match)
  const scatterData = useMemo(() => {
    const pts = standings
      .filter((r) => r.played > 0)
      .map((r) => ({
        clubId: r.clubId,
        name: state.clubs[r.clubId]?.shortName || r.clubId,
        gf: r.goalsFor / r.played,
        ga: r.goalsAgainst / r.played,
        points: r.points,
        played: r.played,
        color: state.clubs[r.clubId]?.primaryColor || '#38bdf8',
      }));
    const maxGf = Math.max(2.4, ...pts.map((p) => p.gf + 0.25));
    const maxGa = Math.max(2.4, ...pts.map((p) => p.ga + 0.25));
    const avgGf = pts.length ? pts.reduce((s, p) => s + p.gf, 0) / pts.length : 1.2;
    const avgGa = pts.length ? pts.reduce((s, p) => s + p.ga, 0) / pts.length : 1.2;
    return { pts, maxGf, maxGa, avgGf, avgGa };
  }, [standings, state.clubs]);

  // Cumulative Goal Difference trend line
  const trendPoints = useMemo(() => {
    let cumPts = 0;
    let cumGd = 0;
    return userFixturesPlayed.slice(-16).map((f, idx) => {
      const isHome = f.homeClubId === clubId;
      const gf = (isHome ? f.homeGoals : f.awayGoals) || 0;
      const ga = (isHome ? f.awayGoals : f.homeGoals) || 0;
      if (gf > ga) cumPts += 3;
      else if (gf === ga) cumPts += 1;
      cumGd += gf - ga;
      return {
        idx: idx + 1,
        label: f.date.slice(5),
        score: `${gf}-${ga}`,
        cumPts,
        cumGd,
        result: gf > ga ? 'V' : gf === ga ? 'E' : 'D',
      };
    });
  }, [userFixturesPlayed, clubId]);

  // Squad profile metrics
  const squadProfile = useMemo(() => {
    const avgAge = squad.length ? (squad.reduce((s, p) => s + p.age, 0) / squad.length).toFixed(1) : '0';
    const avgOvr = squad.length ? (squad.reduce((s, p) => s + p.overall, 0) / squad.length).toFixed(1) : '0';
    const gk = squad.filter((p) => p.position === 'GOL').length;
    const def = squad.filter((p) => ['ZAG', 'LE', 'LD'].includes(p.position)).length;
    const mid = squad.filter((p) => ['VOL', 'MC', 'ME', 'MD', 'MEI'].includes(p.position)).length;
    const att = squad.filter((p) => ['PE', 'PD', 'ATA'].includes(p.position)).length;
    const rated = squad
      .filter((p) => p.stats.ratingCount > 0)
      .map((p) => ({ p, avg: p.stats.ratingSum / p.stats.ratingCount }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 5);
    return { avgAge, avgOvr, gk, def, mid, att, rated };
  }, [squad]);

  const userRank = userStanding ? standings.findIndex((r) => r.clubId === clubId) + 1 : 0;
  const maxBarXg = Math.max(2, ...finishers.flatMap((p) => [p.stats.goals, p.stats.xg]));

  const hoveredPoint = scatterData.pts.find((p) => p.clubId === hoveredClubId);

  const oppAvgOvr = oppPlayers.length
    ? Math.round(oppPlayers.reduce((s, p) => s + p.overall, 0) / oppPlayers.length)
    : oppClub?.reputation || 70;
  const userTopAvg = squad.length
    ? Math.round(
        [...squad]
          .sort((a, b) => b.overall - a.overall)
          .slice(0, 3)
          .reduce((s, p) => s + p.overall, 0) / Math.min(3, squad.length)
      )
    : userClub.reputation;

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Eficiência Ofensiva (xG)</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {xgTotals.totalGoals}{' '}
            <span className="text-sm font-normal text-slate-400">/ {xgTotals.totalXg.toFixed(1)} xG</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Saldo:{' '}
            <span className={xgTotals.totalGoals >= xgTotals.totalXg ? 'text-emerald-400' : 'text-rose-400'}>
              {xgTotals.totalGoals - xgTotals.totalXg >= 0 ? '+' : ''}
              {(xgTotals.totalGoals - xgTotals.totalXg).toFixed(1)} gols vs esperado
            </span>
          </div>
        </div>
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Solidez Defensiva (xGA)</div>
          <div className="font-mono-num text-2xl font-bold text-sky-400 mt-1">
            {xgTotals.totalConceded}{' '}
            <span className="text-sm font-normal text-slate-400">/ {xgTotals.totalXgAgainst.toFixed(1)} xGA</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {xgTotals.totalConceded <= xgTotals.totalXgAgainst
              ? 'Defesa sofrendo menos que o esperado'
              : 'Alerta: concedendo mais gols que o xGA'}
          </div>
        </div>
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Posse Média na Temporada</div>
          <div className="font-mono-num text-2xl font-bold text-white mt-1">{xgTotals.avgPoss}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {userFixturesPlayed.length} jogos oficiais analisados
          </div>
        </div>
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Posição & Perfil</div>
          <div className="font-mono-num text-2xl font-bold text-amber-300 mt-1">
            {userRank > 0 ? `${userRank}º lugar` : 'Pré-Temp.'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            OVR médio {squadProfile.avgOvr} · Idade média {squadProfile.avgAge} anos
          </div>
        </div>
      </div>

      {/* Next Opponent Tactical Briefing */}
      {oppClub && nextFix && (
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <Crosshair className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                  Raio-X do Próximo Adversário
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {nextFix.homeClubId === clubId ? 'Em Casa' : 'Fora'} vs {oppClub.name}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ClubCrest
                clubId={oppClub.id}
                size={40}
                primaryColor={oppClub.primaryColor}
                secondaryColor={oppClub.secondaryColor}
                accentColor={oppClub.accentColor}
                abbr={oppClub.abbr}
                pattern={oppClub.crestPattern}
              />
              <div className="text-right text-xs">
                <div className="font-mono-num text-slate-200">{nextFix.date}</div>
                <div className="text-slate-400">{nextFix.roundLabel}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Ameaças Principais</div>
              <div className="space-y-1.5">
                {oppPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#0b1220] border border-slate-800 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`font-mono-num text-[11px] font-bold ${getPositionColorClass(p.position)}`}>
                        {p.position}
                      </span>
                      <span className="text-slate-200 truncate">{p.name}</span>
                    </div>
                    <span className={`font-mono-num font-bold ${getOverallColorClass(p.overall)}`}>
                      {p.overall}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Forma Recente do Adversário</div>
              {oppRecent.length === 0 ? (
                <div className="text-xs text-slate-500 py-3">Sem jogos recentes registrados.</div>
              ) : (
                <div className="space-y-1.5">
                  {oppRecent.map((f) => {
                    const isH = f.homeClubId === oppId;
                    const gf = (isH ? f.homeGoals : f.awayGoals) || 0;
                    const ga = (isH ? f.awayGoals : f.homeGoals) || 0;
                    const otherId = isH ? f.awayClubId : f.homeClubId;
                    const res = gf > ga ? 'V' : gf === ga ? 'E' : 'D';
                    return (
                      <div
                        key={f.id}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-[#0b1220] border border-slate-800"
                      >
                        <span className="text-slate-300 truncate">
                          {isH ? 'C' : 'F'} vs {state.clubs[otherId]?.shortName}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num text-white font-semibold">
                            {gf}×{ga}
                          </span>
                          <span
                            className={`text-[10px] font-bold w-4 text-center ${
                              res === 'V'
                                ? 'text-emerald-400'
                                : res === 'E'
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {res}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Comparativo & Dica Tática</div>
              <div className="p-3 rounded bg-[#0b1220] border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Força Top-3 (Você vs Eles)</span>
                  <span className="font-mono-num font-bold text-white">
                    {userTopAvg} vs {oppAvgOvr}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Formação do Adversário</span>
                  <span className="font-mono-num text-emerald-300 font-semibold">
                    {state.tactics[oppClub.id]?.formation || oppClub.defaultFormation}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Confrontos Diretos (H2H)</span>
                  <span className="font-mono-num text-slate-200">{h2hFixtures.length} jogo(s)</span>
                </div>
                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/70">
                  {userTopAvg >= oppAvgOvr + 3
                    ? 'Seu elenco é tecnicamente superior. Use linha alta e pressione para dominar a posse desde o início.'
                    : userTopAvg <= oppAvgOvr - 3
                    ? 'Adversário forte. Recomenda-se bloco médio/baixo com contra-ataque rápido para explorar espaços.'
                    : 'Confronto equilibrado! Ajustes de intensidade e bola parada podem decidir a partida.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scatter Plot + Trend Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Attack vs Defense Scatter Plot */}
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Mapa de Eficiência — {league?.shortName || 'Liga'}
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">Ataque vs Defesa (por jogo)</span>
          </div>

          {scatterData.pts.length < 2 ? (
            <div className="h-[260px] flex items-center justify-center text-xs text-slate-500">
              Dispute algumas rodadas da liga para gerar o gráfico comparativo entre os clubes.
            </div>
          ) : (
            <div className="relative">
              <svg viewBox="0 0 460 270" className="w-full h-[270px] bg-[#080d17] rounded-md border border-slate-800/80">
                {/* Quadrant Labels */}
                <text x="62" y="24" fill="#10b981" fontSize="10" opacity="0.75">Elite (Ataca bem / Defende bem)</text>
                <text x="310" y="24" fill="#f59e0b" fontSize="10" opacity="0.75">Aberto (Muito gol)</text>
                <text x="62" y="232" fill="#94a3b8" fontSize="10" opacity="0.65">Fechado (Pouco gol)</text>
                <text x="305" y="232" fill="#fb7185" fontSize="10" opacity="0.75">Vulnerável</text>

                {/* Axes lines */}
                <line x1="50" y1="15" x2="50" y2="240" stroke="#334155" strokeWidth="1" />
                <line x1="50" y1="240" x2="440" y2="240" stroke="#334155" strokeWidth="1" />

                {/* Average crosshairs */}
                {(() => {
                  const avgX = 50 + (scatterData.avgGa / scatterData.maxGa) * 380;
                  const avgY = 240 - (scatterData.avgGf / scatterData.maxGf) * 215;
                  return (
                    <>
                      <line x1={avgX} y1="15" x2={avgX} y2="240" stroke="#475569" strokeDasharray="4 4" strokeWidth="1" />
                      <line x1="50" y1={avgY} x2="440" y2={avgY} stroke="#475569" strokeDasharray="4 4" strokeWidth="1" />
                    </>
                  );
                })()}

                {/* Axis Titles */}
                <text x="245" y="261" textAnchor="middle" fill="#94a3b8" fontSize="10">
                  Gols Sofridos por Jogo → (esquerda é melhor)
                </text>
                <text
                  x="16"
                  y="128"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                  transform="rotate(-90 16 128)"
                >
                  Gols Marcados / Jogo ↑
                </text>

                {/* Club dots */}
                {scatterData.pts.map((pt) => {
                  const cx = 50 + (pt.ga / scatterData.maxGa) * 380;
                  const cy = 240 - (pt.gf / scatterData.maxGf) * 215;
                  const isMe = pt.clubId === clubId;
                  const isHover = hoveredClubId === pt.clubId;
                  return (
                    <g
                      key={pt.clubId}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredClubId(pt.clubId)}
                      onMouseLeave={() => setHoveredClubId(null)}
                    >
                      {isMe && (
                        <circle cx={cx} cy={cy} r={12} fill="#10b981" opacity={0.22} />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isMe ? 7 : isHover ? 6.5 : 5}
                        fill={isMe ? '#10b981' : isHover ? '#fbbf24' : '#38bdf8'}
                        stroke="#0b1220"
                        strokeWidth={1.5}
                      />
                      {(isMe || isHover) && (
                        <text
                          x={cx}
                          y={cy - 10}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="10"
                          fontWeight="bold"
                        >
                          {pt.name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              {hoveredPoint && (
                <div className="mt-2 px-3 py-1.5 rounded bg-[#0b1220] border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between">
                  <span className="font-semibold text-white">{hoveredPoint.name}</span>
                  <span className="font-mono-num">
                    GM/J: <strong className="text-emerald-400">{hoveredPoint.gf.toFixed(2)}</strong> · GS/J:{' '}
                    <strong className="text-rose-400">{hoveredPoint.ga.toFixed(2)}</strong> · {hoveredPoint.points} pts
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Season Cumulative Goal Difference / Form Trend */}
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Evolução de Saldo & Forma
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">Últimos {trendPoints.length} jogos</span>
          </div>

          {trendPoints.length < 2 ? (
            <div className="h-[260px] flex items-center justify-center text-xs text-slate-500">
              Jogue pelo menos 2 partidas oficiais para acompanhar a curva de evolução.
            </div>
          ) : (
            <div className="space-y-3">
              <svg viewBox="0 0 460 220" className="w-full h-[220px] bg-[#080d17] rounded-md border border-slate-800/80">
                {(() => {
                  const minGd = Math.min(-2, ...trendPoints.map((p) => p.cumGd));
                  const maxGd = Math.max(2, ...trendPoints.map((p) => p.cumGd));
                  const span = Math.max(1, maxGd - minGd);
                  const xOf = (i: number) => 42 + (i / (trendPoints.length - 1)) * 395;
                  const yOf = (v: number) => 190 - ((v - minGd) / span) * 160;
                  const zeroY = yOf(0);
                  const pathD = trendPoints
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.cumGd).toFixed(1)}`)
                    .join(' ');
                  return (
                    <>
                      <line x1="42" y1={zeroY} x2="437" y2={zeroY} stroke="#475569" strokeDasharray="4 4" strokeWidth="1" />
                      <text x="34" y={zeroY + 4} textAnchor="end" fill="#64748b" fontSize="10">0</text>
                      <text x="34" y={yOf(maxGd) + 4} textAnchor="end" fill="#10b981" fontSize="10">
                        +{maxGd}
                      </text>
                      <text x="34" y={yOf(minGd) + 4} textAnchor="end" fill="#fb7185" fontSize="10">
                        {minGd}
                      </text>
                      <path d={pathD} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinejoin="round" />
                      {trendPoints.map((p, i) => {
                        const color = p.result === 'V' ? '#10b981' : p.result === 'E' ? '#fbbf24' : '#fb7185';
                        return (
                          <circle
                            key={i}
                            cx={xOf(i)}
                            cy={yOf(p.cumGd)}
                            r={4}
                            fill={color}
                            stroke="#0b1220"
                            strokeWidth={1.2}
                          />
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
              <div className="flex flex-wrap items-center gap-1.5">
                {trendPoints.map((p, i) => (
                  <span
                    key={i}
                    title={`${p.label}: ${p.score}`}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-bold ${
                      p.result === 'V'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : p.result === 'E'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {p.result}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: xG vs Gols + Squad Balance & Top Ratings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-lg font-bold text-white">Finalizadores: Gols vs xG</h3>
          </div>
          {finishers.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">
              Ainda não há finalizações registradas para o seu elenco nesta temporada.
            </div>
          ) : (
            <div className="space-y-3">
              {finishers.map((p) => {
                const diff = p.stats.goals - p.stats.xg;
                return (
                  <button
                    key={p.id}
                    onClick={() => onSelectPlayer?.(p.id)}
                    className="w-full text-left space-y-1.5 hover:bg-[#152238]/60 p-2 rounded transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <PlayerFace
                          playerId={p.id}
                          name={p.name}
                          size={22}
                          primaryColor={userClub.primaryColor}
                          secondaryColor={userClub.secondaryColor}
                          age={p.age}
                          nationality={p.nationality}
                        />
                        <span className="font-medium text-white truncate">{p.name}</span>
                      </span>
                      <span className="font-mono-num text-[11px] shrink-0">
                        <strong className="text-emerald-400">{p.stats.goals} G</strong>
                        <span className="text-slate-500"> · </span>
                        <span className="text-sky-300">{p.stats.xg.toFixed(1)} xG</span>
                        <span className={`ml-2 font-semibold ${diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ({diff >= 0 ? '+' : ''}
                          {diff.toFixed(1)})
                        </span>
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.min(100, (p.stats.goals / maxBarXg) * 100)}%` }}
                        />
                      </div>
                      <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-400/80 rounded-full"
                          style={{ width: `${Math.min(100, (p.stats.xg / maxBarXg) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <h3 className="font-display text-lg font-bold text-white">Equilíbrio do Elenco & Destaques</h3>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            {([
              ['Goleiros', squadProfile.gk, 'text-amber-300'],
              ['Defesa', squadProfile.def, 'text-sky-300'],
              ['Meio', squadProfile.mid, 'text-emerald-300'],
              ['Ataque', squadProfile.att, 'text-rose-300'],
            ] as const).map(([label, count, color]) => (
              <div key={label} className="bg-[#0b1220] border border-slate-800 rounded-md py-3">
                <div className={`font-mono-num text-xl font-bold ${color}`}>{count}</div>
                <div className="text-[11px] text-slate-400">{label}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-300 mb-2">Melhores Notas Médias</div>
            {squadProfile.rated.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                As notas médias aparecerão após os primeiros jogos.
              </div>
            ) : (
              squadProfile.rated.map(({ p, avg }) => (
                <button
                  key={p.id}
                  onClick={() => onSelectPlayer?.(p.id)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded bg-[#0b1220] hover:bg-[#152238] border border-slate-800 text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayerFace
                      playerId={p.id}
                      name={p.name}
                      size={22}
                      primaryColor={userClub.primaryColor}
                      secondaryColor={userClub.secondaryColor}
                      age={p.age}
                      nationality={p.nationality}
                    />
                    <span className={`font-mono-num text-[11px] font-bold ${getPositionColorClass(p.position)}`}>
                      {p.position}
                    </span>
                    <span className="text-slate-200 truncate">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11px] text-slate-500">{p.stats.apps} jogos</span>
                    <span className="font-mono-num font-bold text-emerald-400">{avg.toFixed(2)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
