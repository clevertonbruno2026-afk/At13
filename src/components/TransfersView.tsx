import React, { useMemo, useState } from 'react';
import { LEAGUES } from '../data/clubs';
import { LeagueId, Player, PositionGroup, SaveState } from '../types/fm';
import {
  formatDatePt,
  formatMoney,
  getOverallColorClass,
  getPositionColorClass,
  getPositionGroup,
} from '../engine/attributes';
import { getPlayerReleaseClause } from '../engine/season';
import { ClubCrest } from './ClubCrest';
import { PlayerFace } from './PlayerFace';
import { ArrowUpDown, Search, Star, X } from 'lucide-react';

interface TransfersViewProps {
  state: SaveState;
  onSelectPlayer: (player: Player) => void;
  onToggleShortlist: (playerId: string) => void;
  onCompleteSigning: (
    playerId: string,
    fee: number,
    weeklySalary: number,
    years: number,
    dealType?: 'compra' | 'emprestimo',
    extras?: { buyOptionFee?: number; agentFee?: number; sellOnPercent?: number }
  ) => void;
  initialOfferPlayer?: Player | null;
  onClearInitialOffer?: () => void;
  onOpenClub?: (clubId: string) => void;
}

type SubTab = 'mercado' | 'venda' | 'livres' | 'expirando' | 'observacao' | 'historico';
type SortKey = 'overall' | 'potential' | 'age' | 'marketValue' | 'salary';

