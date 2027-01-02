import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActiveTab, Club, Fixture, Player, SaveState } from '../types/fm';
import { formatDatePt, formatMoney, getOverallColorClass, getPositionColorClass } from '../engine/attributes';
import { getCompetitionName } from '../engine/season';
import { ClubCrest } from './ClubCrest';
import { PlayerFace } from './PlayerFace';
import { ChevronLeft, ChevronRight, FastForward, Newspaper, Play, Search, Trophy, Volume2, VolumeX, X } from 'lucide-react';

export interface TickerItem {
  id: string;
  tag: 'RESULTADO' | 'NOTÍCIA' | 'TÉCNICOS' | 'MERCADO';
  text: string;
}

interface TopBarProps {
  activeTab: ActiveTab;
  currentDate: string;
  club: Club;
  nextFixture: Fixture | null;
  muted: boolean;
  isUnemployed?: boolean;
  tickerItems?: TickerItem[];
  state?: SaveState;
  onToggleMute: () => void;
  onAdvanceDay: () => void;
  onAdvanceToEvent: () => void;
  onPlayMatch: (fixture: Fixture) => void;
  onClickTicker?: (tag: TickerItem['tag']) => void;
  onSelectSearchPlayer?: (player: Player) => void;
  onSelectSearchClub?: (club: Club) => void;
}

const TAB_TITLES: Record<ActiveTab, string> = {
  inicio: 'Caixa de Entrada',
  elenco: 'Elenco',
  taticas: 'Táticas',
  calendario: 'Calendário',
  transferencias: 'Transferências',
  olheiros: 'Olheiros',
  treinamento: 'Treinamento',
  competicoes: 'Competições',
  historico: 'Histórico',
  dados: 'Central de Dados',
  comissao: 'Comissão Técnica',
  selecoes: 'Seleções',
  empregos: 'Empregos',
  financas: 'Finanças',
  base: 'Base Sub-20',
  online: 'Online',
};

