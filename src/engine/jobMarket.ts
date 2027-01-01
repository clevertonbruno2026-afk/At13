import { Club, GameDifficulty, JobMarketState, JobVacancy, SaveState } from '../types/fm';
import { LEAGUES } from '../data/clubs';
import { formatMoney, getPlayerPersonality } from './attributes';

export function getClubTier(club: Club | undefined): number {
  if (!club) return 4;
  const lg = LEAGUES[club.leagueId];
  if (lg?.tier) return lg.tier;
  if (club.reputation >= 82) return 1;
  if (club.reputation >= 68) return 2;
  if (club.reputation >= 55) return 3;
  return 4;
}

const COACH_NAMES: Record<string, string[]> = {
  Brasil: [
    'Tite',
    'Mano Menezes',
    'Cuca',
    'Renato Gaúcho',
    'Odair Hellmann',
    'Roger Machado',
    'Vojvoda',
    'Fernando Diniz',
    'Lisca',
    'Eduardo Coudet',
    'Thiago Carpini',
    'Claudio Tencati',
    'Fábio Carille',
    'Jair Ventura',
    'Guto Ferreira',
  ],
  Argentina: [
    'Diego Martínez',
    'Kily González',
    'Eduardo Domínguez',
    'Frank Kudelka',
    'Gabriel Milito',
    'Gustavo Quinteros',
    'Rubén Darío Insúa',
    'Néstor Gorosito',
    'Sebastián Domínguez',
    'Lucas Pusineri',
  ],
  Inglaterra: [
    'Graham Potter',
    'Gary O’Neil',
    'Russell Martin',
    'Steve Cooper',
    'Michael Carrick',
    'Sean Dyche',
    'Frank Lampard',
    'Scott Parker',
    'Rob Edwards',
  ],
  Espanha: [
    'Quique Sánchez Flores',
    'Xavi García Pimienta',
    'José Bordalás',
    'Imanol Alguacil',
    'Julen Lopetegui',
    'Raúl González',
    'Francisco',
    'Míchel',
  ],
  Itália: [
    'Massimiliano Allegri',
    'Stefano Pioli',
    'Maurizio Sarri',
    'Ivan Jurić',
    'Alberto Gilardino',
    'Roberto D’Aversa',
    'Eusebio Di Francesco',
    'Paulo Sousa',
  ],
  Alemanha: [
    'Niko Kovač',
    'Urs Fischer',
    'Roger Schmidt',
    'Steffen Baumgart',
    'Pellegrino Matarazzo',
    'Edin Terzić',
    'Bo Svensson',
  ],
  França: [
    'Bruno Génésio',
    'Christophe Galtier',
    'Will Still',
    'Antoine Kombouaré',
    'Franck Haise',
    'Régis Le Bris',
    'Philippe Montanier',
  ],
  default: [
    'Héctor Cúper',
    'Ricardo Zielinski',
    'Guillermo Farré',
    'Jorge Almirón',
    'Martín Anselmi',
    'Alfredo Arias',
    'Pablo Repetto',
    'Álvaro Gutiérrez',
    'Julio Vaccari',
  ],
};

const LOWER_TIER_COACH_NAMES: Record<string, string[]> = {
  Brasil: [
    'Maurício Barbieri',
    'Allan Aal',
    'Marcelo Cabo',
    'Itamar Schülle',
    'Hélio dos Anjos',
    'Mozart',
    'Felipe Conceição',
    'Roberto Fonseca',
    'Dado Cavalcanti',
    'Léo Condé',
    'Ricardo Catalá',
    'Gilson Kleina',
  ],
  default: [
    'Martín Palermo',
    'Pablo Guede',
    'Néstor Clausen',
    'Diego Cagna',
    'Cristian Fabbiani',
    'Walter Erviti',
    'Fabián Bustos',
    'Marcelo Méndez',
  ],
};

