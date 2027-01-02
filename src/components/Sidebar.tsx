import React from 'react';
import { ActiveTab, Club, ManagerProfile } from '../types/fm';
import { ClubCrest } from './ClubCrest';
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Calendar,
  Compass,
  Dumbbell,
  Globe2,
  History,
  Inbox,
  LogOut,
  Save,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';

interface SidebarProps {
  club: Club;
  manager: ManagerProfile;
  activeTab: ActiveTab;
  unreadCount: number;
  pendingBidsCount?: number;
  shortlistCount?: number;
  isUnemployed?: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onSaveGame: () => void;
  onExitToMenu: () => void;
}

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      { id: 'inicio', label: 'Caixa de Entrada', icon: Inbox },
    ],
  },
  {
    title: 'Elenco',
    items: [
      { id: 'elenco', label: 'Elenco', icon: Users },
      { id: 'taticas', label: 'Táticas', icon: Shield },
      { id: 'treinamento', label: 'Treinamento', icon: Dumbbell },
      { id: 'base', label: 'Base Sub-20', icon: Sparkles },
      { id: 'comissao', label: 'Comissão Técnica', icon: UserCheck },
    ],
  },
  {
    title: 'Recrutamento',
    items: [
      { id: 'olheiros', label: 'Olheiros', icon: Compass },
      { id: 'transferencias', label: 'Transferências', icon: ArrowLeftRight },
    ],
  },
  {
    title: 'Temporada',
    items: [
      { id: 'calendario', label: 'Calendário', icon: Calendar },
      { id: 'competicoes', label: 'Competições', icon: Trophy },
      { id: 'dados', label: 'Central de Dados', icon: BarChart3 },
    ],
  },
  {
    title: 'Clube & Mundo',
    items: [
      { id: 'financas', label: 'Finanças', icon: Wallet },
      { id: 'historico', label: 'Histórico', icon: History },
      { id: 'selecoes', label: 'Seleções', icon: Globe2 },
      { id: 'empregos', label: 'Empregos', icon: Briefcase },
      { id: 'online', label: 'Online', icon: Wifi },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  club,
  manager,
  activeTab,
  unreadCount,
  pendingBidsCount = 0,
  shortlistCount = 0,
  isUnemployed,
  onSelectTab,
  onSaveGame,
  onExitToMenu,
}) => {
  const boardCritical = !isUnemployed && club.boardConfidence < 30;

  return (
    <aside className="w-[232px] shrink-0 bg-[#0b1220] border-r border-slate-800/80 flex flex-col h-screen sticky top-0 select-none">
      {/* Club Header */}
      <div className="px-4 py-3.5 border-b border-slate-800/80 flex items-center gap-3">
        {isUnemployed ? (
          <>
            <div className="w-[40px] h-[40px] rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-bold text-amber-300 leading-tight truncate">
                Livre no Mercado
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                Procurando novo clube
              </div>
            </div>
          </>
        ) : (
          <>
            <ClubCrest
              clubId={club.id}
              size={40}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              accentColor={club.accentColor}
              abbr={club.abbr}
              pattern={club.crestPattern}
            />
            <div className="min-w-0">
              <div className="font-display text-lg font-bold text-white leading-tight truncate">
                {club.shortName}
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {club.city}{club.state ? `-${club.state}` : ''} · Est. {club.founded}
              </div>
            </div>
          </>
        )}
      </div>

      {/* FM-Style Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-3">
        {NAV_SECTIONS.map((section, sIdx) => (
          <div key={section.title || `top-${sIdx}`} className="space-y-0.5">
            {section.title && (
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {section.title}
              </div>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600/18 text-emerald-300'
                      : 'text-slate-400 hover:bg-slate-800/55 hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'inicio' && unreadCount > 0 && (
                    <span className="font-mono-num text-[10px] font-bold text-emerald-300 shrink-0">
                      {unreadCount}
                    </span>
                  )}
                  {item.id === 'transferencias' && pendingBidsCount > 0 && (
                    <span
                      className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0"
                      title={`${pendingBidsCount} proposta(s) aguardando resposta`}
                    >
                      {pendingBidsCount}
                    </span>
                  )}
                  {item.id === 'olheiros' && shortlistCount > 0 && (
                    <span
                      className="font-mono-num text-[10px] text-slate-500 shrink-0"
                      title={`${shortlistCount} jogador(es) na lista de observação`}
                    >
                      {shortlistCount}
                    </span>
                  )}
                  {item.id === 'empregos' && (isUnemployed || boardCritical) && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isUnemployed ? 'bg-amber-400' : 'bg-rose-400'
                      }`}
                      title={isUnemployed ? 'Sem clube' : 'Cargo sob forte pressão'}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Manager footer */}
      <div className="p-3 border-t border-slate-800/80 space-y-2.5">
        <div className="flex items-center gap-2.5 px-1">
          <img
            src="/src/assets/images/manager_portrait_default_1798630830251.jpg"
            alt={manager.name}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-md object-cover border border-slate-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-100 truncate">
              {manager.name}
            </div>
            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 mt-0.5">
              <span className="truncate">{manager.style}</span>
              <span className="font-mono-num font-semibold text-amber-300 shrink-0">
                Rep. {manager.reputation}
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onSaveGame}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-800/70 hover:bg-slate-700/80 text-slate-200 text-[11px] font-medium rounded transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Salvar
          </button>
          <button
            onClick={onExitToMenu}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-800/70 hover:bg-slate-700/80 text-slate-300 text-[11px] font-medium rounded transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Trocar
          </button>
        </div>
      </div>
    </aside>
  );
};
