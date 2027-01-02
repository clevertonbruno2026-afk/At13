import React, { useEffect, useMemo, useState } from 'react';
import {
  ActiveTab,
  InboxCategory,
  InboxMessage,
  NewsSubscriptionsState,
  SaveState,
} from '../types/fm';
import { formatDatePt, formatMoney } from '../engine/attributes';
import { ensureNewsSubscriptions } from '../engine/season';
import { getJournalistByName } from '../engine/journalism';
import { ClubCrest } from './ClubCrest';
import { CountryFlag } from './CountryFlag';
import { PlayerFace } from './PlayerFace';
import {
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Mail,
  MailOpen,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';

interface InboxPanelProps {
  state: SaveState;
  expanded: boolean;
  onToggleExpand: () => void;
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
  onOpenPlayer?: (playerId: string) => void;
  onOpenClub?: (clubId: string) => void;
  onUpdateSubscriptions?: (next: NewsSubscriptionsState) => void;
}

type InboxFilter =
  | 'todas'
  | 'nao_lidas'
  | 'pendentes'
  | 'importantes'
  | 'assinadas'
  | InboxCategory;

const CATEGORY_META: Record<InboxCategory, { label: string; tab: ActiveTab; cta: string; tone: string }> = {
  diretoria: { label: 'Diretoria', tab: 'financas', cta: 'Ver Finanças', tone: 'text-sky-300' },
  transferencia: { label: 'Mercado', tab: 'transferencias', cta: 'Abrir Transferências', tone: 'text-emerald-300' },
  lesao: { label: 'DM', tab: 'treinamento', cta: 'Ir ao Departamento Médico', tone: 'text-rose-300' },
  olheiro: { label: 'Olheiros', tab: 'olheiros', cta: 'Abrir Olheiros', tone: 'text-violet-300' },
  imprensa: { label: 'Imprensa', tab: 'historico', cta: 'Ver Histórico', tone: 'text-amber-300' },
  contrato: { label: 'Contratos', tab: 'elenco', cta: 'Abrir Elenco', tone: 'text-amber-300' },
  base: { label: 'Base', tab: 'base', cta: 'Abrir Base Sub-20', tone: 'text-emerald-300' },
  competicao: { label: 'Jogos', tab: 'competicoes', cta: 'Ver Competições', tone: 'text-sky-300' },
};

const INBOX_FILTERS: { id: InboxFilter; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'nao_lidas', label: 'Não lidas' },
  { id: 'pendentes', label: 'Pendentes' },
  { id: 'importantes', label: 'Favoritas' },
  { id: 'assinadas', label: 'Assinadas' },
  { id: 'diretoria', label: 'Diretoria' },
  { id: 'transferencia', label: 'Mercado' },
  { id: 'lesao', label: 'DM' },
  { id: 'contrato', label: 'Contratos' },
  { id: 'base', label: 'Base' },
  { id: 'olheiro', label: 'Olheiros' },
  { id: 'imprensa', label: 'Imprensa' },
  { id: 'competicao', label: 'Jogos' },
];

const SUB_COMP_OPTIONS: { id: string; label: string }[] = [
  { id: 'brasileirao', label: 'Brasileirão' },
  { id: 'serie_b', label: 'Série B' },
  { id: 'serie_c', label: 'Série C' },
  { id: 'serie_d', label: 'Série D' },
  { id: 'copa_brasil', label: 'Copa do Brasil' },
  { id: 'libertadores', label: 'Libertadores' },
  { id: 'sul_americana', label: 'Sul-Americana' },
  { id: 'champions_league', label: 'Champions League' },
  { id: 'premier_league', label: 'Premier League' },
  { id: 'laliga', label: 'LaLiga' },
  { id: 'serie_a_ita', label: 'Serie A ITA' },
  { id: 'bundesliga', label: 'Bundesliga' },
  { id: 'ligue1', label: 'Ligue 1' },
  { id: 'copa_mundial', label: 'Mundial' },
];

function getDateGroupLabel(msgDate: string, currentDate: string): string {
  if (msgDate === currentDate) return 'Hoje';
  const cur = new Date(currentDate + 'T12:00:00').getTime();
  const d = new Date(msgDate + 'T12:00:00').getTime();
  const diffDays = Math.round((cur - d) / 86400000);
  if (diffDays === 1) return 'Ontem';
  if (diffDays > 1 && diffDays <= 7) return `Há ${diffDays} dias`;
  return formatDatePt(msgDate);
}