const TAG_STYLE: Record<TickerItem['tag'], string> = {
  RESULTADO: 'bg-emerald-500/20 text-emerald-300',
  NOTÍCIA: 'bg-sky-500/20 text-sky-300',
  TÉCNICOS: 'bg-amber-500/20 text-amber-300',
  MERCADO: 'bg-purple-500/20 text-purple-300',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  currentDate,
  club,
  nextFixture,
  muted,
  isUnemployed,
  tickerItems = [],
  state,
  onToggleMute,
  onAdvanceDay,
  onAdvanceToEvent,
  onPlayMatch,
  onClickTicker,
  onSelectSearchPlayer,
  onSelectSearchClub,
}) => {
  const isMatchDay = !isUnemployed && nextFixture && nextFixture.date <= currentDate;
  const [tickerIdx, setTickerIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTickerIdx(0);
  }, [tickerItems.length, currentDate]);

  useEffect(() => {
    if (tickerItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [tickerItems.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!state || q.length < 2) return { clubs: [] as Club[], players: [] as Player[] };
    const clubs = Object.values(state.clubs)
      .filter((c) => c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q))
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 4);
    const players = Object.values(state.players)
      .filter((p) => p.name.toLowerCase().includes(q))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 6);
    return { clubs, players };
  }, [searchQuery, state]);

  const hasResults = searchResults.clubs.length > 0 || searchResults.players.length > 0;
  const currentItem = tickerItems.length > 0 ? tickerItems[tickerIdx % tickerItems.length] : null;

  return (
    <div className="sticky top-0 z-20">
      <header className="h-[60px] bg-[#0b1220]/95 border-b border-slate-800/80 px-6 flex items-center justify-between gap-4 backdrop-blur-sm">
        <div className="flex items-baseline gap-3 min-w-0 shrink-0">
          <h1 className="font-display text-2xl font-bold text-white tracking-tight whitespace-nowrap truncate">
            {TAB_TITLES[activeTab]}
          </h1>
          <span className="hidden xl:inline text-xs text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
            {formatDatePt(currentDate, true)}
          </span>
        </div>

        {/* FM-style Global Search */}
        {state && (
          <div ref={searchWrapRef} className="relative flex-1 max-w-[340px] hidden sm:block">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Buscar jogador ou clube... (Ctrl+K)"
              className="w-full pl-8 pr-7 py-1.5 bg-[#080d17] border border-slate-700/90 rounded-md text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="p-0.5 text-slate-500 hover:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}

            {searchOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#0e1625] border border-slate-700 rounded-lg shadow-2xl overflow-hidden z-40 max-h-[420px] overflow-y-auto">
                {!hasResults ? (
                  <div className="px-4 py-5 text-xs text-slate-500 text-center">
                    Nenhum resultado encontrado para &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  <>
                    {searchResults.clubs.length > 0 && (
                      <div>
                        <div className="px-3 py-1.5 bg-[#0b1220] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Clubes
                        </div>
                        {searchResults.clubs.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onSelectSearchClub?.(c);
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#152238] text-left cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ClubCrest
                                clubId={c.id}
                                size={22}
                                primaryColor={c.primaryColor}
                                secondaryColor={c.secondaryColor}
                                accentColor={c.accentColor}
                                abbr={c.abbr}
                                pattern={c.crestPattern}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">{c.name}</div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {getCompetitionName(c.leagueId)} · {c.country}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-num text-[11px] font-semibold text-amber-300 shrink-0">
                              Rep {c.reputation}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.players.length > 0 && (
                      <div>
                        <div className="px-3 py-1.5 bg-[#0b1220] text-[10px] font-semibold uppercase tracking-wider text-slate-500 border-t border-slate-800/80">
                          Jogadores
                        </div>
                        {searchResults.players.map((p) => {
                          const pc = state.clubs[p.clubId];
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                onSelectSearchPlayer?.(p);
                                setSearchOpen(false);
                                setSearchQuery('');
                              }}
                              className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#152238] text-left cursor-pointer transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <PlayerFace
                                  playerId={p.id}
                                  name={p.name}
                                  size={26}
                                  primaryColor={pc?.primaryColor}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`font-mono-num text-[10px] font-bold ${getPositionColorClass(p.position)}`}>
                                      {p.position}
                                    </span>
                                    <span className="text-xs font-semibold text-white truncate">{p.name}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {pc ? pc.shortName : 'Sem Clube'} · {p.age} anos · {p.nationality}
                                  </div>
                                </div>
                              </div>
                              <span className={`font-mono-num text-xs font-bold shrink-0 ${getOverallColorClass(p.overall)}`}>
                                {p.overall}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 shrink-0">
          {isUnemployed ? (
            <div className="hidden lg:flex items-center text-xs text-amber-300 font-medium whitespace-nowrap">
              Livre no Mercado
            </div>
          ) : (
            <div className="hidden 2xl:flex items-center gap-4 text-xs">
              <div className="whitespace-nowrap">
                <span className="text-slate-400">Caixa: </span>
                <span className={`font-mono-num font-semibold ${club.balance >= 0 ? 'text-slate-100' : 'text-rose-400'}`}>
                  {formatMoney(club.balance)}
                </span>
              </div>
              <div className="whitespace-nowrap">
                <span className="text-slate-400">Transferências: </span>
                <span className="font-mono-num font-semibold text-emerald-400">{formatMoney(club.transferBudget)}</span>
              </div>
            </div>
          )}

          <button
            onClick={onToggleMute}
            title={muted ? 'Ativar som' : 'Silenciar'}
            className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {isMatchDay && nextFixture ? (
            <button
              onClick={() => onPlayMatch(nextFixture)}
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Jogar Partida
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onAdvanceDay}
                title="Avançar 1 dia"
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                +1 dia
              </button>
              <button
                onClick={onAdvanceToEvent}
                title="Avançar até o próximo jogo ou decisão importante"
                className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                Continuar
              </button>
            </div>
          )}
        </div>
      </header>

      {/* FM-Style Live Results & News Ticker Bar */}
      {currentItem && (
        <div className="h-[32px] bg-[#080d17]/95 border-b border-slate-800/80 px-6 flex items-center justify-between gap-3 text-[11px] backdrop-blur-sm">
          <button
            onClick={() => onClickTicker?.(currentItem.tag)}
            className="flex items-center gap-2.5 min-w-0 hover:text-white transition-colors cursor-pointer text-left"
          >
            {currentItem.tag === 'RESULTADO' ? (
              <Trophy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Newspaper className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            )}
            <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${TAG_STYLE[currentItem.tag]}`}>
              {currentItem.tag}
            </span>
            <span className="text-slate-300 truncate">{currentItem.text}</span>
          </button>

          {tickerItems.length > 1 && (
            <div className="flex items-center gap-1 shrink-0 text-slate-500">
              <button
                onClick={() => setTickerIdx((prev) => (prev - 1 + tickerItems.length) % tickerItems.length)}
                className="p-0.5 hover:text-white cursor-pointer"
                title="Anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-num text-[10px]">
                {(tickerIdx % tickerItems.length) + 1}/{tickerItems.length}
              </span>
              <button
                onClick={() => setTickerIdx((prev) => (prev + 1) % tickerItems.length)}
                className="p-0.5 hover:text-white cursor-pointer"
                title="Próxima"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
