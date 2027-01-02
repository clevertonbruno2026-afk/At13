import { Club, CompetitionType, InboxMessage, Player, SaveState } from '../types/fm';
import { formatMoney } from './attributes';

export interface JournalistProfile {
  name: string;
  outlet: string;
  role: string;
  region: 'br' | 'sul' | 'eu';
  specialty: 'mercado' | 'tatica' | 'bastidores' | 'jogo' | 'lesao' | 'base';
  initials: string;
  accent: string;
}

/**
 * Realistic sports journalism desks and beat reporters covering Brazil,
 * South America, and European football.
 */
export const JOURNALISTS: JournalistProfile[] = [
  // Brasil
  {
    name: 'Thiago Almeida',
    outlet: 'ge',
    role: 'Setorista · ge',
    region: 'br',
    specialty: 'bastidores',
    initials: 'TA',
    accent: 'text-emerald-300',
  },
  {
    name: 'Rafael Monteiro',
    outlet: 'ESPN Brasil',
    role: 'Repórter de Mercado · ESPN Brasil',
    region: 'br',
    specialty: 'mercado',
    initials: 'RM',
    accent: 'text-rose-300',
  },
  {
    name: 'Camila Vasconcelos',
    outlet: 'UOL Esporte',
    role: 'Colunista Tática · UOL Esporte',
    region: 'br',
    specialty: 'tatica',
    initials: 'CV',
    accent: 'text-amber-300',
  },
  {
    name: 'Gustavo Pires',
    outlet: 'TNT Sports',
    role: 'Correspondente · TNT Sports',
    region: 'br',
    specialty: 'jogo',
    initials: 'GP',
    accent: 'text-sky-300',
  },
  {
    name: 'Beatriz Duarte',
    outlet: 'Lance!',
    role: 'Cobertura Diária · Lance!',
    region: 'br',
    specialty: 'lesao',
    initials: 'BD',
    accent: 'text-rose-300',
  },
  {
    name: 'Lucas Ferreira',
    outlet: 'Placar',
    role: 'Analista de Base · Placar',
    region: 'br',
    specialty: 'base',
    initials: 'LF',
    accent: 'text-emerald-300',
  },
  {
    name: 'Henrique Bastos',
    outlet: 'CBN Esportes',
    role: 'Comentarista · CBN Esportes',
    region: 'br',
    specialty: 'bastidores',
    initials: 'HB',
    accent: 'text-amber-300',
  },
  {
    name: 'Fernanda Lacerda',
    outlet: 'SporTV',
    role: 'Repórter de Campo · SporTV',
    region: 'br',
    specialty: 'jogo',
    initials: 'FL',
    accent: 'text-sky-300',
  },
  // América do Sul
  {
    name: 'Martín Salgado',
    outlet: 'Diário Olé',
    role: 'Correspondente · Diário Olé',
    region: 'sul',
    specialty: 'mercado',
    initials: 'MS',
    accent: 'text-sky-300',
  },
  {
    name: 'Diego Paredes',
    outlet: 'TyC Sports',
    role: 'Repórter CONMEBOL · TyC Sports',
    region: 'sul',
    specialty: 'jogo',
    initials: 'DP',
    accent: 'text-sky-300',
  },
  // Europa
  {
    name: 'Oliver Grant',
    outlet: 'The Athletic',
    role: 'Editor Tático · The Athletic',
    region: 'eu',
    specialty: 'tatica',
    initials: 'OG',
    accent: 'text-slate-200',
  },
  {
    name: 'Matteo Conti',
    outlet: 'Sky Sports',
    role: 'Insider de Mercado · Sky Sports',
    region: 'eu',
    specialty: 'mercado',
    initials: 'MC',
    accent: 'text-sky-300',
  },
  {
    name: 'Javier Serrano',
    outlet: 'Marca',
    role: 'Correspondente · Marca',
    region: 'eu',
    specialty: 'bastidores',
    initials: 'JS',
    accent: 'text-amber-300',
  },
  {
    name: 'Tiago Mendes',
    outlet: 'A Bola',
    role: 'Setorista Ibérico · A Bola',
    region: 'eu',
    specialty: 'mercado',
    initials: 'TM',
    accent: 'text-emerald-300',
  },
  {
    name: 'Claire Moreau',
    outlet: "L'Équipe",
    role: "Colunista · L'Équipe",
    region: 'eu',
    specialty: 'jogo',
    initials: 'CM',
    accent: 'text-amber-300',
  },
];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const SOUTH_AMERICA = new Set([
  'Argentina',
  'Uruguai',
  'Paraguai',
  'Chile',
  'Equador',
  'Bolívia',
  'Colômbia',
  'Peru',
  'Venezuela',
]);