function getPreviewLine(body: string): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  return flat.length > 96 ? flat.slice(0, 96) + '…' : flat;
}

export const InboxPanel: React.FC<InboxPanelProps> = ({
  state,
  expanded,
  onToggleExpand,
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
  onOpenPlayer,
  onOpenClub,
  onUpdateSubscriptions,
}) => {
  const club = state.clubs[state.manager.clubId];
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('todas');
  const [query, setQuery] = useState('');
  const [selectedMsgId, setSelectedMsgId] = useState<string>(state.inbox[0]?.id || '');
  const [showSubsPanel, setShowSubsPanel] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [subClubQuery, setSubClubQuery] = useState('');
  const [subPlayerQuery, setSubPlayerQuery] = useState('');

  useEffect(() => {
    if (!confirmClear) return;
    const t = window.setTimeout(() => setConfirmClear(false), 3500);
    return () => window.clearTimeout(t);
  }, [confirmClear]);

  const subs: NewsSubscriptionsState = useMemo(() => {
    if (state.newsSubscriptions) return state.newsSubscriptions;
    return ensureNewsSubscriptions({ ...state });
  }, [state.newsSubscriptions, state.manager.clubId]);

  const totalSubsCount = subs.clubs.length + subs.players.length + subs.competitions.length;

  const clubSearchResults = useMemo(() => {
    const q = subClubQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return Object.values(state.clubs)
      .filter(
        (c) =>
          !subs.clubs.includes(c.id) &&
          (c.shortName.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [subClubQuery, state.clubs, subs.clubs]);

  const playerSearchResults = useMemo(() => {
    const q = subPlayerQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return Object.values(state.players)
      .filter((p) => !subs.players.includes(p.id) && p.name.toLowerCase().includes(q))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 5);
  }, [subPlayerQuery, state.players, subs.players]);

  const updateSubs = (patch: Partial<NewsSubscriptionsState>) => {
    if (!onUpdateSubscriptions) return;
    onUpdateSubscriptions({
      clubs: patch.clubs ?? subs.clubs,
      players: patch.players ?? subs.players,
      competitions: patch.competitions ?? subs.competitions,
      categories: patch.categories ?? subs.categories,
    });
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      todas: state.inbox.length,
      nao_lidas: 0,
      pendentes: 0,
      importantes: 0,
      assinadas: 0,
    };
    let clearable = 0;
    for (const m of state.inbox) {
      if (!m.read) map.nao_lidas++;
      if (m.action?.status === 'pending') map.pendentes++;
      if (m.important) map.importantes++;
      if (m.isSubscription) map.assinadas++;
      map[m.category] = (map[m.category] || 0) + 1;
      if (m.read && !m.important && m.action?.status !== 'pending') clearable++;
    }
    return { map, clearable };
  }, [state.inbox]);

  const filteredInbox = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.inbox.filter((m) => {
      if (inboxFilter === 'nao_lidas' && m.read) return false;
      if (inboxFilter === 'pendentes' && m.action?.status !== 'pending') return false;
      if (inboxFilter === 'importantes' && !m.important) return false;
      if (inboxFilter === 'assinadas' && !m.isSubscription) return false;
      if (
        inboxFilter !== 'todas' &&
        inboxFilter !== 'nao_lidas' &&
        inboxFilter !== 'pendentes' &&
        inboxFilter !== 'importantes' &&
        inboxFilter !== 'assinadas' &&
        m.category !== inboxFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${m.subject} ${m.from} ${m.role} ${m.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.inbox, inboxFilter, query]);

  const groupedInbox = useMemo(() => {
    const groups: { label: string; date: string; items: InboxMessage[] }[] = [];
    for (const m of filteredInbox) {
      const last = groups[groups.length - 1];
      if (last && last.date === m.date) {
        last.items.push(m);
      } else {
        groups.push({
          label: getDateGroupLabel(m.date, state.currentDate),
          date: m.date,
          items: [m],
        });
      }
    }
    return groups;
  }, [filteredInbox, state.currentDate]);

  const selectedMsg: InboxMessage | undefined =
    filteredInbox.find((m) => m.id === selectedMsgId) || filteredInbox[0];

  const handleSelectMsg = (msg: InboxMessage) => {
    setSelectedMsgId(msg.id);
    if (!msg.read) onMarkRead(msg.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!filteredInbox.length) return;
    const idx = Math.max(0, filteredInbox.findIndex((m) => m.id === selectedMsg?.id));
    if (e.key === 'ArrowDown' || e.key === 'j') {
      e.preventDefault();
      const next = filteredInbox[Math.min(filteredInbox.length - 1, idx + 1)];
      if (next) handleSelectMsg(next);
    } else if (e.key === 'ArrowUp' || e.key === 'k') {
      e.preventDefault();
      const prev = filteredInbox[Math.max(0, idx - 1)];
      if (prev) handleSelectMsg(prev);
    }
  };

  const renderEntityCard = (msg: InboxMessage) => {
    const action = msg.action;
    if (!action && (msg.relatedPlayerId || msg.relatedClubId)) {
      const player = msg.relatedPlayerId ? (state.players[msg.relatedPlayerId] || state.youthPlayers?.[msg.relatedPlayerId]) : undefined;
      const targetClub = msg.relatedClubId ? state.clubs[msg.relatedClubId] : undefined;
      if (!player && !targetClub) return null;
      const pClub = player ? state.clubs[player.clubId] : targetClub;

      return (
        <div className="mt-4 p-3 rounded-md bg-[#080d17] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {player && (
            <button
              type="button"
              onClick={() => onOpenPlayer?.(player.id)}
              className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
            >
              <PlayerFace
                playerId={player.id}
                name={player.name}
                size={44}
                primaryColor={pClub?.primaryColor}
                secondaryColor={pClub?.secondaryColor}
                age={player.age}
                nationality={player.nationality}
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
                  {player.name}
                </div>
                <div className="text-xs text-slate-400 font-mono-num flex items-center gap-1.5 flex-wrap">
                  <span>{player.position}</span>
                  <span>·</span>
                  <span>{player.age} anos</span>
                  <span>·</span>
                  <span className="text-emerald-400 font-semibold">GER {player.overall}</span>
                  <span>·</span>
                  <span>{formatMoney(player.marketValue)}</span>
                </div>
              </div>
            </button>
          )}
          {targetClub && (
            <button
              type="button"
              onClick={() => onOpenClub?.(targetClub.id)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#0e1625] border border-slate-800 hover:border-slate-600 text-xs text-slate-200 transition-colors cursor-pointer shrink-0"
              title={`Abrir perfil de ${targetClub.name}`}
            >
              <ClubCrest
                clubId={targetClub.id}
                size={22}
                primaryColor={targetClub.primaryColor}
                secondaryColor={targetClub.secondaryColor}
                accentColor={targetClub.accentColor}
                abbr={targetClub.abbr}
                pattern={targetClub.crestPattern}
              />
              <span className="font-medium">{targetClub.shortName}</span>
            </button>
          )}
        </div>
      );
    }
    if (!action) return null;

    if (action.type === 'incoming_bid' || action.type === 'contract_alert' || action.type === 'youth_intake') {
      const player = state.players[action.playerId] || state.youthPlayers?.[action.playerId];
      const buyerClub = action.type === 'incoming_bid' ? state.clubs[action.fromClubId] : undefined;
      if (!player && !buyerClub) return null;
      const pClub = player ? state.clubs[player.clubId] || club : club;

      return (
        <div className="mt-4 p-3 rounded-md bg-[#080d17] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {player && (
            <button
              type="button"
              onClick={() => onOpenPlayer?.(player.id)}
              className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
            >
              <PlayerFace
                playerId={player.id}
                name={player.name}
                size={44}
                primaryColor={pClub?.primaryColor}
                secondaryColor={pClub?.secondaryColor}
                age={player.age}
                nationality={player.nationality}
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
                  {player.name}
                </div>
                <div className="text-xs text-slate-400 font-mono-num flex items-center gap-1.5 flex-wrap">
                  <span>{player.position}</span>
                  <span>·</span>
                  <span>{player.age} anos</span>
                  <span>·</span>
                  <span className="text-emerald-400 font-semibold">GER {player.overall}</span>
                  <span>·</span>
                  <span>{formatMoney(player.marketValue)}</span>
                </div>
              </div>
            </button>
          )}
          {buyerClub && (
            <button
              type="button"
              onClick={() => onOpenClub?.(buyerClub.id)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#0e1625] border border-slate-800 hover:border-slate-600 text-xs text-slate-200 transition-colors cursor-pointer shrink-0"
              title={`Abrir perfil de ${buyerClub.name}`}
            >
              <ClubCrest
                clubId={buyerClub.id}
                size={20}
                primaryColor={buyerClub.primaryColor}
                secondaryColor={buyerClub.secondaryColor}
                accentColor={buyerClub.accentColor}
                abbr={buyerClub.abbr}
                pattern={buyerClub.crestPattern}
              />
              <span>{buyerClub.shortName}</span>
            </button>
          )}
        </div>
      );
    }

    if (action.type === 'club_offer') {
      const targetClub = state.clubs[action.clubId];
      if (!targetClub) return null;
      return (
        <button
          type="button"
          onClick={() => onOpenClub?.(targetClub.id)}
          className="mt-4 w-full p-3 rounded-md bg-[#080d17] border border-slate-800 hover:border-slate-600 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3 min-w-0">
            <ClubCrest
              clubId={targetClub.id}
              size={34}
              primaryColor={targetClub.primaryColor}
              secondaryColor={targetClub.secondaryColor}
              accentColor={targetClub.accentColor}
              abbr={targetClub.abbr}
              pattern={targetClub.crestPattern}
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-white truncate">{targetClub.name}</span>
              <span className="block text-xs text-slate-400 font-mono-num">
                {formatMoney(action.weeklySalary)}/sem · {action.years} ano(s) · Orçamento {formatMoney(action.transferBudget)}
              </span>
            </span>
          </span>
          <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      );
    }

    if (action.type === 'national_offer') {
      return (
        <div className="mt-4 p-3 rounded-md bg-[#080d17] border border-slate-800 flex items-center gap-3">
          <CountryFlag country={action.nationCode} size="md" />
          <div>
            <div className="text-sm font-semibold text-white">Seleção de {action.nationName}</div>
            <div className="text-xs text-slate-400">Convite oficial para assumir o comando técnico</div>
          </div>
        </div>
      );
    }

    return null;
  };

  const unreadCount = counts.map.nao_lidas;
  const pendingCount = counts.map.pendentes;
  const listHeightClass = expanded ? 'max-h-[560px]' : 'max-h-[480px]';
  const sectionMinHeightClass = expanded ? 'min-h-[600px]' : 'min-h-[520px]';

  return (
    <section
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      className={`bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden flex flex-col outline-none ${sectionMinHeightClass}`}
    >
      {/* Top Toolbar */}
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <h3 className="font-display text-lg font-bold text-white whitespace-nowrap shrink-0">
            Caixa de Entrada
          </h3>
          <span className="text-xs text-slate-400 font-mono-num whitespace-nowrap">
            {unreadCount} não lidas
            {pendingCount > 0 ? ` · ${pendingCount} pendente${pendingCount > 1 ? 's' : ''}` : ''}
            {` · ${state.inbox.length} total`}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar mensagem..."
              className="pl-8 pr-7 py-1.5 w-48 sm:w-56 text-xs bg-[#080d17] border border-slate-800 focus:border-emerald-500/70 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none transition-colors"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {onUpdateSubscriptions && (
            <button
              onClick={() => setShowSubsPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                showSubsPanel
                  ? 'bg-sky-600/20 border-sky-500/60 text-sky-200'
                  : 'bg-[#080d17] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              Assinaturas ({totalSubsCount})
            </button>
          )}

          {unreadCount > 0 && (
            <button
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-[#080d17] border border-slate-800 hover:border-slate-700 rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              title="Marcar todas como lidas"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Ler todas
            </button>
          )}

          {counts.clearable > 0 && (
            <button
              onClick={() => {
                if (confirmClear) {
                  onClearRead();
                  setConfirmClear(false);
                } else {
                  setConfirmClear(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                confirmClear
                  ? 'bg-rose-600/25 border-rose-500/60 text-rose-200'
                  : 'bg-[#080d17] border-slate-800 text-slate-400 hover:text-rose-300 hover:border-slate-700'
              }`}
              title="Remover mensagens lidas sem ação pendente nem estrela"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmClear ? `Confirmar (${counts.clearable})` : 'Limpar lidas'}
            </button>
          )}

          <button
            onClick={onToggleExpand}
            className="inline-flex items-center justify-center p-1.5 text-slate-400 hover:text-white bg-[#080d17] border border-slate-800 hover:border-slate-700 rounded-md cursor-pointer shrink-0 transition-colors"
            title={expanded ? 'Voltar ao modo compacto' : 'Expandir Caixa de Entrada'}
            aria-label={expanded ? 'Compactar Caixa de Entrada' : 'Expandir Caixa de Entrada'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Category Filters */}
      <div className="px-4 py-2 border-b border-slate-800 bg-[#0b1220] flex items-center gap-1 overflow-x-auto">
        {INBOX_FILTERS.map((f) => {
          const count = counts.map[f.id] || 0;
          const active = inboxFilter === f.id;
          // Hide empty secondary category tabs unless active so bar stays clean
          const isSecondary =
            f.id !== 'todas' && f.id !== 'nao_lidas' && f.id !== 'pendentes' && f.id !== 'importantes';
          if (isSecondary && count === 0 && !active) return null;
          return (
            <button
              key={f.id}
              onClick={() => setInboxFilter(f.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <span>{f.label}</span>
              {count > 0 && (
                <span
                  className={`font-mono-num text-[10px] ${
                    active
                      ? 'text-emerald-100'
                      : f.id === 'pendentes'
                      ? 'text-amber-400 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* News Subscriptions Drawer */}
      {showSubsPanel && onUpdateSubscriptions && (
        <div className="px-5 py-4 bg-[#080d17] border-b border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-white">Assinaturas de Notícias</div>
              <div className="text-[11px] text-slate-400">
                Escolha os assuntos, clubes, jogadores e competições que deseja acompanhar na Caixa de Entrada.
              </div>
            </div>
            <button
              onClick={() => setShowSubsPanel(false)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Fechar assinaturas"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              ['resultados', 'Resultados'],
              ['transferencias', 'Transferências'],
              ['lesoes', 'Lesões'],
              ['demissoes', 'Demissões'],
              ['selecoes', 'Seleções'],
            ] as const).map(([key, label]) => {
              const active = subs.categories[key];
              return (
                <button
                  key={key}
                  onClick={() =>
                    updateSubs({
                      categories: { ...subs.categories, [key]: !active },
                    })
                  }
                  className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-300'
                      : 'bg-[#0e1625] border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {label}
                </button>
              );
            })}
          </div>

          <div>
            <div className="text-[11px] text-slate-400 mb-1.5 font-medium">Competições seguidas</div>
            <div className="flex flex-wrap gap-1.5">
              {SUB_COMP_OPTIONS.map((opt) => {
                const active = subs.competitions.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    onClick={() =>
                      updateSubs({
                        competitions: active
                          ? subs.competitions.filter((id) => id !== opt.id)
                          : [...subs.competitions, opt.id],
                      })
                    }
                    className={`px-2 py-1 text-[11px] rounded border cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-600/20 border-sky-500/60 text-sky-300 font-medium'
                        : 'bg-[#0e1625] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5 font-medium">
                Clubes seguidos ({subs.clubs.length})
              </div>
              <input
                type="text"
                value={subClubQuery}
                onChange={(e) => setSubClubQuery(e.target.value)}
                placeholder="Buscar clube para seguir..."
                className="w-full px-2.5 py-1.5 text-xs bg-[#0e1625] border border-slate-700 rounded text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {clubSearchResults.length > 0 && (
                <div className="mt-1 bg-[#0e1625] border border-slate-700 rounded divide-y divide-slate-800">
                  {clubSearchResults.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        updateSubs({ clubs: [...subs.clubs, c.id] });
                        setSubClubQuery('');
                      }}
                      className="w-full px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <ClubCrest
                          clubId={c.id}
                          size={18}
                          primaryColor={c.primaryColor}
                          secondaryColor={c.secondaryColor}
                          accentColor={c.accentColor}
                          abbr={c.abbr}
                        />
                        <span className="truncate">{c.shortName}</span>
                      </span>
                      <Plus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {subs.clubs.map((cid) => {
                  const c = state.clubs[cid];
                  if (!c) return null;
                  return (
                    <span
                      key={cid}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#0e1625] border border-slate-700 rounded text-[11px] text-slate-200"
                    >
                      <ClubCrest
                        clubId={c.id}
                        size={14}
                        primaryColor={c.primaryColor}
                        secondaryColor={c.secondaryColor}
                        accentColor={c.accentColor}
                        abbr={c.abbr}
                      />
                      {c.shortName}
                      <button
                        onClick={() => updateSubs({ clubs: subs.clubs.filter((id) => id !== cid) })}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-400 mb-1.5 font-medium">
                Jogadores seguidos ({subs.players.length})
              </div>
              <input
                type="text"
                value={subPlayerQuery}
                onChange={(e) => setSubPlayerQuery(e.target.value)}
                placeholder="Buscar jogador para seguir..."
                className="w-full px-2.5 py-1.5 text-xs bg-[#0e1625] border border-slate-700 rounded text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {playerSearchResults.length > 0 && (
                <div className="mt-1 bg-[#0e1625] border border-slate-700 rounded divide-y divide-slate-800">
                  {playerSearchResults.map((p) => {
                    const pc = state.clubs[p.clubId];
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          updateSubs({ players: [...subs.players, p.id] });
                          setSubPlayerQuery('');
                        }}
                        className="w-full px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <PlayerFace
                            playerId={p.id}
                            name={p.name}
                            size={18}
                            primaryColor={pc?.primaryColor}
                            secondaryColor={pc?.secondaryColor}
                            age={p.age}
                            nationality={p.nationality}
                          />
                          <span className="truncate">{p.name}</span>
                          <span className="text-[10px] text-slate-500">{pc?.shortName || 'Livre'}</span>
                        </span>
                        <Plus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {subs.players.map((pid) => {
                  const p = state.players[pid];
                  if (!p) return null;
                  const pc = state.clubs[p.clubId];
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#0e1625] border border-slate-700 rounded text-[11px] text-slate-200"
                    >
                      <PlayerFace
                        playerId={p.id}
                        name={p.name}
                        size={14}
                        primaryColor={pc?.primaryColor}
                        secondaryColor={pc?.secondaryColor}
                        age={p.age}
                        nationality={p.nationality}
                      />
                      {p.name}
                      <button
                        onClick={() => updateSubs({ players: subs.players.filter((id) => id !== pid) })}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Master / Detail Workspace */}
      <div className="grid grid-cols-1 md:grid-cols-12 flex-1 divide-y md:divide-y-0 md:divide-x divide-slate-800">
        {/* Left: Grouped Message List */}
        <div className={`${expanded ? 'md:col-span-4' : 'md:col-span-5'} ${listHeightClass} overflow-y-auto`}>
          {groupedInbox.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="text-xs text-slate-400">
                Nenhuma mensagem encontrada para este filtro ou busca.
              </div>
              {(inboxFilter !== 'todas' || query) && (
                <button
                  onClick={() => {
                    setInboxFilter('todas');
                    setQuery('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer transition-colors"
                >
                  Mostrar todas
                </button>
              )}
            </div>
          ) : (
            groupedInbox.map((group) => (
              <div key={group.date}>
                <div className="sticky top-0 z-10 px-4 py-1.5 bg-[#0b1220]/95 backdrop-blur-sm border-y border-slate-800/80 text-[10px] font-semibold tracking-wide text-slate-400">
                  {group.label}
                </div>
                <div className="divide-y divide-slate-800/60">
                  {group.items.map((msg) => {
                    const active = selectedMsg?.id === msg.id;
                    const cat = CATEGORY_META[msg.category];
                    const isPending = msg.action?.status === 'pending';
                    return (
                      <div
                        key={msg.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectMsg(msg)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectMsg(msg);
                          }
                        }}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer group ${
                          active ? 'bg-[#16233a]' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1.5 min-w-0 truncate">
                            {msg.read ? (
                              <MailOpen className="w-3 h-3 shrink-0 text-slate-500" />
                            ) : (
                              <Mail className="w-3 h-3 shrink-0 text-emerald-400" />
                            )}
                            <span
                              className={`truncate ${
                                msg.read ? 'text-slate-400' : 'text-emerald-300 font-semibold'
                              }`}
                            >
                              {msg.from}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className={`shrink-0 ${cat.tone}`}>{cat.label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStar(msg.id);
                              }}
                              className={`p-0.5 cursor-pointer transition-colors ${
                                msg.important
                                  ? 'text-amber-400'
                                  : 'text-slate-600 opacity-0 group-hover:opacity-100 hover:text-amber-300'
                              }`}
                              title={msg.important ? 'Remover destaque' : 'Destacar mensagem'}
                              aria-label={msg.important ? 'Remover destaque' : 'Destacar mensagem'}
                            >
                              <Star className={`w-3 h-3 ${msg.important ? 'fill-current' : ''}`} />
                            </button>
                          </span>
                        </div>
                        <div
                          className={`text-xs mt-1 truncate ${
                            msg.read ? 'text-slate-300' : 'text-white font-semibold'
                          }`}
                        >
                          {msg.subject}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {getPreviewLine(msg.body)}
                        </div>
                        {isPending && (
                          <div className="text-[10px] text-amber-400 mt-1 font-medium">
                            Resposta pendente
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right: Reading Pane */}
        <div className={`${expanded ? 'md:col-span-8' : 'md:col-span-7'} p-5 sm:p-6 flex flex-col justify-between`}>
          {selectedMsg ? (
            <>
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-3">
                    {(() => {
                      const journalist = getJournalistByName(selectedMsg.from);
                      if (!journalist && !selectedMsg.pressOutlet) return null;
                      const initials =
                        journalist?.initials ||
                        selectedMsg.from
                          .split(' ')
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() || '')
                          .join('');
                      return (
                        <div
                          className={`w-10 h-10 rounded-md bg-[#080d17] border border-slate-800 flex items-center justify-center font-display text-sm font-bold shrink-0 mt-0.5 ${
                            journalist?.accent || 'text-amber-300'
                          }`}
                          title={`${selectedMsg.from}${selectedMsg.pressOutlet ? ` · ${selectedMsg.pressOutlet}` : ''}`}
                        >
                          {initials}
                        </div>
                      );
                    })()}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                        <span className={`font-medium ${CATEGORY_META[selectedMsg.category].tone}`}>
                          {CATEGORY_META[selectedMsg.category].label}
                        </span>
                        <span>·</span>
                        <span className="text-slate-200 font-medium">{selectedMsg.from}</span>
                        <span>·</span>
                        <span>{selectedMsg.role}</span>
                        <span>·</span>
                        <span className="font-mono-num">{formatDatePt(selectedMsg.date, true)}</span>
                      </div>
                      <h4 className="font-display text-xl sm:text-2xl font-bold text-white mt-1.5 leading-snug">
                        {selectedMsg.subject}
                      </h4>
                    </div>
                  </div>

                  {/* Message Controls */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onToggleRead(selectedMsg.id)}
                      className="p-1.5 rounded-md bg-[#080d17] border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      title={selectedMsg.read ? 'Marcar como não lida' : 'Marcar como lida'}
                      aria-label={selectedMsg.read ? 'Marcar como não lida' : 'Marcar como lida'}
                    >
                      {selectedMsg.read ? <Mail className="w-3.5 h-3.5" /> : <MailOpen className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => onToggleStar(selectedMsg.id)}
                      className={`p-1.5 rounded-md bg-[#080d17] border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer ${
                        selectedMsg.important ? 'text-amber-400' : 'text-slate-400 hover:text-amber-300'
                      }`}
                      title={selectedMsg.important ? 'Remover destaque' : 'Destacar mensagem'}
                      aria-label={selectedMsg.important ? 'Remover destaque' : 'Destacar mensagem'}
                    >
                      <Star className={`w-3.5 h-3.5 ${selectedMsg.important ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      disabled={selectedMsg.action?.status === 'pending'}
                      onClick={() => onDeleteMessage(selectedMsg.id)}
                      className={`p-1.5 rounded-md bg-[#080d17] border border-slate-800 transition-colors ${
                        selectedMsg.action?.status === 'pending'
                          ? 'text-slate-600 opacity-50 cursor-not-allowed'
                          : 'text-slate-400 hover:text-rose-400 hover:border-slate-700 cursor-pointer'
                      }`}
                      title={
                        selectedMsg.action?.status === 'pending'
                          ? 'Responda antes de excluir esta mensagem'
                          : 'Excluir mensagem'
                      }
                      aria-label="Excluir mensagem"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {renderEntityCard(selectedMsg)}

                <div className="text-sm text-slate-300 leading-relaxed mt-5 whitespace-pre-line max-w-[68ch]">
                  {selectedMsg.body}
                </div>
              </div>

              {/* Actions & Contextual Navigation Footer */}
              <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  {selectedMsg.action?.type === 'incoming_bid' &&
                    (selectedMsg.action.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => onRespondBid(selectedMsg.id, true)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Aceitar {formatMoney(selectedMsg.action.amount)}
                        </button>
                        <button
                          onClick={() => onRespondBid(selectedMsg.id, false)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-rose-600/80 text-slate-200 hover:text-white text-xs font-medium rounded-md transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Recusar Proposta
                        </button>
                      </>
                    ) : (
                      <div className="text-xs font-medium text-slate-400">
                        Status da proposta:{' '}
                        <span
                          className={
                            selectedMsg.action.status === 'accepted' ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {selectedMsg.action.status === 'accepted' ? 'Aceita e concluída' : 'Recusada'}
                        </span>
                      </div>
                    ))}

                  {selectedMsg.action?.type === 'contract_alert' &&
                    onOpenPlayer &&
                    state.players[selectedMsg.action.playerId] && (
                      <button
                        onClick={() => {
                          if (selectedMsg.action?.type === 'contract_alert') {
                            onOpenPlayer(selectedMsg.action.playerId);
                          }
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                      >
                        Abrir Perfil do Atleta
                      </button>
                    )}

                  {selectedMsg.action?.type === 'youth_intake' &&
                    (selectedMsg.action.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => onRespondYouth(selectedMsg.id, true)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Promover ao Elenco Principal
                        </button>
                        <button
                          onClick={() => onRespondYouth(selectedMsg.id, false)}
                          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-md transition-colors cursor-pointer"
                        >
                          Manter na Base
                        </button>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Decisão registrada:{' '}
                        <span className="text-emerald-400">
                          {selectedMsg.action.status === 'promoted'
                            ? 'Promovido ao elenco principal'
                            : 'Mantido no Sub-20'}
                        </span>
                      </div>
                    ))}

                  {selectedMsg.action?.type === 'national_offer' &&
                    (selectedMsg.action.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => onRespondNationalOffer(selectedMsg.id, true)}
                          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                        >
                          <CountryFlag country={selectedMsg.action.nationCode} size="sm" />
                          Aceitar Convite ({selectedMsg.action.nationName})
                        </button>
                        <button
                          onClick={() => onRespondNationalOffer(selectedMsg.id, false)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-rose-600/80 text-slate-200 hover:text-white text-xs font-medium rounded-md transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Recusar Convite
                        </button>
                      </>
                    ) : (
                      <div className="text-xs font-medium text-slate-400">
                        Resposta ao convite:{' '}
                        <span
                          className={
                            selectedMsg.action.status === 'accepted' ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {selectedMsg.action.status === 'accepted'
                            ? `Aceito — no comando de ${selectedMsg.action.nationName}`
                            : 'Recusado'}
                        </span>
                      </div>
                    ))}

                  {selectedMsg.action?.type === 'club_offer' &&
                    (selectedMsg.action.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => onRespondClubOffer(selectedMsg.id, true)}
                          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Aceitar Contrato ({selectedMsg.action.clubName} · {formatMoney(selectedMsg.action.weeklySalary)}/s)
                        </button>
                        <button
                          onClick={() => onRespondClubOffer(selectedMsg.id, false)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-rose-600/80 text-slate-200 hover:text-white text-xs font-medium rounded-md transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Recusar
                        </button>
                      </>
                    ) : (
                      <div className="text-xs font-medium text-slate-400">
                        Status da proposta:{' '}
                        <span
                          className={
                            selectedMsg.action.status === 'accepted' ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {selectedMsg.action.status === 'accepted'
                            ? `Aceita — agora no comando do ${selectedMsg.action.clubName}`
                            : 'Recusada'}
                        </span>
                      </div>
                    ))}
                </div>

                {/* Contextual Section Shortcut */}
                <button
                  onClick={() => onNavigate(CATEGORY_META[selectedMsg.category].tab)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap ml-auto"
                >
                  <span>{CATEGORY_META[selectedMsg.category].cta}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              Selecione uma mensagem para ler os detalhes.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
