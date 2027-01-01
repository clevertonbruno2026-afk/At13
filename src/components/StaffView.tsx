import React, { useMemo, useState } from 'react';
import { SaveState, StaffMember, StaffRole } from '../types/fm';
import {
  ALL_STAFF_ROLES,
  STAFF_ROLE_META,
  generateStaffState,
  getStaffRecommendations,
} from '../engine/staff';
import { formatMoney } from '../engine/attributes';
import {
  Activity,
  Award,
  CheckCircle2,
  Compass,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';

interface StaffViewProps {
  state: SaveState;
  onHireStaff: (role: StaffRole, candidate: StaffMember) => void;
  onRefreshMarket: () => void;
  onRenewStaff?: (role: StaffRole) => void;
  onFireStaff?: (role: StaffRole) => void;
  onToggleDelegation?: (key: 'autoRenewYouth' | 'autoTrainingRecovery' | 'autoKeepScoutsActive') => void;
}

const ROLE_ICON: Record<StaffRole, React.FC<{ className?: string }>> = {
  auxiliar: Users,
  preparador_fisico: Activity,
  treinador_goleiros: ShieldCheck,
  chefe_dm: Award,
  chefe_olheiros: Compass,
  diretor_base: Sparkles,
};

function attrColor(val: number): string {
  if (val >= 16) return 'text-emerald-400';
  if (val >= 12) return 'text-sky-400';
  if (val >= 8) return 'text-amber-300';
  return 'text-rose-400';
}

function attrBarColor(val: number): string {
  if (val >= 16) return 'bg-emerald-500';
  if (val >= 12) return 'bg-sky-500';
  if (val >= 8) return 'bg-amber-500';
  return 'bg-rose-500';
}

export const StaffView: React.FC<StaffViewProps> = ({
  state,
  onHireStaff,
  onRefreshMarket,
  onRenewStaff,
  onFireStaff,
  onToggleDelegation,
}) => {
  const club = state.clubs[state.manager.clubId];
  const [selectedRole, setSelectedRole] = useState<StaffRole>('auxiliar');

  const staff = useMemo(() => {
    if (state.staff && state.staff.clubId === club.id) return state.staff;
    return generateStaffState(club, state.seasonYear, state.currentDate);
  }, [state.staff, club, state.seasonYear, state.currentDate]);

  const currentWeeklyTotal = ALL_STAFF_ROLES.reduce(
    (sum, r) => sum + (staff.members[r]?.salary || 0),
    0
  );
  const avgRating = (
    ALL_STAFF_ROLES.reduce((sum, r) => sum + (staff.members[r]?.rating || 0), 0) /
    ALL_STAFF_ROLES.length
  ).toFixed(1);

  const selectedMeta = STAFF_ROLE_META[selectedRole];
  const currentMember = staff.members[selectedRole];
  const candidates = staff.candidates[selectedRole] || [];

  return (
    <div className="space-y-6">
      {/* Top KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Nível da Comissão</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {avgRating} <span className="text-sm font-normal text-slate-500">/ 20</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Média dos 6 departamentos técnicos
          </div>
        </div>
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Folha da Comissão</div>
          <div className="font-mono-num text-2xl font-bold text-white mt-1">
            {formatMoney(currentWeeklyTotal)}
            <span className="text-xs font-normal text-slate-500"> /sem</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Custo anual aprox.: {formatMoney(currentWeeklyTotal * 52)}
          </div>
        </div>
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5">
          <div className="text-xs text-slate-400">Saldo em Caixa</div>
          <div className={`font-mono-num text-2xl font-bold mt-1 ${club.balance >= 0 ? 'text-sky-300' : 'text-rose-400'}`}>
            {formatMoney(club.balance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Usado para multa e contratação
          </div>
        </div>
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-2">
          <div>
            <div className="text-xs text-slate-400">Mercado Técnico</div>
            <div className="text-xs text-slate-300 mt-1">
              Última busca: <span className="font-mono-num text-slate-200">{staff.lastRefreshDate}</span>
            </div>
          </div>
          <button
            onClick={onRefreshMarket}
            className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Buscar Novos Profissionais
          </button>
        </div>
      </div>

      {/* 6 Backroom Department Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {ALL_STAFF_ROLES.map((role) => {
          const meta = STAFF_ROLE_META[role];
          const member = staff.members[role];
          const Icon = ROLE_ICON[role];
          const active = selectedRole === role;
          return (
            <button
              key={role}
              onClick={() => setSelectedRole(role)}
              className={`text-left rounded-lg border p-4 transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600/12 border-emerald-500/60'
                  : 'bg-[#0e1625] border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                      active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[#0b1220] text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      {meta.title}
                    </div>
                    <div className="text-sm font-bold text-white truncate">{member.name}</div>
                  </div>
                </div>
                <div className={`font-mono-num text-xl font-bold shrink-0 ${attrColor(member.rating)}`}>
                  {member.rating}
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{meta.keyAttr}</span>
                  <span className={`font-mono-num font-semibold ${attrColor(member.rating)}`}>
                    {member.rating}/20
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${attrBarColor(member.rating)}`}
                    style={{ width: `${(member.rating / 20) * 100}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-300 font-medium">{meta.impactLabel(member.rating)}</span>
                <span className="font-mono-num text-slate-400">{formatMoney(member.salary)}/s</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Department Detail + Replacement Market */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
              Atual no Cargo
            </div>
            <h3 className="font-display text-2xl font-bold text-white mt-0.5">
              {selectedMeta.title}
            </h3>
            <p className="text-xs text-slate-400 mt-1">{selectedMeta.description}</p>
          </div>

          <div className="bg-[#0b1220] border border-slate-800 rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-white">{currentMember.name}</div>
                <div className="text-[11px] text-slate-400">
                  {currentMember.nationality} · {currentMember.age} anos · Até {currentMember.contractUntil}
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800/70">
              <div>
                <div className="text-slate-500 text-[11px]">{selectedMeta.keyAttr}</div>
                <div className={`font-mono-num text-lg font-bold ${attrColor(currentMember.rating)}`}>
                  {currentMember.rating}/20
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-[11px]">{selectedMeta.secondaryAttr}</div>
                <div className={`font-mono-num text-lg font-bold ${attrColor(currentMember.secondaryRating)}`}>
                  {currentMember.secondaryRating}/20
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-300 pt-2 border-t border-slate-800/70 space-y-1">
              <div>
                Especialidade: <span className="text-white font-medium">{currentMember.specialty}</span>
              </div>
              <div>
                Bônus ativo:{' '}
                <span className="text-emerald-400 font-semibold">
                  {selectedMeta.impactLabel(currentMember.rating)}
                </span>
              </div>
              <div>
                Salário atual:{' '}
                <span className="font-mono-num text-slate-200">{formatMoney(currentMember.salary)}/sem</span>
              </div>
            </div>

            {(onRenewStaff || onFireStaff) && (
              <div className="flex items-center gap-2 pt-2 border-t border-slate-800/70">
                {onRenewStaff && (
                  <button
                    onClick={() => onRenewStaff(selectedRole)}
                    className="flex-1 py-1.5 px-2.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-medium rounded transition-colors cursor-pointer"
                  >
                    Renovar (+2a)
                  </button>
                )}
                {onFireStaff && (
                  <button
                    onClick={() => onFireStaff(selectedRole)}
                    className="flex-1 py-1.5 px-2.5 bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/40 text-rose-300 text-[11px] font-medium rounded transition-colors cursor-pointer"
                  >
                    Rescindir
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#0e1625] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0b1220] flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Candidatos Disponíveis — {selectedMeta.shortTitle}
              </h3>
              <p className="text-[11px] text-slate-400">
                Substitua o atual profissional para melhorar o desempenho diário do clube.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-800/70">
            {candidates.map((cand) => {
              const delta = cand.rating - currentMember.rating;
              const canAfford = club.balance >= cand.hireFee;
              return (
                <div
                  key={cand.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#152238]/50 transition-colors"
                >
                  <div className="space-y-1 min-w-[200px]">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{cand.name}</span>
                      {delta > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                          +{delta} nível
                        </span>
                      )}
                      {delta < 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                          {delta} nível
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {cand.nationality} · {cand.age} anos · Especialidade:{' '}
                      <span className="text-slate-200">{cand.specialty}</span>
                    </div>
                    <div className="text-[11px] text-emerald-300/90">
                      Efeito: {selectedMeta.impactLabel(cand.rating)}
                    </div>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="text-center">
                      <div className="text-[10px] text-slate-500">{selectedMeta.keyAttr}</div>
                      <div className={`font-mono-num text-lg font-bold ${attrColor(cand.rating)}`}>
                        {cand.rating}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-[10px] text-slate-500">{selectedMeta.secondaryAttr}</div>
                      <div className={`font-mono-num text-lg font-bold ${attrColor(cand.secondaryRating)}`}>
                        {cand.secondaryRating}
                      </div>
                    </div>
                    <div className="text-right min-w-[96px]">
                      <div className="text-[11px] font-mono-num text-white font-semibold">
                        {formatMoney(cand.hireFee)}
                      </div>
                      <div className="text-[10px] font-mono-num text-slate-400">
                        {formatMoney(cand.salary)}/sem
                      </div>
                    </div>
                    <button
                      disabled={!canAfford}
                      onClick={() => onHireStaff(selectedRole, cand)}
                      className={`px-3.5 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        canAfford
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Contratar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Relatório Automático dos Departamentos */}
      <div className="bg-[#0e1625] border border-slate-800 rounded-lg p-5 space-y-3">
        <div>
          <h3 className="font-display text-lg font-bold text-white">
            Relatório Automático da Comissão
          </h3>
          <p className="text-[11px] text-slate-400">
            Pareceres atualizados por cada departamento com base no elenco, tática, lesões, observações e base Sub-20.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {getStaffRecommendations(state).map((rec) => (
            <div
              key={rec.role}
              className="p-3.5 rounded-md bg-[#0b1220] border border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{rec.department}</span>
                <span
                  className={`text-[10px] font-semibold ${
                    rec.priority === 'alta'
                      ? 'text-rose-400'
                      : rec.priority === 'media'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }`}
                >
                  {rec.priority === 'alta' ? 'Atenção' : rec.priority === 'media' ? 'Sugestão' : 'OK'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{rec.message}</p>
              <div className="text-[10px] text-slate-500">— {rec.authorName}</div>
            </div>
          ))}
        </div>

        {onToggleDelegation && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <div className="text-[11px] font-semibold text-slate-400">
              Delegação Automática de Tarefas
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
              {([
                ['autoRenewYouth', 'Base: Renovar contratos ≤ 21 anos'],
                ['autoTrainingRecovery', 'Físico: Ativar Recuperação se fadigados'],
                ['autoKeepScoutsActive', 'Olheiros: Manter missões sempre ativas'],
              ] as const).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#0b1220] border border-slate-800 text-slate-200 cursor-pointer hover:border-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(state.delegations?.[key])}
                    onChange={() => onToggleDelegation(key)}
                    className="accent-emerald-500"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
