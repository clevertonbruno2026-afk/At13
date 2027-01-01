import React, { useEffect, useState } from 'react';
import { ActiveTab, Club, Fixture } from '../types/fm';
import { formatDatePt, formatMoney } from '../engine/attributes';
import { ChevronLeft, ChevronRight, FastForward, Newspaper, Play, Trophy, Volume2, VolumeX } from 'lucide-react';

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
  onToggleMute: () => void;
  onAdvanceDay: () => void;
  onAdvanceToEvent: () => void;
  onPlayMatch: (fixture: Fixture) => void;
  onClickTicker?: (tag: TickerItem['tag']) => void;
}

const TAB_TITLES: Record<ActiveTab, string> = {
  inicio: 'Central de Comando',
  elenco: 'Elenco Principal',
  taticas: 'Táticas e Escalação',
  calendario: 'Calendário da Temporada',
  transferencias: 'Mercado de Transferências',
  olheiros: 'Central de Olheiros',
  treinamento: 'Treinamento Semanal',
  competicoes: 'Competições e Tabelas',
  historico: 'Histórico e Títulos',
  dados: 'Central de Dados',
  comissao: 'Comissão Técnica',
  selecoes: 'Seleções e Data FIFA',
  empregos: 'Carreira e Empregos',
  financas: 'Finanças e Diretoria',
  base: 'Categorias de Base (Sub-20)',
  online: 'Multiplayer Online',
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
  onToggleMute,
  onAdvanceDay,
  onAdvanceToEvent,
  onPlayMatch,
  onClickTicker,
}) => {
  const isMatchDay = !isUnemployed && nextFixture && nextFixture.date <= currentDate;
  const [tickerIdx, setTickerIdx] = useState(0);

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

  const currentItem = tickerItems.length > 0 ? tickerItems[tickerIdx % tickerItems.length] : null;

  return (
    <div className="sticky top-0 z-20">
      <header className="h-[60px] bg-[#0b1220]/95 border-b border-slate-800/80 px-6 flex items-center justify-between gap-6 backdrop-blur-sm">
        <div className="flex items-baseline gap-4 min-w-0">
          <h1 className="font-display text-2xl font-bold text-white tracking-tight whitespace-nowrap truncate">
            {TAB_TITLES[activeTab]}
          </h1>
          <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
            {formatDatePt(currentDate, true)}
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {isUnemployed ? (
            <div className="hidden lg:flex items-center text-xs text-amber-300 font-medium whitespace-nowrap">
              Livre no Mercado
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-5 text-xs">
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
