import { Club, SaveState, StaffMember, StaffRole, StaffState } from '../types/fm';

export interface StaffRoleMeta {
  role: StaffRole;
  title: string;
  shortTitle: string;
  keyAttr: string;
  secondaryAttr: string;
  impactLabel: (rating: number) => string;
  description: string;
}

export const STAFF_ROLE_META: Record<StaffRole, StaffRoleMeta> = {
  auxiliar: {
    role: 'auxiliar',
    title: 'Auxiliar Técnico',
    shortTitle: 'Auxiliar',
    keyAttr: 'Tática',
    secondaryAttr: 'Gestão',
    impactLabel: (r) => `+${r >= 16 ? 3 : r >= 12 ? 2 : r >= 8 ? 1 : 0}% familiaridade/sem.`,
    description: 'Acelera a assimilação tática do elenco e apoia na leitura do vestiário.',
  },
  preparador_fisico: {
    role: 'preparador_fisico',
    title: 'Preparador Físico',
    shortTitle: 'Prep. Físico',
    keyAttr: 'Condicionamento',
    secondaryAttr: 'Prevenção',
    impactLabel: (r) => `+${r >= 16 ? 3 : r >= 12 ? 2 : r >= 8 ? 1 : 0} cond./dia`,
    description: 'Melhora a recuperação física diária e a manutenção do ritmo de jogo.',
  },
  treinador_goleiros: {
    role: 'treinador_goleiros',
    title: 'Treinador de Goleiros',
    shortTitle: 'Goleiros',
    keyAttr: 'Defesas',
    secondaryAttr: 'Distribuição',
    impactLabel: (r) => `+${r >= 16 ? 12 : r >= 12 ? 8 : r >= 8 ? 4 : 0}% evol. GOL`,
    description: 'Potencializa o desenvolvimento técnico e reflexos dos goleiros do elenco.',
  },
  chefe_dm: {
    role: 'chefe_dm',
    title: 'Chefe do Dept. Médico',
    shortTitle: 'Chefe DM',
    keyAttr: 'Fisioterapia',
    secondaryAttr: 'Medicina Esp.',
    impactLabel: (r) => `-${r >= 16 ? 45 : r >= 12 ? 30 : r >= 8 ? 15 : 0}% risco de lesão`,
    description: 'Reduz lesões nos treinos e acelera a reabilitação de atletas no DM.',
  },
  chefe_olheiros: {
    role: 'chefe_olheiros',
    title: 'Chefe de Olheiros',
    shortTitle: 'Olheiros',
    keyAttr: 'Avaliação',
    secondaryAttr: 'Rede Global',
    impactLabel: (r) => `+${r >= 16 ? 15 : r >= 12 ? 10 : r >= 8 ? 5 : 0}% veloc. scout`,
    description: 'Agiliza as missões de observação e relatórios em todos os continentes.',
  },
  diretor_base: {
    role: 'diretor_base',
    title: 'Diretor da Base',
    shortTitle: 'Dir. Base',
    keyAttr: 'Trabalho Jovens',
    secondaryAttr: 'Potencial',
    impactLabel: (r) => `+${r >= 16 ? 14 : r >= 12 ? 9 : r >= 8 ? 4 : 0}% evol. Sub-20`,
    description: 'Acelera a evolução dos talentos das categorias de base Sub-20.',
  },
};

export const ALL_STAFF_ROLES: StaffRole[] = [
  'auxiliar',
  'preparador_fisico',
  'treinador_goleiros',
  'chefe_dm',
  'chefe_olheiros',
  'diretor_base',
];