export function inferClubRegion(club?: Club): 'br' | 'sul' | 'eu' {
  if (!club) return 'br';
  if (club.country === 'Brasil') return 'br';
  if (SOUTH_AMERICA.has(club.country)) return 'sul';
  return 'eu';
}

export function pickJournalist(
  specialty: JournalistProfile['specialty'],
  seed: string,
  region?: 'br' | 'sul' | 'eu'
): JournalistProfile {
  const byRegion = region
    ? JOURNALISTS.filter((j) => j.region === region && j.specialty === specialty)
    : [];
  if (byRegion.length > 0) return byRegion[hashStr(seed) % byRegion.length];

  const bySpec = JOURNALISTS.filter((j) => j.specialty === specialty);
  if (bySpec.length > 0) return bySpec[hashStr(seed) % bySpec.length];

  const fallback = region ? JOURNALISTS.filter((j) => j.region === region) : JOURNALISTS;
  const pool = fallback.length > 0 ? fallback : JOURNALISTS;
  return pool[hashStr(seed) % pool.length];
}

export function getJournalistByName(name: string): JournalistProfile | undefined {
  return JOURNALISTS.find((j) => j.name === name);
}

function getUserRecentResults(state: SaveState, clubId: string, limit = 5) {
  return state.fixtures
    .filter(
      (f) =>
        f.played &&
        f.homeGoals !== undefined &&
        f.awayGoals !== undefined &&
        (f.homeClubId === clubId || f.awayClubId === clubId)
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((f) => {
      const isHome = f.homeClubId === clubId;
      const gf = isHome ? (f.homeGoals ?? 0) : (f.awayGoals ?? 0);
      const ga = isHome ? (f.awayGoals ?? 0) : (f.homeGoals ?? 0);
      const res: 'V' | 'E' | 'D' = gf > ga ? 'V' : gf < ga ? 'D' : 'E';
      return { fixture: f, isHome, gf, ga, res };
    });
}

function daysBetween(a: string, b: string): number {
  const ta = new Date(`${a}T12:00:00`).getTime();
  const tb = new Date(`${b}T12:00:00`).getTime();
  return Math.round(Math.abs(tb - ta) / 86400000);
}

/**
 * Generates at most one high-realism journalist article per day based on the
 * actual career state (upcoming derby, transfer rumors, form column, wonderkid
 * spotlight, round wrap-up, or injury beat note).
 */
export function generateDailyJournalistNews(
  state: SaveState,
  nextDate: string,
  compLabelFn: (c: CompetitionType) => string
): InboxMessage | null {
  const userClubId = state.manager.clubId;
  const userClub = state.clubs[userClubId];
  if (!userClub) return null;

  // Throttle: at least 2 days between editorial dispatches so inbox stays sharp
  const recentPress = state.inbox.filter((m) => m.category === 'imprensa');
  const lastPress = recentPress[0];
  if (lastPress && daysBetween(lastPress.date, nextDate) < 2) return null;
  const hadKidRecently = recentPress.some(
    (m) => m.subject.startsWith('Olho na joia:') && daysBetween(m.date, nextDate) < 10
  );
  const hadRumorRecently = recentPress.some(
    (m) => (m.subject.startsWith('Mercado:') || m.subject.startsWith('Bastidores da janela:')) && daysBetween(m.date, nextDate) < 5
  );
  const hadRoundRecently = recentPress.some(
    (m) => m.subject.startsWith('Resenha ') && daysBetween(m.date, nextDate) < 5
  );

  const region = inferClubRegion(userClub);
  const recent = getUserRecentResults(state, userClubId, 5);
  const upcoming = state.fixtures
    .filter(
      (f) =>
        !f.played &&
        f.date >= nextDate &&
        (f.homeClubId === userClubId || f.awayClubId === userClubId)
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  // 1) Pre-match derby / big clash preview (1–2 days before match)
  if (upcoming) {
    const gap = daysBetween(nextDate, upcoming.date);
    const oppId = upcoming.homeClubId === userClubId ? upcoming.awayClubId : upcoming.homeClubId;
    const opp = state.clubs[oppId];
    const isDerby = opp && (userClub.rivalId === opp.id || opp.rivalId === userClub.id);
    const isBigClash = opp && opp.reputation >= userClub.reputation - 4 && upcoming.competition !== 'amistoso';

    if (opp && gap >= 1 && gap <= 2 && (isDerby || (isBigClash && Math.random() < 0.35))) {
      const id = `msg_press_prev_${upcoming.id}_${nextDate}`;
      if (state.inbox.some((m) => m.id === id)) return null;
      const writer = pickJournalist('jogo', id, region);
      const userStar = Object.values(state.players)
        .filter((p) => p.clubId === userClubId && p.injuryDays === 0)
        .sort((a, b) => b.overall - a.overall)[0];
      const oppStar = Object.values(state.players)
        .filter((p) => p.clubId === opp.id && p.injuryDays === 0)
        .sort((a, b) => b.overall - a.overall)[0];
      const formStr = recent.length > 0 ? recent.map((r) => r.res).reverse().join(' · ') : 'início de temporada';
      const venue = upcoming.homeClubId === userClubId ? userClub.stadium : opp.stadium;
      const compName = compLabelFn(upcoming.competition);

      return {
        id,
        date: nextDate,
        from: writer.name,
        role: writer.role,
        pressOutlet: writer.outlet,
        relatedClubId: opp.id,
        relatedPlayerId: oppStar?.id || userStar?.id,
        relatedCompetition: upcoming.competition,
        subject: isDerby
          ? `Clássico à vista: ${userClub.shortName} × ${opp.shortName} agita bastidores antes da bola rolar`
          : `Prévia ${compName}: duelo direto entre ${userClub.shortName} e ${opp.shortName}`,
        body: isDerby
          ? `A expectativa é de casa cheia em ${venue} para o clássico entre ${userClub.name} e ${opp.name}, válido por ${compName}. A venda antecipada de ingressos disparou nas últimas horas e as torcidas organizadas já preparam festa nas arquibancadas.\n\nO ${userClub.shortName} chega com retrospecto recente [${formStr}], apostando na fase de ${userStar?.name || 'seu principal atacante'}. Do outro lado, o ${opp.shortName} deposita confiança em ${oppStar?.name || 'sua espinha dorsal'} para desequilibrar.\n\n“Clássico se decide nos detalhes e no controle emocional. Quem vencer a segunda bola no meio-campo leva vantagem”, avaliou ${writer.name} (${writer.outlet}).`
          : `A próxima rodada de ${compName} reserva um dos confrontos mais aguardados do calendário: ${userClub.name} e ${opp.name} se enfrentam em ${venue}.\n\nO time de ${state.manager.name} soma [${formStr}] nos últimos jogos e sabe que pontuar diante de um concorrente direto pesa na tabela. Pelo lado rival, ${oppStar ? `${oppStar.name} (${oppStar.position}, ${oppStar.overall})` : 'o setor ofensivo'} é o principal ponto de atenção da comissão técnica.\n\nCobertura completa e notas pós-jogo com ${writer.name}, setorista de ${writer.outlet}.`,
        category: 'imprensa',
        read: false,
      };
    }
  }

  // 2) Form column (hot streak praise OR pressure column)
  if (recent.length >= 4 && Math.random() < 0.28) {
    const wins = recent.filter((r) => r.res === 'V').length;
    const losses = recent.filter((r) => r.res === 'D').length;
    if (wins >= 4 || losses >= 3) {
      const id = `msg_press_form_${userClubId}_${nextDate}`;
      const isHot = wins >= 4;
      const writer = pickJournalist(isHot ? 'tatica' : 'bastidores', id, region);
      const formStr = recent.map((r) => r.res).reverse().join(' · ');
      const topPlayer = Object.values(state.players)
        .filter((p) => p.clubId === userClubId && p.stats.apps > 0)
        .sort((a, b) => b.stats.goals * 1.4 + b.stats.assists - (a.stats.goals * 1.4 + a.stats.assists))[0];

      return {
        id,
        date: nextDate,
        from: writer.name,
        role: writer.role,
        pressOutlet: writer.outlet,
        relatedClubId: userClubId,
        relatedPlayerId: topPlayer?.id,
        subject: isHot
          ? `Coluna: ${userClub.shortName} sob ${state.manager.name} vive melhor momento da temporada`
          : `Bastidores: sequência negativa eleva cobrança sobre ${state.manager.name} no ${userClub.shortName}`,
        body: isHot
          ? `Os números explicam a empolgação da arquibancada: nos últimos ${recent.length} jogos, o ${userClub.name} conquistou ${wins} vitórias (${formStr}), mostrando organização defensiva e intensidade nas transições.\n\n${topPlayer ? `${topPlayer.name} tem sido o termômetro da equipe (${topPlayer.stats.goals} gol(s) e ${topPlayer.stats.assists} assistência(s) na temporada), mas o mérito vai além dos nomes individuais.` : 'A regularidade coletiva virou marca registrada do trabalho.'}\n\nNos bastidores, a diretoria demonstra tranquilidade com o projeto e já discute planejamento de renovações e reforços pontuais.\n\n— ${writer.name}, ${writer.outlet}`
          : `A paciência do torcedor começa a diminuir. Com ${losses} derrotas nos últimos ${recent.length} compromissos (${formStr}), o ambiente nos arredores do ${userClub.stadium} ficou mais pesado nesta semana.\n\nNas redes sociais e nos programas esportivos, a cobrança recai sobre as escolhas táticas e a falta de eficiência nas finalizações. Uma resposta imediata na próxima rodada será fundamental para ${state.manager.name} blindar o vestiário.\n\n“Quando os resultados param de aparecer, até decisões simples passam a ser questionadas. O elenco precisa dar respaldo em campo”, apontou ${writer.name} (${writer.outlet}).`,
        category: 'imprensa',
        read: false,
      };
    }
  }

  // 3) Realistic transfer rumor from insider
  if (!hadRumorRecently && Math.random() < 0.45) {
    const myStars = Object.values(state.players)
      .filter((p) => p.clubId === userClubId && p.overall >= userClub.reputation - 6)
      .sort((a, b) => b.overall - a.overall);
    const leagueTargets = Object.values(state.players).filter((p) => {
      const c = state.clubs[p.clubId];
      return c && c.id !== userClubId && c.leagueId === userClub.leagueId && p.overall >= userClub.reputation - 8;
    });

    const isOutgoingRumor = myStars.length > 0 && Math.random() < 0.55;
    if (isOutgoingRumor) {
      const target = myStars[Math.floor(Math.random() * Math.min(5, myStars.length))];
      const suitors = Object.values(state.clubs).filter(
        (c) => c.id !== userClubId && c.reputation >= userClub.reputation - 2 && c.transferBudget >= target.marketValue * 0.6
      );
      if (suitors.length > 0) {
        const suitor = suitors[Math.floor(Math.random() * suitors.length)];
        const id = `msg_press_rumor_out_${target.id}_${nextDate}`;
        const writer = pickJournalist('mercado', id, inferClubRegion(suitor) === 'eu' ? 'eu' : region);
        const estFee = Math.round((target.marketValue * (1.05 + Math.random() * 0.25)) / 100_000) * 100_000;
        return {
          id,
          date: nextDate,
          from: writer.name,
          role: writer.role,
          pressOutlet: writer.outlet,
          relatedClubId: suitor.id,
          relatedPlayerId: target.id,
          subject: `Mercado: ${suitor.shortName} monitora ${target.name} e estuda investida`,
          body: `Segundo apuração de ${writer.name} (${writer.outlet}), o ${suitor.name} colocou o nome de ${target.name} (${target.position}, ${target.age} anos) no radar para a próxima janela.\n\nOlheiros do clube ${suitor.country === userClub.country ? 'rival' : `da ${suitor.country}`} acompanharam atuações recentes do atleta. Internamente, fala-se em uma possível sinalização na casa de ${formatMoney(estFee)} para abrir conversas.\n\nO ${userClub.shortName} não recebeu proposta oficial até o momento e trata o jogador como peça importante do elenco de ${state.manager.name}.`,
          category: 'imprensa',
          read: false,
        };
      }
    } else if (leagueTargets.length > 0) {
      const target = leagueTargets[Math.floor(Math.random() * leagueTargets.length)];
      const seller = state.clubs[target.clubId];
      const buyers = Object.values(state.clubs).filter(
        (c) => c.id !== userClubId && c.id !== seller?.id && c.reputation >= target.overall - 10
      );
      if (seller && buyers.length > 0) {
        const buyer = buyers[Math.floor(Math.random() * buyers.length)];
        const id = `msg_press_rumor_lg_${target.id}_${nextDate}`;
        const writer = pickJournalist('mercado', id, region);
        return {
          id,
          date: nextDate,
          from: writer.name,
          role: writer.role,
          pressOutlet: writer.outlet,
          relatedClubId: seller.id,
          relatedPlayerId: target.id,
          subject: `Bastidores da janela: ${buyer.shortName} consulta situação de ${target.name} (${seller.shortName})`,
          body: `O mercado segue agitado na liga. Conforme apurou ${writer.name} (${writer.outlet}), representantes do ${buyer.name} fizeram uma sondagem inicial pelo passe de ${target.name}, destaque do ${seller.name}.\n\nAvaliado em cerca de ${formatMoney(target.marketValue)}, o jogador tem contrato até ${target.contractUntil}. O ${seller.shortName} promete jogo duro nas negociações, mas não descarta ouvir ofertas dentro do padrão financeiro do clube.`,
          category: 'imprensa',
          read: false,
        };
      }
    }
  }

  // 4) Wonderkid / Sub-21 spotlight
  if (!hadKidRecently && Math.random() < 0.35) {
    const kids = Object.values(state.players)
      .filter((p) => {
        const c = state.clubs[p.clubId];
        return c && c.leagueId === userClub.leagueId && p.age <= 21 && p.potential >= 80;
      })
      .sort((a, b) => b.potential - a.potential);
    if (kids.length > 0) {
      const kid = kids[Math.floor(Math.random() * Math.min(8, kids.length))];
      const kidClub = state.clubs[kid.clubId];
      const id = `msg_press_kid_${kid.id}_${nextDate}`;
      const writer = pickJournalist('base', id, region);
      return {
        id,
        date: nextDate,
        from: writer.name,
        role: writer.role,
        pressOutlet: writer.outlet,
        relatedClubId: kidClub?.id,
        relatedPlayerId: kid.id,
        subject: `Olho na joia: ${kid.name} (${kidClub?.shortName}) chama atenção de analistas`,
        body: `Aos ${kid.age} anos, ${kid.name} (${kid.position}, ${kidClub?.name}) vem se consolidando como uma das grandes promessas da temporada. Com personalidade madura em campo e excelente margem de evolução, o jovem já entrou no radar de departamentos de análise de desempenho.\n\n“É o típico jogador que acelera o jogo em dois toques. Se mantiver a sequência de minutos, o teto técnico dele é altíssimo”, escreveu ${writer.name} em sua coluna para ${writer.outlet}.`,
        category: 'imprensa',
        read: false,
      };
    }
  }

  // 5) League round analysis (played fixtures with goals/upsets)
  const playedRecently = state.fixtures.filter(
    (f) =>
      f.played &&
      f.competition === userClub.leagueId &&
      f.homeGoals !== undefined &&
      f.awayGoals !== undefined &&
      daysBetween(f.date, nextDate) <= 3
  );
  if (!hadRoundRecently && playedRecently.length >= 2 && Math.random() < 0.55) {
    const bigGame = [...playedRecently].sort(
      (a, b) => ((b.homeGoals ?? 0) + (b.awayGoals ?? 0)) - ((a.homeGoals ?? 0) + (a.awayGoals ?? 0))
    )[0];
    const h = state.clubs[bigGame.homeClubId];
    const a = state.clubs[bigGame.awayClubId];
    if (h && a) {
      const id = `msg_press_round_${bigGame.id}_${nextDate}`;
      const writer = pickJournalist('jogo', id, region);
      const compName = compLabelFn(bigGame.competition);
      return {
        id,
        date: nextDate,
        from: writer.name,
        role: writer.role,
        pressOutlet: writer.outlet,
        relatedClubId: h.id,
        relatedCompetition: bigGame.competition,
        subject: `Resenha ${compName}: ${h.shortName} ${bigGame.homeGoals}×${bigGame.awayGoals} ${a.shortName} movimenta a rodada`,
        body: `O placar entre ${h.name} e ${a.name} (${bigGame.homeGoals}×${bigGame.awayGoals}) foi o grande assunto da última rodada de ${compName}.\n\nCom ${(bigGame.homeGoals ?? 0) + (bigGame.awayGoals ?? 0)} gols no marcador e forte alternância no domínio territorial, a partida mexeu diretamente na briga da tabela. Na avaliação de ${writer.name} (${writer.outlet}), a intensidade física ditou o ritmo até os minutos finais.\n\nConfira a tabela atualizada, a artilharia e a forma dos clubes na aba Competições.`,
        category: 'imprensa',
        read: false,
      };
    }
  }

  return null;
}