function pickCoachName(country: string, clubReputation = 70): string {
  if (clubReputation < 64) {
    const lowPool = LOWER_TIER_COACH_NAMES[country] || LOWER_TIER_COACH_NAMES.default;
    return lowPool[Math.floor(Math.random() * lowPool.length)];
  }
  const pool = COACH_NAMES[country] || COACH_NAMES.default;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function countManagerTrophies(state: SaveState): number {
  const hist = state.jobMarket?.history || [];
  return state.trophies.filter((t) => {
    const trophyYear = parseInt(String(t.year).slice(0, 4), 10);
    if (!Number.isFinite(trophyYear)) return false;
    return hist.some((h) => {
      if (h.clubId !== t.clubId) return false;
      const startYear = parseInt(String(h.startDate).slice(0, 4), 10) || state.seasonYear;
      const endYear = h.endDate ? parseInt(String(h.endDate).slice(0, 4), 10) : state.seasonYear;
      return trophyYear >= startYear && trophyYear <= endYear;
    });
  }).length;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function estimateManagerSalary(reputation: number): number {
  const base = 3_000 + Math.pow(Math.max(15, reputation) / 10, 2.35) * 450;
  return Math.round(base / 500) * 500;
}

export function getManagerLicense(state: SaveState): {
  code: string;
  label: string;
  nextLabel?: string;
} {
  const rep = state.manager.reputation;
  const played = state.careerStats.played;
  const trophies = countManagerTrophies(state);

  if (rep >= 85 && played >= 30 && trophies >= 1) {
    return { code: 'FIFA PRO', label: 'Licença FIFA PRO' };
  }
  if (rep >= 75 && played >= 20) {
    return { code: 'PRO', label: 'Licença Continental PRO', nextLabel: 'FIFA PRO (rep. 85+, 30j, título)' };
  }
  if (rep >= 65 && played >= 12) {
    return { code: 'NAC A', label: 'Licença Nacional A', nextLabel: 'Continental PRO (rep. 75+, 20j)' };
  }
  if (rep >= 55 && played >= 6) {
    return { code: 'NAC B', label: 'Licença Nacional B', nextLabel: 'Nacional A (rep. 65+, 12j)' };
  }
  return { code: 'NAC C', label: 'Licença Nacional C', nextLabel: 'Nacional B (rep. 55+, 6j)' };
}

export function getBoardStatus(
  confidence: number
): JobMarketState['boardStatus'] {
  if (confidence >= 70) return 'seguro';
  if (confidence >= 48) return 'estavel';
  if (confidence >= 30) return 'pressionado';
  if (confidence >= 15) return 'critico';
  return 'demitido';
}

export function getBoardStatusLabel(
  status: JobMarketState['boardStatus']
): string {
  switch (status) {
    case 'seguro':
      return 'Seguro';
    case 'estavel':
      return 'Estável';
    case 'pressionado':
      return 'Pressionado';
    case 'critico':
      return 'Por um fio';
    case 'demitido':
      return 'Demitido';
  }
}

export function getGameDifficulty(state: SaveState): GameDifficulty {
  return state.difficulty || state.jobMarket?.difficulty || 'realista_fm';
}

export function getDifficultyMeta(diff: GameDifficulty): {
  label: string;
  boardPenaltyMult: number;
  repGainMult: number;
  hireChanceOffset: number;
  summary: string;
} {
  if (diff === 'equilibrado') {
    return {
      label: 'Equilibrado',
      boardPenaltyMult: 0.78,
      repGainMult: 1.25,
      hireChanceOffset: 0.14,
      summary: 'Diretoria mais paciente, evolução de reputação acelerada e entrevistas mais acessíveis.',
    };
  }
  if (diff === 'hardcore') {
    return {
      label: 'Hardcore (Lenda)',
      boardPenaltyMult: 1.32,
      repGainMult: 0.72,
      hireChanceOffset: -0.15,
      summary: 'Cobrança máxima da diretoria, crescimento lento de reputação e grandes clubes exigem títulos.',
    };
  }
  return {
    label: 'Realista (FM)',
    boardPenaltyMult: 1.0,
    repGainMult: 1.0,
    hireChanceOffset: 0,
    summary: 'Equilíbrio autêntico do FM: reputação real define quem contrata você e derrotas pesam no cargo.',
  };
}

export function estimateHireChance(
  state: SaveState,
  club: Club
): { chance: number; label: 'Alta' | 'Média' | 'Baixa' | 'Muito Difícil'; minRep: number } {
  const jm = ensureJobMarketState(state);
  const diff = getGameDifficulty(state);
  const diffMeta = getDifficultyMeta(diff);
  const minRep = Math.max(25, club.reputation - 10);
  const repGap = state.manager.reputation - club.reputation;
  const winRate =
    state.careerStats.played > 0
      ? state.careerStats.won / state.careerStats.played
      : 0.42;

  let chance = 0.5 + repGap * 0.028 + (winRate - 0.48) * 0.55 + diffMeta.hireChanceOffset;

  // Hard FM-style reputation ceiling: unknown coaches almost never jump straight to superclubs
  if (repGap < -25) chance -= 0.45;
  else if (repGap < -16) chance -= 0.28;

  // Division-jump realism: jumping 2+ tiers up from current club requires proven top reputation
  const repImpliedTier = state.manager.reputation >= 80 ? 1 : state.manager.reputation >= 66 ? 2 : state.manager.reputation >= 55 ? 3 : 4;
  const userClub = !jm.isUnemployed ? state.clubs[state.manager.clubId] : undefined;
  const userTier = userClub ? getClubTier(userClub) : repImpliedTier;
  const targetTier = getClubTier(club);
  const tierJump = userTier - targetTier; // positive = moving up divisions
  if (tierJump >= 3 && state.manager.reputation < 78) chance -= 0.35;
  else if (tierJump >= 2 && state.manager.reputation < 68) chance -= 0.22;

  // Recent sacking leaves a short stain in the market
  if (jm.lastSackedDate) {
    const daysSinceSack = Math.floor(
      (new Date(state.currentDate + 'T12:00:00').getTime() -
        new Date(jm.lastSackedDate + 'T12:00:00').getTime()) /
        86400000
    );
    if (daysSinceSack < 30 && club.reputation > state.manager.reputation + 5) {
      chance -= 0.22;
    }
  }

  // Proven trophy winner bonus (only trophies won during manager's tenure)
  const userTrophies = countManagerTrophies(state);
  chance += Math.min(0.18, userTrophies * 0.05);

  if (jm.isUnemployed && club.reputation <= state.manager.reputation - 4) {
    chance += 0.16;
  }

  chance = Math.max(0.02, Math.min(0.95, chance));
  const label: 'Alta' | 'Média' | 'Baixa' | 'Muito Difícil' =
    chance >= 0.7 ? 'Alta' : chance >= 0.45 ? 'Média' : chance >= 0.2 ? 'Baixa' : 'Muito Difícil';
  return { chance, label, minRep };
}

function createVacancy(
  club: Club,
  date: string,
  reason: JobVacancy['reason']
): JobVacancy {
  const pressure: JobVacancy['pressure'] =
    club.reputation >= 80 ? 'Alta' : club.reputation >= 58 ? 'Média' : 'Baixa';
  return {
    id: `vac_${club.id}_${date}_${Math.floor(Math.random() * 999)}`,
    clubId: club.id,
    reason,
    openedDate: date,
    previousCoach: pickCoachName(club.country, club.reputation),
    weeklySalary: estimateManagerSalary(club.reputation),
    pressure,
    applied: false,
    minReputation: Math.max(25, club.reputation - 10),
  };
}

export function ensureJobMarketState(state: SaveState): JobMarketState {
  if (state.jobMarket && Array.isArray(state.jobMarket.vacancies)) {
    return state.jobMarket;
  }

  const userClub = state.clubs[state.manager.clubId];
  const allOthers = Object.values(state.clubs).filter(
    (c) => c.id !== state.manager.clubId
  );

  // Pick a varied set of 8 initial vacancies across active countries
  const shuffled = [...allOthers].sort(() => Math.random() - 0.5);
  const picked: Club[] = [];
  const usedCountries = new Set<string>();
  for (const c of shuffled) {
    if (picked.length >= 8) break;
    if (picked.length < 4 && usedCountries.has(c.country)) continue;
    picked.push(c);
    usedCountries.add(c.country);
  }

  const reasons: JobVacancy['reason'][] = [
    'demissao',
    'cargo_aberto',
    'transferencia',
    'aposentadoria',
  ];
  const vacancies = picked.map((c, idx) =>
    createVacancy(c, state.currentDate, reasons[idx % reasons.length])
  );

  const carousel = vacancies.slice(0, 4).map((v) => {
    const c = state.clubs[v.clubId];
    return {
      id: `car_init_${v.clubId}`,
      date: state.currentDate,
      clubId: v.clubId,
      clubName: c?.shortName || v.clubId,
      type: 'demissao' as const,
      coachName: v.previousCoach,
      detail:
        v.reason === 'aposentadoria'
          ? 'Encerrou o ciclo e deixou o comando técnico vago.'
          : v.reason === 'transferencia'
          ? 'Aceitou proposta de outro clube e liberou a vaga.'
          : 'Demitido após avaliação negativa da diretoria.',
    };
  });

  const jm: JobMarketState = {
    vacancies,
    history: userClub
      ? [
          {
            clubId: userClub.id,
            clubName: userClub.shortName,
            startDate: state.currentDate,
            played: state.careerStats.played,
            won: state.careerStats.won,
            drawn: state.careerStats.drawn,
            lost: state.careerStats.lost,
            reason: 'atual',
          },
        ]
      : [],
    carousel,
    isUnemployed: false,
    lastEvaluatedDate: state.currentDate,
    boardStatus: getBoardStatus(userClub?.boardConfidence ?? 75),
    ultimatumSent: false,
    userSalary: estimateManagerSalary(userClub?.reputation ?? 60),
    userContractUntil: state.seasonYear + 2,
    difficulty: state.difficulty || 'realista_fm',
  };
  state.jobMarket = jm;
  return jm;
}

function sendClubOfferMessage(
  state: SaveState,
  club: Club,
  weeklySalary: number,
  years: number,
  isHeadhunt: boolean
): void {
  state.inbox.unshift({
    id: `msg_club_offer_${club.id}_${state.currentDate}_${Date.now()}`,
    date: state.currentDate,
    from: `Diretoria — ${club.name}`,
    role: 'Proposta Oficial de Técnico',
    subject: isHeadhunt
      ? `Convite: ${club.shortName} quer você como treinador`
      : `Oferta de contrato: ${club.shortName}`,
    body: `${
      isHeadhunt
        ? `A direção do ${club.name} está impressionada com o seu desempenho e decidiu fazer uma proposta direta para você assumir o comando técnico.`
        : `Após analisar sua candidatura e seu histórico, a diretoria do ${club.name} aprovou sua contratação como treinador principal.`
    }\n\nSalário semanal: ${formatMoney(weeklySalary)}\nDuração: ${years} anos\nOrçamento de transferências: ${formatMoney(club.transferBudget)}\nObjetivo: ${club.objective}.`,
    category: 'diretoria',
    read: false,
    important: true,
    action: {
      type: 'club_offer',
      clubId: club.id,
      clubName: club.shortName,
      weeklySalary,
      years,
      transferBudget: club.transferBudget,
      status: 'pending',
    },
  });
}

export function sackUserManager(state: SaveState, customReason?: string): void {
  const jm = ensureJobMarketState(state);
  const oldClub = state.clubs[state.manager.clubId];
  if (!oldClub) return;

  // Close current history entry
  const curEntry = jm.history.find((h) => !h.endDate);
  if (curEntry) {
    curEntry.endDate = state.currentDate;
    curEntry.reason = 'demitido';
  }

  // Open vacancy at the club the user left & log carousel
  const newCoach = pickCoachName(oldClub.country, oldClub.reputation);
  jm.carousel.unshift({
    id: `car_sack_user_${Date.now()}`,
    date: state.currentDate,
    clubId: oldClub.id,
    clubName: oldClub.shortName,
    type: 'demissao',
    coachName: state.manager.name,
    detail: customReason || 'Demitido pela diretoria devido aos maus resultados.',
  });
  jm.carousel.unshift({
    id: `car_rep_user_${Date.now() + 1}`,
    date: state.currentDate,
    clubId: oldClub.id,
    clubName: oldClub.shortName,
    type: 'contratacao',
    coachName: newCoach,
    detail: 'Assume interinamente após a saída do antigo treinador.',
  });
  if (jm.carousel.length > 35) jm.carousel = jm.carousel.slice(0, 35);

  jm.isUnemployed = true;
  jm.boardStatus = 'demitido';
  jm.ultimatumSent = false;
  jm.lastSackedDate = state.currentDate;
  const diffMeta = getDifficultyMeta(getGameDifficulty(state));
  const repLoss = Math.round((oldClub.reputation >= 78 ? 14 : 10) * diffMeta.boardPenaltyMult);
  state.manager.reputation = Math.max(18, state.manager.reputation - repLoss);
  oldClub.boardConfidence = 68;

  state.inbox.unshift({
    id: `msg_sacked_${oldClub.id}_${state.currentDate}`,
    date: state.currentDate,
    from: `Conselho — ${oldClub.name}`,
    role: 'Comunicado Oficial',
    subject: `DEMISSÃO: Você foi desligado do comando do ${oldClub.shortName}`,
    body: `A diretoria do ${oldClub.name} decidiu encerrar seu vínculo com o clube imediatamente.\n\n${
      customReason ||
      'A sequência de resultados abaixo do esperado comprometeu os objetivos da temporada.'
    }\n\nSua reputação caiu ${repLoss} pontos (agora ${state.manager.reputation}/100). Você está livre no mercado: procure vagas compatíveis com seu nível em Empregos e reconquiste seu espaço.`,
    category: 'diretoria',
    read: false,
    important: true,
  });

  // Realistic FM fallout: no free handouts from big clubs!
  // Only open 2–3 new realistic vacancies at smaller/rebuilding clubs so the user can rebuild career by applying.
  const rebuildClubs = Object.values(state.clubs)
    .filter((c) => c.id !== oldClub.id && c.reputation <= Math.max(48, state.manager.reputation + 2))
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);

  rebuildClubs.forEach((c) => {
    if (!jm.vacancies.some((v) => v.clubId === c.id)) {
      jm.vacancies.unshift(createVacancy(c, state.currentDate, 'cargo_aberto'));
    }
  });
}

export function resignUserClub(state: SaveState): void {
  const jm = ensureJobMarketState(state);
  const oldClub = state.clubs[state.manager.clubId];
  if (!oldClub || jm.isUnemployed) return;

  const curEntry = jm.history.find((h) => !h.endDate);
  if (curEntry) {
    curEntry.endDate = state.currentDate;
    curEntry.reason = 'pediu_demissao';
  }

  jm.vacancies.unshift(createVacancy(oldClub, state.currentDate, 'cargo_aberto'));
  jm.carousel.unshift({
    id: `car_resign_${Date.now()}`,
    date: state.currentDate,
    clubId: oldClub.id,
    clubName: oldClub.shortName,
    type: 'demissao',
    coachName: state.manager.name,
    detail: 'Pediu demissão e deixou o comando técnico livre no mercado.',
  });
  if (jm.carousel.length > 35) jm.carousel = jm.carousel.slice(0, 35);

  jm.isUnemployed = true;
  jm.boardStatus = 'seguro';
  jm.ultimatumSent = false;

  state.inbox.unshift({
    id: `msg_resign_${oldClub.id}_${state.currentDate}`,
    date: state.currentDate,
    from: `Conselho — ${oldClub.name}`,
    role: 'Comunicado Oficial',
    subject: `Pedido de demissão aceito: saída do ${oldClub.shortName}`,
    body: `A diretoria aceitou o seu pedido de demissão do ${oldClub.name}. Agradecemos pelos serviços prestados e desejamos sucesso no próximo desafio.\n\nAcesse a aba Empregos para buscar um novo clube.`,
    category: 'diretoria',
    read: false,
    important: true,
  });
}

export function evaluateUserBoardConfidence(
  state: SaveState,
  result: 'win' | 'draw' | 'loss',
  oppReputation: number
): void {
  const jm = ensureJobMarketState(state);
  const club = state.clubs[state.manager.clubId];
  if (!club || jm.isUnemployed) return;

  // Update active club history
  const curEntry = jm.history.find((h) => !h.endDate);
  if (curEntry) {
    curEntry.played += 1;
    if (result === 'win') curEntry.won += 1;
    else if (result === 'draw') curEntry.drawn += 1;
    else curEntry.lost += 1;
  }

  const diffMeta = getDifficultyMeta(getGameDifficulty(state));
  const repDiff = club.reputation - oppReputation; // positive = we are stronger
  let boardDelta = 0;
  let fanDelta = 0;
  let repDelta = 0;

  if (result === 'win') {
    boardDelta = repDiff < -10 ? 7 : repDiff < 5 ? 5 : 3;
    fanDelta = repDiff < -10 ? 6 : 4;
    // Authentic FM reputation growth: slow and earned via upsets & consistency
    if (repDiff < -10) repDelta = 2 * diffMeta.repGainMult;
    else if (repDiff <= 4 && Math.random() < 0.7 * diffMeta.repGainMult) repDelta = 1;
    else if (Math.random() < 0.35 * diffMeta.repGainMult) repDelta = 1;
  } else if (result === 'draw') {
    boardDelta = repDiff > 14 ? -5 : repDiff > 6 ? -2 : repDiff < -10 ? 2 : 0;
    fanDelta = repDiff > 14 ? -4 : repDiff < -10 ? 2 : 0;
    if (repDiff > 16 && Math.random() < 0.45 * diffMeta.boardPenaltyMult) repDelta = -1;
  } else {
    boardDelta = repDiff > 12 ? -12 : repDiff > -5 ? -8 : -4;
    fanDelta = repDiff > 12 ? -11 : repDiff > -5 ? -7 : -3;
    if (repDiff > 10) repDelta = -2 * diffMeta.boardPenaltyMult;
    else if (repDiff > -6 && Math.random() < 0.6 * diffMeta.boardPenaltyMult) repDelta = -1;
  }

  if (boardDelta < 0) boardDelta = Math.round(boardDelta * diffMeta.boardPenaltyMult);
  if (fanDelta < 0) fanDelta = Math.round(fanDelta * diffMeta.boardPenaltyMult);

  state.manager.reputation = Math.max(15, Math.min(99, Math.round(state.manager.reputation + repDelta)));
  club.boardConfidence = Math.max(0, Math.min(100, club.boardConfidence + boardDelta));
  club.fanConfidence = Math.max(0, Math.min(100, club.fanConfidence + fanDelta));
  jm.boardStatus = getBoardStatus(club.boardConfidence);

  if (club.boardConfidence <= 12) {
    sackUserManager(state);
    return;
  }

  if (club.boardConfidence < 24 && !jm.ultimatumSent) {
    jm.ultimatumSent = true;
    Object.values(state.players).forEach((p) => {
      if (p.clubId !== club.id) return;
      const pers = getPlayerPersonality(p);
      const drop = pers.loyalty >= 15 || pers.pressure >= 15 ? 1 : pers.loyalty <= 9 ? 6 : 4;
      p.morale = Math.max(20, p.morale - drop);
    });
    state.inbox.unshift({
      id: `msg_ultimatum_${club.id}_${state.currentDate}`,
      date: state.currentDate,
      from: `Presidente — ${club.name}`,
      role: 'Ultimato da Diretoria',
      subject: `ULTIMATO: seu cargo no ${club.shortName} está em risco`,
      body: `A confiança da diretoria caiu para ${club.boardConfidence}%. A paciência da diretoria e da torcida chegou ao limite e a tensão já afeta o moral do vestiário.\n\nExigimos uma reação imediata nos próximos jogos, caso contrário seremos forçados a buscar um novo comando técnico.`,
      category: 'diretoria',
      read: false,
      important: true,
    });
  } else if (club.boardConfidence >= 48 && jm.ultimatumSent) {
    jm.ultimatumSent = false;
    Object.values(state.players).forEach((p) => {
      if (p.clubId !== club.id) return;
      p.morale = Math.min(100, p.morale + 4);
    });
    state.inbox.unshift({
      id: `msg_relief_${club.id}_${state.currentDate}`,
      date: state.currentDate,
      from: `Presidente — ${club.name}`,
      role: 'Apoio da Diretoria',
      subject: `Confiança recuperada no ${club.shortName}`,
      body: `Os últimos resultados devolveram tranquilidade ao vestiário e à diretoria (confiança em ${club.boardConfidence}%). Continue o bom trabalho!`,
      category: 'diretoria',
      read: false,
    });
  }
}

export function applyForVacancy(
  state: SaveState,
  vacancyId: string
): { ok: boolean; msg: string } {
  const jm = ensureJobMarketState(state);
  const vac = jm.vacancies.find((v) => v.id === vacancyId);
  if (!vac) return { ok: false, msg: 'Vaga não encontrada.' };
  if (vac.applied) return { ok: false, msg: 'Você já se candidatou a esta vaga.' };

  const club = state.clubs[vac.clubId];
  vac.applied = true;
  vac.interviewDecision = 'pending';
  vac.decisionDate = addDaysIso(state.currentDate, 2 + Math.floor(Math.random() * 2));

  state.inbox.unshift({
    id: `msg_app_${vac.id}`,
    date: state.currentDate,
    from: `RH — ${club?.name || vac.clubId}`,
    role: 'Candidatura Recebida',
    subject: `Candidatura confirmada: ${club?.shortName || vac.clubId}`,
    body: `Recebemos o seu currículo para o cargo de treinador do ${club?.name || vac.clubId}.\nNossa diretoria avaliará seu histórico e responderá em poucos dias (até ${vac.decisionDate.split('-').reverse().join('/')}).`,
    category: 'diretoria',
    read: false,
  });

  return { ok: true, msg: `Candidatura enviada ao ${club?.shortName || vac.clubId}!` };
}

export function hireUserAtClub(
  state: SaveState,
  clubId: string,
  weeklySalary: number,
  years: number
): boolean {
  const jm = ensureJobMarketState(state);
  const newClub = state.clubs[clubId];
  if (!newClub) return false;

  const oldClubId = state.manager.clubId;
  const oldClub = state.clubs[oldClubId];

  // Close previous history entry
  const curEntry = jm.history.find((h) => !h.endDate);
  if (curEntry) {
    curEntry.endDate = state.currentDate;
    curEntry.reason = jm.isUnemployed ? curEntry.reason || 'demitido' : 'transferencia';
  }

  // If moving directly from another club, leave a carousel note
  if (!jm.isUnemployed && oldClub && oldClub.id !== clubId) {
    jm.vacancies.unshift(createVacancy(oldClub, state.currentDate, 'transferencia'));
    jm.carousel.unshift({
      id: `car_leave_${oldClub.id}_${Date.now()}`,
      date: state.currentDate,
      clubId: oldClub.id,
      clubName: oldClub.shortName,
      type: 'demissao',
      coachName: state.manager.name,
      detail: `Deixou o clube para assumir o ${newClub.shortName}.`,
    });
  }

  state.manager.clubId = clubId;
  jm.isUnemployed = false;
  jm.ultimatumSent = false;
  jm.userSalary = weeklySalary;
  jm.userContractUntil = state.seasonYear + years;
  newClub.boardConfidence = 74;
  newClub.fanConfidence = 72;
  jm.boardStatus = 'seguro';

  jm.history.unshift({
    clubId: newClub.id,
    clubName: newClub.shortName,
    startDate: state.currentDate,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    reason: 'atual',
  });

  jm.vacancies = jm.vacancies.filter((v) => v.clubId !== clubId);

  jm.carousel.unshift({
    id: `car_hire_user_${clubId}_${Date.now()}`,
    date: state.currentDate,
    clubId: newClub.id,
    clubName: newClub.shortName,
    type: 'contratacao',
    coachName: state.manager.name,
    detail: `Assinou contrato de ${years} anos (${formatMoney(weeklySalary)}/sem).`,
  });
  if (jm.carousel.length > 35) jm.carousel = jm.carousel.slice(0, 35);

  // Resolve pending club offers
  state.inbox.forEach((m) => {
    if (m.action?.type === 'club_offer' && m.action.status === 'pending') {
      m.action.status = m.action.clubId === clubId ? 'accepted' : 'rejected';
    }
  });

  state.inbox.unshift({
    id: `msg_hire_welcome_${clubId}_${Date.now()}`,
    date: state.currentDate,
    from: `Presidente — ${newClub.name}`,
    role: 'Apresentação Oficial',
    subject: `Bem-vindo ao ${newClub.shortName}, ${state.manager.name}!`,
    body: `É oficial: você é o novo treinador do ${newClub.name}.\n\nContrato: ${years} anos · Salário: ${formatMoney(weeklySalary)}/sem\nObjetivo da diretoria: ${newClub.objective}\nOrçamento de transferências: ${formatMoney(newClub.transferBudget)}\n\nBoa sorte no ${newClub.stadium}!`,
    category: 'diretoria',
    read: false,
    important: true,
  });

  return true;
}

export function advanceJobMarketDay(state: SaveState): number {
  const jm = ensureJobMarketState(state);
  let msgs = 0;
  const date = state.currentDate;

  // 1) Resolve pending user job applications using realistic FM reputation & form gates
  for (const vac of jm.vacancies) {
    if (
      vac.applied &&
      vac.interviewDecision === 'pending' &&
      vac.decisionDate &&
      vac.decisionDate <= date
    ) {
      const club = state.clubs[vac.clubId];
      if (!club) continue;
      const evalRes = estimateHireChance(state, club);

      if (Math.random() < evalRes.chance) {
        vac.interviewDecision = 'offered';
        sendClubOfferMessage(state, club, vac.weeklySalary, 2, false);
        msgs++;
      } else {
        const repGap = state.manager.reputation - club.reputation;
        const reason =
          repGap < -14
            ? `A diretoria busca um treinador com reputação superior (recomendado: ${evalRes.minRep}+; sua atual: ${state.manager.reputation}).`
            : jm.lastSackedDate
            ? 'A recente demissão pesou contra na avaliação final do conselho.'
            : 'Desta vez, o conselho optou por outro perfil com histórico recente mais consolidado.';
        vac.interviewDecision = 'rejected';
        vac.rejectionReason = reason;
        state.inbox.unshift({
          id: `msg_rej_${vac.id}_${date}`,
          date,
          from: `RH — ${club.name}`,
          role: 'Processo Seletivo',
          subject: `Vaga encerrada: ${club.shortName}`,
          body: `Agradecemos pelo interesse no cargo de treinador do ${club.name}.\n\nMotivo: ${reason}`,
          category: 'diretoria',
          read: false,
        });
        msgs++;
      }
    }
  }

  // 2) Weekly AI Coach Carousel (Sundays) — biased to actually underperforming clubs!
  const dayOfWeek = new Date(date + 'T12:00:00').getDay();
  if (dayOfWeek === 0 && jm.lastEvaluatedDate !== date) {
    jm.lastEvaluatedDate = date;

    // Fill older unapplied vacancies with AI coaches
    const toFill = jm.vacancies.filter(
      (v) =>
        !v.applied &&
        addDaysIso(v.openedDate, 10) <= date
    );
    toFill.slice(0, 2).forEach((v) => {
      const club = state.clubs[v.clubId];
      if (!club) return;
      const newCoach = pickCoachName(club.country, club.reputation);
      const poached = Math.random() < 0.35;
      jm.carousel.unshift({
        id: `car_ai_hire_${v.clubId}_${date}`,
        date,
        clubId: v.clubId,
        clubName: club.shortName,
        type: 'contratacao',
        coachName: newCoach,
        detail: poached
          ? `Trazido de outro clube mediante acordo para assumir o ${club.shortName}.`
          : 'Contratado após processo seletivo da diretoria.',
      });
      jm.vacancies = jm.vacancies.filter((x) => x.id !== v.id);
    });

    // Compute real recent form score for AI clubs to sack genuinely struggling coaches
    if (jm.vacancies.length < 16 && Math.random() < 0.72) {
      const recentLossCount = new Map<string, number>();
      const recentPlayedCount = new Map<string, number>();
      const cutoff = addDaysIso(date, -35);
      state.fixtures.forEach((f) => {
        if (!f.played || f.date < cutoff) return;
        const hg = f.homeGoals ?? 0;
        const ag = f.awayGoals ?? 0;
        recentPlayedCount.set(f.homeClubId, (recentPlayedCount.get(f.homeClubId) || 0) + 1);
        recentPlayedCount.set(f.awayClubId, (recentPlayedCount.get(f.awayClubId) || 0) + 1);
        if (hg < ag) recentLossCount.set(f.homeClubId, (recentLossCount.get(f.homeClubId) || 0) + 1);
        if (ag < hg) recentLossCount.set(f.awayClubId, (recentLossCount.get(f.awayClubId) || 0) + 1);
      });

      const candidates = Object.values(state.clubs)
        .filter(
          (c) =>
            c.id !== state.manager.clubId &&
            !jm.vacancies.some((v) => v.clubId === c.id)
        )
        .map((c) => {
          const losses = recentLossCount.get(c.id) || 0;
          const played = recentPlayedCount.get(c.id) || 0;
          const pressureWeight = (losses * 2.5) + (played > 0 ? (losses / played) * 4 : 0.4) + Math.random() * 1.2;
          return { club: c, losses, played, pressureWeight };
        })
        .sort((a, b) => b.pressureWeight - a.pressureWeight);

      if (candidates.length > 0) {
        const picked = candidates[0];
        const v = createVacancy(picked.club, date, picked.losses >= 2 ? 'demissao' : 'transferencia');
        jm.vacancies.unshift(v);
        jm.carousel.unshift({
          id: `car_ai_sack_${picked.club.id}_${date}`,
          date,
          clubId: picked.club.id,
          clubName: picked.club.shortName,
          type: 'demissao',
          coachName: v.previousCoach,
          detail:
            picked.losses >= 2
              ? `Demitido após ${picked.losses} derrota(s) nas últimas ${picked.played} partidas.`
              : 'Deixou o cargo após acordo para encerrar o ciclo.',
        });
      }
    }

    if (jm.carousel.length > 35) jm.carousel = jm.carousel.slice(0, 35);

    // 3) Organic headhunting offer ONLY for genuinely proven coaches matching club tier
    const winRate =
      state.careerStats.played > 0
        ? state.careerStats.won / state.careerStats.played
        : 0;
    const hasPendingOffer = state.inbox.some(
      (m) => m.action?.type === 'club_offer' && m.action.status === 'pending'
    );
    const diff = getGameDifficulty(state);
    const minMatches = diff === 'hardcore' ? 12 : diff === 'realista_fm' ? 8 : 5;
    const minWinRate = diff === 'hardcore' ? 0.65 : diff === 'realista_fm' ? 0.58 : 0.5;
    const offerProb = diff === 'hardcore' ? 0.08 : diff === 'realista_fm' ? 0.11 : 0.16;

    const curClub = state.clubs[state.manager.clubId];
    const curTier = getClubTier(curClub);
    if (
      !jm.isUnemployed &&
      !hasPendingOffer &&
      (curClub?.boardConfidence ?? 0) >= 48 &&
      state.careerStats.played >= minMatches &&
      winRate >= minWinRate &&
      Math.random() < offerProb
    ) {
      const targets = Object.values(state.clubs).filter((c) => {
        if (c.id === state.manager.clubId) return false;
        if (c.reputation < state.manager.reputation - 8 || c.reputation > state.manager.reputation + 8) return false;
        const tierJump = curTier - getClubTier(c);
        if (tierJump > 1 && state.manager.reputation < c.reputation - 2) return false;
        return estimateHireChance(state, c).chance >= 0.45;
      });
      if (targets.length > 0) {
        const club = targets[Math.floor(Math.random() * targets.length)];
        sendClubOfferMessage(state, club, estimateManagerSalary(club.reputation), 2, true);
        msgs++;
      }
    }
  }

  return msgs;
}