const FIRST_NAMES_BR = [
  'Ricardo', 'Fernando', 'Maurício', 'Eduardo', 'Paulo', 'Cláudio', 'Roberto', 'Sérgio',
  'Marcelo', 'Renato', 'Gustavo', 'Alexandre', 'Rogério', 'Márcio', 'Fábio', 'André',
];
const LAST_NAMES_BR = [
  'Mendes', 'Almeida', 'Carvalho', 'Silveira', 'Ribeiro', 'Teixeira', 'Nogueira', 'Cavalcante',
  'Oliveira', 'Monteiro', 'Barros', 'Pinto', 'Azevedo', 'Barbosa', 'Fonseca', 'Rezende',
];
const FIRST_NAMES_INTL = [
  'Carlos', 'Javier', 'Matteo', 'Lorenzo', 'Thomas', 'Stefan', 'Rui', 'Tiago',
  'James', 'David', 'Olivier', 'Hendrik', 'Diego', 'Martín', 'Lukas', 'Marco',
];
const LAST_NAMES_INTL = [
  'Navarro', 'Bianchi', 'Richter', 'Ferreira', 'Laurent', 'Bakker', 'Morales', 'Serrano',
  'Bennett', 'Hughes', 'Fontana', 'Keller', 'Castro', 'Duarte', 'Vidal', 'Moreno',
];
const NATIONALITIES_INTL = ['Portugal', 'Espanha', 'Itália', 'Alemanha', 'Argentina', 'Uruguai', 'Inglaterra', 'Holanda', 'França'];