export const TransfersView: React.FC<TransfersViewProps> = ({
  state,
  onSelectPlayer,
  onToggleShortlist,
  onCompleteSigning,
  initialOfferPlayer,
  onClearInitialOffer,
  onOpenClub,
}) => {
  const userClub = state.clubs[state.manager.clubId];
  const currentWeeklyWages = Object.values(state.players)
    .filter((p) => p.clubId === userClub.id)
    .reduce((s, p) => s + p.salary, 0);
  const wageHeadroom = userClub.wageBudget - currentWeeklyWages;

  const [subTab, setSubTab] = useState<SubTab>('mercado');
  const [query, setQuery] = useState('');
  const [leagueFilter, setLeagueFilter] = useState<'ALL' | LeagueId>('ALL');
  const [posFilter, setPosFilter] = useState<'ALL' | PositionGroup>('ALL');
  const [maxAge, setMaxAge] = useState<number>(42);
  const [maxBudgetOnly, setMaxBudgetOnly] = useState(false);
  const [withinWageOnly, setWithinWageOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('overall');
  const [sortAsc, setSortAsc] = useState(false);

  // Negotiation modal state
  const [offerPlayer, setOfferPlayer] = useState<Player | null>(initialOfferPlayer || null);
  const [bidFee, setBidFee] = useState<number>(0);
  const [bidStage, setBidStage] = useState<'club' | 'contract' | 'rejected' | 'done'>('club');
  const [stageMessage, setStageMessage] = useState<string>('');
  const [offerSalary, setOfferSalary] = useState<number>(0);
  const [offerYears, setOfferYears] = useState<number>(4);
  const [dealType, setDealType] = useState<'compra' | 'emprestimo'>('compra');
  const [includeBuyOption, setIncludeBuyOption] = useState<boolean>(true);
  const [sellOnPercent, setSellOnPercent] = useState<number>(0);

  const openNegotiation = (p: Player) => {
    setOfferPlayer(p);
    setDealType('compra');
    setIncludeBuyOption(true);
    setSellOnPercent(0);
    const isFree = p.clubId === 'free_agent';
    const feeStep = p.marketValue >= 10_000_000 ? 500_000 : p.marketValue >= 1_000_000 ? 100_000 : 25_000;
    setBidFee(isFree ? 0 : Math.round((p.marketValue * 1.05) / feeStep) * feeStep);
    setOfferSalary(Math.round((p.salary * 1.1) / 500) * 500);
    setOfferYears(4);
    setBidStage(isFree ? 'contract' : 'club');
    setStageMessage(
      isFree
        ? `${p.name} está livre no mercado! Negocie diretamente o salário e tempo de contrato.`
        : ''
    );
  };

  React.useEffect(() => {
    if (initialOfferPlayer) {
      openNegotiation(initialOfferPlayer);
      onClearInitialOffer?.();
    }
  }, [initialOfferPlayer]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'age' || key === 'marketValue' || key === 'salary');
    }
  };

  const activeLeagues = useMemo(() => {
    const present = new Set(Object.values(state.clubs).map((c) => c.leagueId));
    return (Object.keys(LEAGUES) as LeagueId[]).filter((lid) => present.has(lid));
  }, [state.clubs]);

  const playersList = useMemo(() => {
    const all = Object.values(state.players).filter((p) => p.clubId !== userClub.id);
    const filtered = all.filter((p) => {
      if (subTab === 'venda' && !p.transferListed) return false;
      if (subTab === 'livres' && p.clubId !== 'free_agent') return false;
      if (subTab === 'expirando' && (p.clubId === 'free_agent' || p.contractUntil > state.seasonYear)) return false;
      if (subTab === 'observacao' && !state.shortlist.includes(p.id)) return false;
      if (subTab === 'mercado' && p.clubId === 'free_agent') return false;
      if (maxBudgetOnly && p.clubId !== 'free_agent' && p.marketValue > userClub.transferBudget) return false;
      if (subTab === 'livres' && withinWageOnly && p.salary > Math.max(0, wageHeadroom)) return false;
      if (leagueFilter !== 'ALL' && subTab !== 'livres') {
        const c = state.clubs[p.clubId];
        if (!c || c.leagueId !== leagueFilter) return false;
      }
      if (posFilter !== 'ALL' && getPositionGroup(p.position) !== posFilter) return false;
      if (p.age > maxAge) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const cname = state.clubs[p.clubId]?.shortName.toLowerCase() || '';
        return (
          p.name.toLowerCase().includes(q) ||
          cname.includes(q) ||
          p.nationality.toLowerCase().includes(q)
        );
      }
      return true;
    });
    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'overall') cmp = a.overall - b.overall;
      else if (sortKey === 'potential') cmp = a.potential - b.potential;
      else if (sortKey === 'age') cmp = a.age - b.age;
      else if (sortKey === 'marketValue') cmp = a.marketValue - b.marketValue;
      else if (sortKey === 'salary') cmp = a.salary - b.salary;
      return sortAsc ? cmp : -cmp;
    });
    return filtered.slice(0, 100);
  }, [
    state.players,
    state.clubs,
    state.shortlist,
    state.seasonYear,
    userClub.id,
    userClub.transferBudget,
    subTab,
    leagueFilter,
    posFilter,
    maxAge,
    maxBudgetOnly,
    withinWageOnly,
    wageHeadroom,
    query,
    sortKey,
    sortAsc,
  ]);

  const handleSubmitClubBid = () => {
    if (!offerPlayer) return;
    if (offerPlayer.loan) {
      setStageMessage(`${offerPlayer.name} está emprestado a outro clube e não pode ser negociado diretamente agora.`);
      return;
    }
    if (bidFee > userClub.transferBudget) {
      setStageMessage(`Verba insuficiente. Orçamento disponível: ${formatMoney(userClub.transferBudget)}.`);
      return;
    }
    const sellingClub = state.clubs[offerPlayer.clubId];
    if (sellingClub) {
      const sellerSquadCount = Object.values(state.players).filter((p) => p.clubId === sellingClub.id).length;
      if (sellerSquadCount <= 14) {
        setStageMessage(`${sellingClub.shortName} recusou abrir conversa: o clube tem apenas ${sellerSquadCount} atletas disponíveis no elenco.`);
        return;
      }
    }
    if (offerPlayer.overall >= userClub.reputation + 16 && !offerPlayer.transferListed) {
      setStageMessage(
        `${offerPlayer.name} (OVR ${offerPlayer.overall}) não tem interesse em descer de nível esportivo para o ${userClub.shortName} neste momento.`
      );
      return;
    }
    const releaseClause = getPlayerReleaseClause(offerPlayer);
    const clauseTriggered = dealType === 'compra' && releaseClause > 0 && bidFee >= releaseClause;
    const expiringDiscount = offerPlayer.contractUntil <= state.seasonYear ? 0.65 : 1;
    const sellOnDiscount = dealType === 'compra' ? Math.max(0.84, 1 - sellOnPercent * 0.006) : 1;
    const baseRequired =
      dealType === 'emprestimo'
        ? offerPlayer.marketValue * 0.11
        : offerPlayer.marketValue *
          expiringDiscount *
          sellOnDiscount *
          (offerPlayer.potential >= 89 && offerPlayer.age <= 22 ? 1.32 : 0.96);

    if (clauseTriggered || bidFee >= baseRequired) {
      setBidStage('contract');
      setOfferYears(dealType === 'emprestimo' ? 1 : offerYears);
      setStageMessage(
        clauseTriggered
          ? `Multa rescisória de ${formatMoney(releaseClause)} atingida! O ${sellingClub?.shortName || 'clube'} é obrigado a liberar. Acerte o contrato com ${offerPlayer.name}.`
          : dealType === 'emprestimo'
          ? `${sellingClub?.shortName || 'O clube'} aceitou o empréstimo de 1 temporada por ${formatMoney(bidFee)}! Acerte o salário de ${offerPlayer.name}.`
          : `${sellingClub?.shortName || 'O clube'} aceitou sua oferta de ${formatMoney(bidFee)}${sellOnPercent > 0 ? ` + ${sellOnPercent}% futura venda` : ''}! Agora acerte o contrato com ${offerPlayer.name}.`
      );
    } else {
      const step = baseRequired >= 10_000_000 ? 100_000 : 25_000;
      const counter = Math.round((baseRequired * 1.06) / step) * step;
      setBidStage('rejected');
      setStageMessage(
        dealType === 'emprestimo'
          ? `${sellingClub?.shortName || 'O clube'} recusou a taxa de empréstimo. Eles pedem ${formatMoney(counter)} para ceder ${offerPlayer.name}.`
          : `${sellingClub?.shortName || 'O clube'} recusou ${formatMoney(bidFee)}. Eles exigem cerca de ${formatMoney(counter)} para liberar ${offerPlayer.name}.`
      );
      setBidFee(counter);
    }
  };

  const handleSubmitContract = () => {
    if (!offerPlayer) return;
    if (offerPlayer.loan) {
      setStageMessage(`${offerPlayer.name} está emprestado e não pode concluir esta assinatura.`);
      return;
    }
    if (offerSalary > wageHeadroom) {
      setStageMessage(
        `A diretoria bloqueou a assinatura: salário excede a folha livre (${formatMoney(Math.max(0, wageHeadroom))}/sem). Ajuste o orçamento na aba Finanças ou reduza o salário.`
      );
      return;
    }
    const minSal = offerPlayer.salary * 0.95;
    if (offerSalary < minSal) {
      setStageMessage(
        `${offerPlayer.name} recusou a proposta salarial. Ele espera ao menos ${formatMoney(minSal)}/sem.`
      );
      return;
    }
    const isFree = offerPlayer.clubId === 'free_agent';
    const agentFee = Math.round(
      ((isFree ? offerSalary * 8 : bidFee * 0.06) + offerSalary * 2) / 500
    ) * 500;
    const totalCashNeeded = (isFree ? 0 : bidFee) + agentFee;
    if (userClub.balance < totalCashNeeded) {
      setStageMessage(
        `Saldo insuficiente para cobrir taxa e comissão do empresário (${formatMoney(totalCashNeeded)} necessário; caixa atual: ${formatMoney(userClub.balance)}).`
      );
      return;
    }
    const buyOptionFee =
      dealType === 'emprestimo' && includeBuyOption && !isFree
        ? Math.round((offerPlayer.marketValue * 0.95) / 50_000) * 50_000
        : undefined;
    onCompleteSigning(
      offerPlayer.id,
      isFree ? 0 : bidFee,
      offerSalary,
      dealType === 'emprestimo' ? 1 : offerYears,
      isFree ? 'compra' : dealType,
      {
        buyOptionFee,
        agentFee,
        sellOnPercent: dealType === 'compra' && !isFree && sellOnPercent > 0 ? sellOnPercent : undefined,
      }
    );
    setBidStage('done');
    setStageMessage(
      dealType === 'emprestimo'
        ? `${offerPlayer.name} assinou empréstimo de 1 temporada e já está no seu elenco!`
        : `${offerPlayer.name} assinou contrato por ${offerYears} ${offerYears === 1 ? 'ano' : 'anos'} e já está no seu elenco!`
    );
  };

  const thSort = (label: string, key: SortKey) => (
    <button
      onClick={() => handleSort(key)}
      className="inline-flex items-center gap-1 hover:text-white transition-colors justify-end w-full cursor-pointer"
    >
      <span>{label}</span>
      <ArrowUpDown className={`w-3 h-3 ${sortKey === key ? 'text-emerald-400' : 'text-slate-600'}`} />
    </button>
  );

  const feeStep = offerPlayer
    ? offerPlayer.marketValue >= 10_000_000
      ? 500_000
      : offerPlayer.marketValue >= 1_000_000
      ? 100_000
      : 25_000
    : 100_000;

  return (
    <div className="space-y-5">
      {/* Sub-navigation & budget strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#0e1625] border border-slate-800 rounded-md overflow-x-auto">
          {([
            ['mercado', 'Mercado Global'],
            ['venda', 'À Venda'],
            ['livres', 'Agentes Livres'],
            ['expirando', 'Fim de Contrato'],
            ['observacao', `Observação (${state.shortlist.length})`],
            ['historico', `Histórico (${state.transfers.length})`],
          ] as [SubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-5 text-xs text-slate-400">
          <span>
            Transferências:{' '}
            <span className="font-mono-num text-emerald-400 font-semibold">
              {formatMoney(userClub.transferBudget)}
            </span>
          </span>
          <span>
            Folha livre:{' '}
            <span className={`font-mono-num font-semibold ${wageHeadroom >= 0 ? 'text-slate-200' : 'text-rose-400'}`}>
              {formatMoney(wageHeadroom)}/sem
            </span>
          </span>
        </div>
      </div>

      {subTab !== 'historico' ? (
        <>
          {/* Filter bar */}
          <div className="flex flex-wrap items-center gap-3 bg-[#0e1625] border border-slate-800 rounded-lg p-3.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome, clube ou nacionalidade..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#080d17] border border-slate-700 rounded text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {(subTab === 'mercado' || subTab === 'expirando' || subTab === 'observacao') && (
              <select
                value={leagueFilter}
                onChange={(e) => setLeagueFilter(e.target.value as 'ALL' | LeagueId)}
                className="px-3 py-1.5 bg-[#080d17] border border-slate-700 rounded text-xs text-slate-200"
              >
                <option value="ALL">Todas as Ligas</option>
                {activeLeagues.map((lid) => (
                  <option key={lid} value={lid}>
                    {LEAGUES[lid].country === 'Brasil'
                      ? LEAGUES[lid].name
                      : `${LEAGUES[lid].country} — ${LEAGUES[lid].name}`}
                  </option>
                ))}
              </select>
            )}

            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value as 'ALL' | PositionGroup)}
              className="px-3 py-1.5 bg-[#080d17] border border-slate-700 rounded text-xs text-slate-200"
            >
              <option value="ALL">Todas as Posições</option>
              <option value="GK">Goleiros</option>
              <option value="DEF">Defensores</option>
              <option value="MID">Meio-Campistas</option>
              <option value="ATT">Atacantes</option>
            </select>

            <select
              value={maxAge}
              onChange={(e) => setMaxAge(Number(e.target.value))}
              className="px-3 py-1.5 bg-[#080d17] border border-slate-700 rounded text-xs text-slate-200"
            >
              <option value={42}>Qualquer Idade</option>
              <option value={21}>Até 21 anos (Joias)</option>
              <option value={25}>Até 25 anos</option>
              <option value={29}>Até 29 anos</option>
            </select>

            {subTab !== 'livres' ? (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={maxBudgetOnly}
                  onChange={(e) => setMaxBudgetOnly(e.target.checked)}
                  className="accent-emerald-500 cursor-pointer"
                />
                Dentro da verba
              </label>
            ) : (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={withinWageOnly}
                  onChange={(e) => setWithinWageOnly(e.target.checked)}
                  className="accent-emerald-500 cursor-pointer"
                />
                Dentro do teto salarial
              </label>
            )}
          </div>

          {/* Market table */}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-x-auto">
            {playersList.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Nenhum jogador encontrado com esses filtros.
              </div>
            ) : (
              <table className="w-full text-xs whitespace-nowrap">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]">
                    <th className="py-3 pl-4 text-left font-medium">Pos</th>
                    <th className="py-3 px-2 text-left font-medium">Jogador</th>
                    <th className="py-3 px-2 text-left font-medium">Clube</th>
                    <th className="py-3 px-2 text-right font-medium">{thSort('Idade', 'age')}</th>
                    <th className="py-3 px-2 text-right font-medium">{thSort('OVR', 'overall')}</th>
                    <th className="py-3 px-2 text-right font-medium">{thSort('POT', 'potential')}</th>
                    <th className="py-3 px-2 text-right font-medium">{thSort('Valor Est.', 'marketValue')}</th>
                    <th className="py-3 px-2 text-right font-medium">{thSort('Salário/s', 'salary')}</th>
                    <th className="py-3 pl-2 pr-4 text-right font-medium">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {playersList.map((p) => {
                    const c = state.clubs[p.clubId];
                    const starred = state.shortlist.includes(p.id);
                    const expiring = p.clubId !== 'free_agent' && p.contractUntil <= state.seasonYear;
                    return (
                      <tr key={p.id} className="hover:bg-[#152238] transition-colors">
                        <td className={`py-2.5 pl-4 font-mono-num font-bold ${getPositionColorClass(p.position)}`}>
                          {p.position}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2.5">
                            <PlayerFace
                              playerId={p.id}
                              name={p.name}
                              size={28}
                              primaryColor={c?.primaryColor}
                              secondaryColor={c?.secondaryColor}
                              age={p.age}
                              nationality={p.nationality}
                            />
                            <div className="min-w-0">
                              <button
                                onClick={() => onSelectPlayer(p)}
                                className="font-medium text-slate-100 hover:text-emerald-300 text-left cursor-pointer"
                              >
                                {p.name}
                              </button>
                              <div className="text-[11px] text-slate-500">
                                {p.nationality}
                                {p.clubId !== 'free_agent' && (
                                  <span className={expiring ? 'text-amber-400' : 'text-slate-500'}>
                                    {' '}· {expiring ? `Expira Jun/${p.contractUntil}` : `Até Jun/${p.contractUntil}`}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          {c ? (
                            onOpenClub ? (
                              <button
                                type="button"
                                onClick={() => onOpenClub(c.id)}
                                title={`Ver informações de ${c.name}`}
                                className="flex items-center gap-2 group cursor-pointer text-left"
                              >
                                <ClubCrest
                                  clubId={c.id}
                                  size={18}
                                  primaryColor={c.primaryColor}
                                  secondaryColor={c.secondaryColor}
                                  accentColor={c.accentColor}
                                  abbr={c.abbr}
                                  pattern={c.crestPattern}
                                />
                                <span className="text-slate-300 group-hover:text-emerald-300 group-hover:underline transition-colors">
                                  {c.shortName}
                                </span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-2">
                                <ClubCrest
                                  clubId={c.id}
                                  size={18}
                                  primaryColor={c.primaryColor}
                                  secondaryColor={c.secondaryColor}
                                  accentColor={c.accentColor}
                                  abbr={c.abbr}
                                  pattern={c.crestPattern}
                                />
                                <span className="text-slate-300">{c.shortName}</span>
                              </div>
                            )
                          ) : (
                            <span className="text-emerald-400">Sem Clube</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{p.age}</td>
                        <td className={`py-2.5 px-2 text-right font-mono-num font-bold ${getOverallColorClass(p.overall)}`}>
                          {p.overall}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-amber-300/90">{p.potential}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-emerald-400">
                          {p.clubId === 'free_agent' ? 'Livre' : formatMoney(p.marketValue)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">
                          {formatMoney(p.salary)}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => onToggleShortlist(p.id)}
                              className="p-1.5 rounded hover:bg-slate-800 cursor-pointer"
                              title="Observar"
                            >
                              <Star className={`w-3.5 h-3.5 ${starred ? 'text-amber-400 fill-amber-400' : 'text-slate-500'}`} />
                            </button>
                            <button
                              onClick={() => openNegotiation(p)}
                              className="px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-300 hover:text-white text-[11px] font-medium rounded transition-colors cursor-pointer"
                            >
                              {p.clubId === 'free_agent' ? 'Contratar' : 'Proposta'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {(() => {
            const spent = state.transfers
              .filter((t) => t.toClubId === userClub.id)
              .reduce((s, t) => s + t.fee, 0);
            const earned = state.transfers
              .filter((t) => t.fromClubId === userClub.id)
              .reduce((s, t) => s + t.fee, 0);
            const net = earned - spent;
            const moves = state.transfers.filter(
              (t) => t.toClubId === userClub.id || t.fromClubId === userClub.id
            ).length;
            return (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
                  <div className="text-[11px] text-slate-400">Investido</div>
                  <div className="font-mono-num text-lg font-bold text-rose-400 mt-0.5">
                    {formatMoney(spent)}
                  </div>
                </div>
                <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
                  <div className="text-[11px] text-slate-400">Arrecadado</div>
                  <div className="font-mono-num text-lg font-bold text-emerald-400 mt-0.5">
                    {formatMoney(earned)}
                  </div>
                </div>
                <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
                  <div className="text-[11px] text-slate-400">Saldo da Janela</div>
                  <div className={`font-mono-num text-lg font-bold mt-0.5 ${net >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {net >= 0 ? '+' : ''}{formatMoney(net)}
                  </div>
                </div>
                <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-4">
                  <div className="text-[11px] text-slate-400">Movimentações do Clube</div>
                  <div className="font-mono-num text-lg font-bold text-white mt-0.5">{moves}</div>
                </div>
              </div>
            );
          })()}
          <div className="bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
            {state.transfers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Nenhuma transferência concluída nesta temporada ainda.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-800 bg-[#0b1220]">
                    <th className="py-3 pl-4 text-left font-medium">Data</th>
                    <th className="py-3 px-2 text-left font-medium">Jogador</th>
                    <th className="py-3 px-2 text-left font-medium">Origem</th>
                    <th className="py-3 px-2 text-left font-medium">Destino</th>
                    <th className="py-3 pr-4 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {state.transfers.map((tr) => {
                    const tp = state.players[tr.playerId];
                    const tc = state.clubs[tr.toClubId];
                    return (
                    <tr key={tr.id}>
                      <td className="py-2.5 pl-4 font-mono-num text-slate-400">{formatDatePt(tr.date)}</td>
                      <td className="py-2.5 px-2 text-white font-medium">
                        <div className="flex items-center gap-2">
                          <PlayerFace
                            playerId={tr.playerId}
                            name={tr.playerName}
                            size={22}
                            primaryColor={tc?.primaryColor}
                            secondaryColor={tc?.secondaryColor}
                            age={tp?.age}
                            nationality={tp?.nationality}
                          />
                          <span>{tr.playerName}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-slate-300">
                        {tr.fromClubId === 'free_agent' ? (
                          'Sem Clube'
                        ) : onOpenClub && state.clubs[tr.fromClubId] ? (
                          <button
                            type="button"
                            onClick={() => onOpenClub(tr.fromClubId)}
                            className="inline-flex items-center gap-1.5 hover:text-emerald-300 hover:underline cursor-pointer"
                          >
                            <ClubCrest
                              clubId={tr.fromClubId}
                              size={16}
                              primaryColor={state.clubs[tr.fromClubId]?.primaryColor}
                              secondaryColor={state.clubs[tr.fromClubId]?.secondaryColor}
                              accentColor={state.clubs[tr.fromClubId]?.accentColor}
                              abbr={state.clubs[tr.fromClubId]?.abbr}
                              pattern={state.clubs[tr.fromClubId]?.crestPattern}
                            />
                            <span>{state.clubs[tr.fromClubId]?.shortName}</span>
                          </button>
                        ) : (
                          state.clubs[tr.fromClubId]?.shortName
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-emerald-400">
                        {onOpenClub && state.clubs[tr.toClubId] ? (
                          <button
                            type="button"
                            onClick={() => onOpenClub(tr.toClubId)}
                            className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                          >
                            <ClubCrest
                              clubId={tr.toClubId}
                              size={16}
                              primaryColor={state.clubs[tr.toClubId]?.primaryColor}
                              secondaryColor={state.clubs[tr.toClubId]?.secondaryColor}
                              accentColor={state.clubs[tr.toClubId]?.accentColor}
                              abbr={state.clubs[tr.toClubId]?.abbr}
                              pattern={state.clubs[tr.toClubId]?.crestPattern}
                            />
                            <span>{state.clubs[tr.toClubId]?.shortName}</span>
                          </button>
                        ) : (
                          state.clubs[tr.toClubId]?.shortName
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono-num text-white">
                        {tr.fee === 0 ? 'Livre' : formatMoney(tr.fee)}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Negotiation Modal */}
      {offerPlayer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOfferPlayer(null)}
        >
          <div
            className="w-full max-w-md bg-[#0e1625] border border-slate-700 rounded-lg p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerFace
                  playerId={offerPlayer.id}
                  name={offerPlayer.name}
                  size={44}
                  primaryColor={state.clubs[offerPlayer.clubId]?.primaryColor}
                  secondaryColor={state.clubs[offerPlayer.clubId]?.secondaryColor}
                  age={offerPlayer.age}
                  nationality={offerPlayer.nationality}
                />
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 truncate">
                    Negociação · {offerPlayer.clubId === 'free_agent' ? 'Agente Livre' : state.clubs[offerPlayer.clubId]?.name}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5 truncate">
                    {offerPlayer.name}
                  </h3>
                  <div className="text-xs text-slate-400 mt-1">
                    {offerPlayer.position} · {offerPlayer.age} anos · OVR {offerPlayer.overall} · Valor est.{' '}
                    <span className="font-mono-num text-emerald-400">{formatMoney(offerPlayer.marketValue)}</span>
                    {offerPlayer.clubId !== 'free_agent' && (
                      <>
                        {' '}· Multa{' '}
                        <span className="font-mono-num text-amber-300">{formatMoney(getPlayerReleaseClause(offerPlayer))}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setOfferPlayer(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {stageMessage && (
              <div
                className={`p-3 rounded-md text-xs leading-relaxed ${
                  bidStage === 'rejected'
                    ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    : 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/30'
                }`}
              >
                {stageMessage}
              </div>
            )}

            {(bidStage === 'club' || bidStage === 'rejected') && (
              <div className="space-y-4">
                {offerPlayer.clubId !== 'free_agent' && (
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#080d17] border border-slate-800 rounded-md">
                    <button
                      onClick={() => {
                        setDealType('compra');
                        setBidFee(Math.round((offerPlayer.marketValue * 1.05) / feeStep) * feeStep);
                        setBidStage('club');
                        setStageMessage('');
                      }}
                      className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                        dealType === 'compra' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Compra Definitiva
                    </button>
                    <button
                      onClick={() => {
                        const loanStep = offerPlayer.marketValue >= 10_000_000 ? 100_000 : 25_000;
                        setDealType('emprestimo');
                        setBidFee(Math.max(25_000, Math.round((offerPlayer.marketValue * 0.12) / loanStep) * loanStep));
                        setBidStage('club');
                        setStageMessage('');
                      }}
                      className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                        dealType === 'emprestimo' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Empréstimo (1 ano)
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    {dealType === 'emprestimo'
                      ? `Taxa de Empréstimo (${formatMoney(bidFee)})`
                      : `Valor da Proposta ao Clube (${formatMoney(bidFee)})`}
                  </label>
                  <input
                    type="range"
                    min={
                      dealType === 'emprestimo'
                        ? 0
                        : Math.max(0, Math.round((offerPlayer.marketValue * 0.4) / feeStep) * feeStep)
                    }
                    max={
                      dealType === 'emprestimo'
                        ? Math.max(250_000, Math.round((offerPlayer.marketValue * 0.35) / 25_000) * 25_000)
                        : Math.max(offerPlayer.marketValue * 2, feeStep * 20)
                    }
                    step={dealType === 'emprestimo' ? 25_000 : feeStep}
                    value={bidFee}
                    onChange={(e) => setBidFee(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono-num mt-1">
                    <span>Verba: {formatMoney(userClub.transferBudget)}</span>
                    <span>
                      {dealType === 'emprestimo'
                        ? 'Sugerido: ~12% do valor'
                        : offerPlayer.contractUntil <= state.seasonYear
                        ? 'Desconto fim de contrato'
                        : `Valor est.: ${formatMoney(offerPlayer.marketValue)}`}
                    </span>
                  </div>
                </div>
                {dealType === 'compra' && offerPlayer.clubId !== 'free_agent' && (
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                      <span>Cláusula de futura venda (% ao clube vendedor)</span>
                      {sellOnPercent > 0 && (
                        <span className="font-mono-num text-[11px] text-emerald-400">
                          -{Math.round(sellOnPercent * 0.6)}% na pedida
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          onClick={() => setSellOnPercent(pct)}
                          className={`py-1.5 text-xs font-mono-num rounded border cursor-pointer transition-colors ${
                            sellOnPercent === pct
                              ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                              : 'bg-[#080d17] border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  onClick={handleSubmitClubBid}
                  className={`w-full py-2.5 text-white text-xs font-semibold rounded-md cursor-pointer ${
                    dealType === 'emprestimo'
                      ? 'bg-sky-600 hover:bg-sky-500'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {dealType === 'emprestimo' ? 'Enviar Proposta de Empréstimo' : 'Enviar Proposta Oficial'}
                </button>
              </div>
            )}

            {bidStage === 'contract' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    Salário Semanal ({formatMoney(offerSalary)}/sem)
                  </label>
                  <input
                    type="range"
                    min={Math.max(500, Math.round((offerPlayer.salary * 0.7) / 500) * 500)}
                    max={Math.max(2000, Math.round((offerPlayer.salary * 2.0) / 500) * 500)}
                    step={500}
                    value={offerSalary}
                    onChange={(e) => setOfferSalary(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                  <div className="text-[11px] text-slate-500 font-mono-num mt-1">
                    Folha disponível após contratação:{' '}
                    <span className={wageHeadroom - offerSalary >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {formatMoney(wageHeadroom - offerSalary)}/sem
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    {dealType === 'emprestimo'
                      ? 'Duração do Empréstimo: 1 temporada (fixo)'
                      : `Duração do Contrato: ${offerYears} anos`}
                  </label>
                  {dealType === 'emprestimo' ? (
                    <div className="space-y-2">
                      <div className="px-3 py-2 bg-sky-500/10 border border-sky-500/30 rounded text-[11px] text-sky-300">
                        Acordo de empréstimo válido por 1 ano com retorno automático ao fim da temporada.
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeBuyOption}
                          onChange={(e) => setIncludeBuyOption(e.target.checked)}
                          className="accent-emerald-500"
                        />
                        <span>
                          Incluir opção de compra ({formatMoney(Math.round((offerPlayer.marketValue * 0.95) / 50_000) * 50_000)})
                        </span>
                      </label>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {[2, 3, 4, 5].map((y) => (
                        <button
                          key={y}
                          onClick={() => setOfferYears(y)}
                          className={`py-1.5 text-xs font-medium rounded border cursor-pointer ${
                            offerYears === y
                              ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                              : 'bg-[#080d17] border-slate-700 text-slate-400'
                          }`}
                        >
                          {y} anos
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="px-3 py-2 bg-[#080d17] border border-slate-800 rounded text-[11px] text-slate-400 flex items-center justify-between gap-2">
                  <span>Comissão do empresário (est.)</span>
                  <span className="font-mono-num text-amber-300">
                    {formatMoney(
                      Math.round(
                        (((offerPlayer.clubId === 'free_agent' ? offerSalary * 8 : bidFee * 0.06) + offerSalary * 2) / 500)
                      ) * 500
                    )}
                  </span>
                </div>
                <button
                  onClick={handleSubmitContract}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md cursor-pointer"
                >
                  {dealType === 'emprestimo' ? 'Assinar Contrato de Empréstimo' : 'Assinar Contrato Definitivo'}
                </button>
              </div>
            )}

            {bidStage === 'done' && (
              <button
                onClick={() => setOfferPlayer(null)}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Concluir
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