const SPECIALTIES: Record<StaffRole, string[]> = {
  auxiliar: ['Organização Defensiva', 'Transições Rápidas', 'Posse e Construção', 'Bola Parada'],
  preparador_fisico: ['Prevenção Muscular', 'Alta Intensidade', 'Recuperação Pós-Jogo', 'Pré-Temporada'],
  treinador_goleiros: ['Jogo com os Pés', 'Reflexos Curtos', 'Saídas Aéreas', 'Pênaltis'],
  chefe_dm: ['Reabilitação Acelerada', 'Biomecânica', 'Controle de Carga', 'Traumatologia'],
  chefe_olheiros: ['América do Sul', 'Europa Ocidental', 'Mercado Sub-21', 'Barganha e Livres'],
  diretor_base: ['Desenvolvimento Técnico', 'Transição Sub-20', 'Mentalidade Vencedora', 'Captação Regional'],
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function makeStaffMember(
  club: Club,
  role: StaffRole,
  tierOffset: number,
  seedKey: string,
  isCandidate: boolean,
  seasonYear: number
): StaffMember {
  const h = hashStr(`${club.id}_${role}_${seedKey}`);
  const isBrazil = club.country === 'Brasil' && (h % 4 !== 0 || club.reputation < 78);
  const fList = isBrazil ? FIRST_NAMES_BR : FIRST_NAMES_INTL;
  const lList = isBrazil ? LAST_NAMES_BR : LAST_NAMES_INTL;
  const name = `${fList[h % fList.length]} ${lList[(h >>> 4) % lList.length]}`;
  const nationality = isBrazil ? 'Brasil' : NATIONALITIES_INTL[(h >>> 7) % NATIONALITIES_INTL.length];
  const age = 34 + ((h >>> 5) % 28);

  const baseRating = clamp(Math.round((club.reputation - 30) * 0.25) + 4 + tierOffset, 5, 20);
  const secondaryRating = clamp(baseRating + ((h % 5) - 2), 5, 20);
  const specs = SPECIALTIES[role];
  const specialty = specs[(h >>> 9) % specs.length];

  const baseWeekly = club.wageBudget > 0 ? club.wageBudget * 0.012 : 4500;
  const ratingMult = 0.55 + (baseRating / 20) * 1.1;
  const salary = Math.max(800, Math.round((baseWeekly * ratingMult) / 100) * 100);
  const hireFee = isCandidate ? Math.round(salary * (8 + baseRating * 0.8)) : 0;

  return {
    id: `staff_${role}_${h}_${isCandidate ? 'cand' : 'cur'}`,
    name,
    nationality,
    age,
    role,
    rating: baseRating,
    secondaryRating,
    salary,
    hireFee,
    contractUntil: seasonYear + 1 + (h % 3),
    specialty,
  };
}

export function generateStaffState(club: Club, seasonYear: number, currentDate: string): StaffState {
  const members = {} as Record<StaffRole, StaffMember>;
  const candidates = {} as Record<StaffRole, StaffMember[]>;

  ALL_STAFF_ROLES.forEach((role) => {
    members[role] = makeStaffMember(club, role, 0, `init_${seasonYear}`, false, seasonYear);
    candidates[role] = [
      makeStaffMember(club, role, 1, `cand1_${currentDate}`, true, seasonYear),
      makeStaffMember(club, role, 3, `cand2_${currentDate}`, true, seasonYear),
      makeStaffMember(club, role, 5, `cand3_${currentDate}`, true, seasonYear),
    ];
  });

  return {
    clubId: club.id,
    members,
    candidates,
    lastRefreshDate: currentDate,
  };
}

export function ensureStaffState(state: SaveState): StaffState {
  const club = state.clubs[state.manager.clubId];
  if (!state.staff || state.staff.clubId !== club.id) {
    state.staff = generateStaffState(club, state.seasonYear, state.currentDate);
  }
  return state.staff;
}

export function refreshStaffCandidates(state: SaveState): void {
  const club = state.clubs[state.manager.clubId];
  const staff = ensureStaffState(state);
  const stamp = `${state.currentDate}_${Math.floor(Math.random() * 9999)}`;
  ALL_STAFF_ROLES.forEach((role) => {
    staff.candidates[role] = [
      makeStaffMember(club, role, 0, `r1_${stamp}`, true, state.seasonYear),
      makeStaffMember(club, role, 2, `r2_${stamp}`, true, state.seasonYear),
      makeStaffMember(club, role, 4, `r3_${stamp}`, true, state.seasonYear),
    ];
  });
  staff.lastRefreshDate = state.currentDate;
}

export function getStaffBonuses(state: SaveState) {
  const members = state.staff?.members;
  if (!members || state.staff?.clubId !== state.manager.clubId) {
    return {
      famBonus: 0,
      recoveryBonus: 0,
      gkGrowthBonus: 0,
      injuryRiskMult: 1,
      extraHealChance: 0,
      scoutSpeedBonus: 0,
      youthGrowthBonus: 0,
    };
  }

  const aux = members.auxiliar?.rating || 10;
  const fis = members.preparador_fisico?.rating || 10;
  const gol = members.treinador_goleiros?.rating || 10;
  const dm = members.chefe_dm?.rating || 10;
  const olh = members.chefe_olheiros?.rating || 10;
  const bas = members.diretor_base?.rating || 10;

  return {
    famBonus: aux >= 16 ? 3 : aux >= 12 ? 2 : aux >= 8 ? 1 : 0,
    recoveryBonus: fis >= 16 ? 3 : fis >= 12 ? 2 : fis >= 8 ? 1 : 0,
    gkGrowthBonus: gol >= 16 ? 0.12 : gol >= 12 ? 0.08 : gol >= 8 ? 0.04 : 0,
    injuryRiskMult: dm >= 16 ? 0.55 : dm >= 12 ? 0.7 : dm >= 8 ? 0.85 : 1,
    extraHealChance: dm >= 16 ? 0.25 : dm >= 12 ? 0.15 : dm >= 8 ? 0.06 : 0,
    scoutSpeedBonus: olh >= 16 ? 15 : olh >= 12 ? 10 : olh >= 8 ? 5 : 0,
    youthGrowthBonus: bas >= 16 ? 0.14 : bas >= 12 ? 0.09 : bas >= 8 ? 0.04 : 0,
  };
}

export interface StaffRecommendation {
  role: StaffRole;
  authorName: string;
  department: string;
  priority: 'alta' | 'media' | 'info';
  message: string;
}

export function getStaffRecommendations(state: SaveState): StaffRecommendation[] {
  const club = state.clubs[state.manager.clubId];
  if (!club) return [];
  const staff = state.staff?.clubId === club.id ? state.staff : undefined;
  const squad = Object.values(state.players).filter((p) => p.clubId === club.id);
  const tactics = state.tactics[club.id];
  const recs: StaffRecommendation[] = [];

  const memberName = (role: StaffRole) =>
    staff?.members?.[role]?.name || STAFF_ROLE_META[role].shortTitle;

  // Auxiliar Técnico: familiaridade tática e setor mais fraco
  const fam = tactics?.familiarity ?? 70;
  if (fam < 78) {
    recs.push({
      role: 'auxiliar',
      authorName: memberName('auxiliar'),
      department: 'Auxiliar Técnico',
      priority: 'alta',
      message: `Familiaridade tática em ${fam}%. Priorize treinos táticos nesta semana para consolidar o esquema ${tactics?.formation || '4-3-3'}.`,
    });
  } else {
    recs.push({
      role: 'auxiliar',
      authorName: memberName('auxiliar'),
      department: 'Auxiliar Técnico',
      priority: 'info',
      message: `Equipe bem adaptada ao esquema ${tactics?.formation || '4-3-3'} (${fam}% de familiaridade). Bom momento para ajustar foco individual.`,
    });
  }

  // Preparador Físico: atletas fatigados
  const tired = squad.filter((p) => p.injuryDays <= 0 && p.condition < 78);
  if (tired.length > 0) {
    recs.push({
      role: 'preparador_fisico',
      authorName: memberName('preparador_fisico'),
      department: 'Preparação Física',
      priority: tired.length >= 3 ? 'alta' : 'media',
      message: `${tired.length} atleta(s) com condição abaixo de 78% (${tired
        .slice(0, 2)
        .map((p) => `${p.name} ${p.condition}%`)
        .join(', ')}). Considere rodízio ou treino de recuperação.`,
    });
  } else {
    recs.push({
      role: 'preparador_fisico',
      authorName: memberName('preparador_fisico'),
      department: 'Preparação Física',
      priority: 'info',
      message: 'Elenco fisicamente inteiro e pronto para suportar intensidade normal nos treinos.',
    });
  }

  // Chefe do DM: lesões ativas e pendentes de regularização
  const injured = squad.filter((p) => p.injuryDays > 0);
  const pendingReg = squad.filter((p) => p.pendingRegistration);
  if (injured.length > 0) {
    recs.push({
      role: 'chefe_dm',
      authorName: memberName('chefe_dm'),
      department: 'Depto. Médico',
      priority: injured.length >= 3 ? 'alta' : 'media',
      message: `${injured.length} atleta(s) no DM cumprindo alta automática (${injured
        .slice(0, 2)
        .map((p) => `${p.name}: ${p.injuryDays}d`)
        .join(', ')}).`,
    });
  } else if (pendingReg.length > 0) {
    recs.push({
      role: 'chefe_dm',
      authorName: memberName('chefe_dm'),
      department: 'Registros / DM',
      priority: 'media',
      message: `${pendingReg.length} atleta(s) aguardam regularização no BID para liberação de jogo.`,
    });
  } else {
    recs.push({
      role: 'chefe_dm',
      authorName: memberName('chefe_dm'),
      department: 'Depto. Médico',
      priority: 'info',
      message: 'Departamento médico zerado. Nenhum atleta em tratamento no momento.',
    });
  }

  // Treinador de Goleiros
  const gks = squad.filter((p) => p.position === 'GOL').sort((a, b) => b.overall - a.overall);
  recs.push({
    role: 'treinador_goleiros',
    authorName: memberName('treinador_goleiros'),
    department: 'Goleiros',
    priority: gks.length < 2 ? 'alta' : 'info',
    message:
      gks.length < 2
        ? `Atenção: apenas ${gks.length} goleiro no elenco principal. Recomendamos buscar opção imediata.`
        : `Meta protegida com ${gks.length} goleiros (titular: ${gks[0].name}, OVR ${gks[0].overall}).`,
  });

  // Chefe de Olheiros: posição com menor média ou menor profundidade
  const sectors: { label: string; list: typeof squad }[] = [
    { label: 'Defesa', list: squad.filter((p) => ['ZAG', 'LE', 'LD'].includes(p.position)) },
    { label: 'Meio-campo', list: squad.filter((p) => ['VOL', 'MC', 'ME', 'MD', 'MEI'].includes(p.position)) },
    { label: 'Ataque', list: squad.filter((p) => ['PE', 'PD', 'ATA'].includes(p.position)) },
  ];
  const weakest = sectors
    .map((s) => ({
      label: s.label,
      avg: s.list.length ? Math.round(s.list.reduce((a, b) => a + b.overall, 0) / s.list.length) : 0,
      count: s.list.length,
    }))
    .sort((a, b) => a.avg - b.avg)[0];
  if (weakest) {
    recs.push({
      role: 'chefe_olheiros',
      authorName: memberName('chefe_olheiros'),
      department: 'Recrutamento',
      priority: weakest.count < 4 ? 'alta' : 'media',
      message: `Setor com menor média atual: ${weakest.label} (${weakest.count} atleta(s), média ${weakest.avg} OVR). Direcione observação para reforçar a área.`,
    });
  }

  // Diretor da Base: maior promessa Sub-20
  const youthList = Object.values(state.youthPlayers || {})
    .filter((y) => y.clubId === club.id)
    .sort((a, b) => b.potential - a.potential || b.overall - a.overall);
  if (youthList.length > 0) {
    const top = youthList[0];
    recs.push({
      role: 'diretor_base',
      authorName: memberName('diretor_base'),
      department: 'Categorias de Base',
      priority: top.overall >= 65 ? 'media' : 'info',
      message: `Destaque da base Sub-20: ${top.name} (${top.position}, ${top.age} anos, OVR ${top.overall} / POT ${top.potential}).`,
    });
  }

  return recs;
}

export function renewStaffContract(
  state: SaveState,
  role: StaffRole
): { ok: boolean; message: string } {
  const club = state.clubs[state.manager.clubId];
  const staff = ensureStaffState(state);
  const member = staff.members[role];
  if (!club || !member) return { ok: false, message: 'Profissional não encontrado.' };
  const maxYear = state.seasonYear + 5;
  if (member.contractUntil >= maxYear) {
    return { ok: false, message: `${member.name} já possui contrato no limite máximo (${maxYear}).` };
  }
  const raise = Math.max(500, Math.round((member.salary * 0.12) / 250) * 250);
  const signingBonus = Math.round(member.salary * 4);
  if (club.balance < signingBonus) {
    return { ok: false, message: 'Saldo em caixa insuficiente para o bônus de renovação.' };
  }
  club.balance -= signingBonus;
  member.salary += raise;
  member.contractUntil = Math.min(maxYear, Math.max(member.contractUntil, state.seasonYear) + 2);
  return {
    ok: true,
    message: `Contrato de ${member.name} renovado até ${member.contractUntil}.`,
  };
}

export function fireStaffMember(
  state: SaveState,
  role: StaffRole
): { ok: boolean; message: string } {
  const club = state.clubs[state.manager.clubId];
  const staff = ensureStaffState(state);
  const member = staff.members[role];
  if (!club || !member) return { ok: false, message: 'Profissional não encontrado.' };
  const severance = Math.round(member.salary * 8);
  if (club.balance < severance) {
    return { ok: false, message: 'Saldo insuficiente para arcar com a rescisão contratual.' };
  }
  club.balance -= severance;
  const firedName = member.name;
  // Promote interim internal staff member so the department remains functional
  const interim = makeStaffMember(club, role, -2, `interim_${state.currentDate}_${Math.floor(Math.random() * 999)}`, false, state.seasonYear);
  interim.name = `${interim.name} (Int.)`;
  staff.members[role] = interim;
  return {
    ok: true,
    message: `${firedName} desligado. ${interim.name} assumiu interinamente.`,
  };
}

export function evaluateStaffAtSeasonEnd(state: SaveState, newYear: number): string[] {
  const club = state.clubs[state.manager.clubId];
  if (!club || !state.staff || state.staff.clubId !== club.id) return [];
  const alerts: string[] = [];
  ALL_STAFF_ROLES.forEach((role) => {
    const m = state.staff!.members[role];
    if (!m) return;
    // Slight realistic progression/decline based on age
    if (m.age < 58 && Math.random() < 0.25) {
      m.rating = clamp(m.rating + 1, 5, 20);
    } else if (m.age >= 63 && Math.random() < 0.2) {
      m.rating = clamp(m.rating - 1, 5, 20);
    }
    m.age += 1;
    if (m.contractUntil <= newYear) {
      alerts.push(`${m.name} (${STAFF_ROLE_META[role].shortTitle}) — contrato vence em ${m.contractUntil}`);
    }
  });
  return alerts;
}


