/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveTab,
  ContinentId,
  CurrencyCode,
  Fixture,
  FormationId,
  GameDifficulty,
  IndividualFocus,
  LiveMatchState,
  ManagerProfile,
  Player,
  SaveState,
  ScoutAssignment,
  StaffMember,
  StaffRole,
  TacticsConfig,
  TrainingConfig,
} from './types/fm';
import {
  ALL_DATABASE_COUNTRIES,
  advanceOneDay,
  clearGameState,
  createNewCareer,
  ensureNewsSubscriptions,
  ensureValidClubLineup,
  getNextUserFixture,
  loadGameState,
  logTimelineEvent,
  saveGameState,
  startNextSeason,
} from './engine/season';
import { commitMatchResult } from './engine/matchEngine';
import {
  acceptNationalTeamJob,
  applyForNationalVacancy,
  autoPickNationalSquad,
  ensureInternationalState,
  pickBestNationalXI,
  resignNationalTeamJob,
} from './engine/international';
import {
  applyForVacancy,
  getBoardStatus,
  getDifficultyMeta,
  hireUserAtClub,
  resignUserClub,
  sackUserManager,
} from './engine/jobMarket';
import {
  ensureStaffState,
  fireStaffMember,
  refreshStaffCandidates,
  renewStaffContract,
  STAFF_ROLE_META,
} from './engine/staff';
import { sound } from './engine/audio';
import { formatMoney, setActiveCurrency } from './engine/attributes';
import { INITIAL_CLUBS } from './data/clubs';
import { CareerSetup } from './components/CareerSetup';
import { SplashIntro } from './components/SplashIntro';
import { Sidebar } from './components/Sidebar';
import { TickerItem, TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { SquadView } from './components/SquadView';
import { TacticsView } from './components/TacticsView';
import { MatchDayView } from './components/MatchDayView';
import { TransfersView } from './components/TransfersView';
import { ScoutingView } from './components/ScoutingView';
import { TrainingView } from './components/TrainingView';
import { CompetitionsView } from './components/CompetitionsView';
import { ClubHistoryView } from './components/ClubHistoryView';
import { DataHubView } from './components/DataHubView';
import { StaffView } from './components/StaffView';
import { CalendarView } from './components/CalendarView';
import { FinancesView, BoardRequestType } from './components/FinancesView';
import { YouthAcademyView } from './components/YouthAcademyView';
import { NationalTeamsView } from './components/NationalTeamsView';
import { JobMarketView } from './components/JobMarketView';
import { PlayerModal } from './components/PlayerModal';
import { PressConferenceModal, PressConferenceResult } from './components/PressConferenceModal';
import { ClubModal } from './components/ClubModal';
import { OnlineView } from './components/OnlineView';
import { ErrorBoundary } from './components/ErrorBoundary';

function cloneState(s: SaveState): SaveState {
  return JSON.parse(JSON.stringify(s)) as SaveState;
}

export default function App() {
  const [savedSnapshot, setSavedSnapshot] = useState<SaveState | null>(() => loadGameState());
  const [gameState, setGameState] = useState<SaveState | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('inicio');
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [activeMatch, setActiveMatch] = useState<Fixture | null>(null);
  const [offerPlayer, setOfferPlayer] = useState<Player | null>(null);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [showPressConf, setShowPressConf] = useState(false);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    sound.muted = muted;
  }, [muted]);

  const storageWarnedRef = useRef(false);

  const commitState = (updater: (draft: SaveState) => void) => {
    let saveFailed = false;
    setGameState((prev) => {
      if (!prev) return prev;
      const draft = cloneState(prev);
      updater(draft);
      const ok = saveGameState(draft);
      if (!ok) saveFailed = true;
      else storageWarnedRef.current = false;
      setSavedSnapshot(draft);
      return draft;
    });
    if (saveFailed && !storageWarnedRef.current) {
      storageWarnedRef.current = true;
      showToast('Atenção: espaço local do navegador cheio. O último progresso pode não ter sido salvo.');
    }
  };

  const handleStartCareer = (
    name: string,
    nationality: string,
    style: ManagerProfile['style'],
    clubId: string,
    config?: {
      activeContinents: ContinentId[];
      activeCountries: string[];
      currency?: CurrencyCode;
      difficulty?: GameDifficulty;
    }
  ) => {
    sound.playClick();
    if (config?.currency) setActiveCurrency(config.currency);
    const fresh = createNewCareer(name, nationality, style, clubId, config);
    if (config?.currency) fresh.currency = config.currency;
    if (config?.difficulty) {
      fresh.difficulty = config.difficulty;
      if (fresh.jobMarket) fresh.jobMarket.difficulty = config.difficulty;
    }
    const savedOk = saveGameState(fresh);
    setGameState(fresh);
    setSavedSnapshot(fresh);
    setActiveTab('inicio');
    showToast(
      savedOk
        ? `Carreira iniciada no ${fresh.clubs[clubId].shortName}.`
        : `Carreira iniciada no ${fresh.clubs[clubId].shortName} (alerta: armazenamento local cheio).`
    );
  };

  const handleContinueCareer = () => {
    sound.playClick();
    const loaded = loadGameState();
    if (loaded) {
      if (loaded.currency) setActiveCurrency(loaded.currency);
      setGameState(loaded);
      setActiveTab('inicio');
    }
  };

  const handleDeleteSavedCareer = () => {
    sound.playClick();
    clearGameState();
    setSavedSnapshot(null);
    showToast('Carreira salva removida.');
  };

  const handleAdvanceDay = () => {
    sound.playClick();
    commitState((draft) => {
      const res = advanceOneDay(draft);
      if (res.matchToday) {
        const oppId =
          res.matchToday.homeClubId === draft.manager.clubId
            ? res.matchToday.awayClubId
            : res.matchToday.homeClubId;
        showToast(`Dia de jogo! Enfrente o ${draft.clubs[oppId]?.shortName}.`);
      } else if (res.messagesAdded > 0) {
        showToast(`${res.messagesAdded} nova(s) mensagem(ns) na Caixa de Entrada.`);
      }
    });
  };

  const handleAdvanceToEvent = () => {
    sound.playClick();
    let toastMsg = '';
    commitState((draft) => {
      const userClubId = draft.manager.clubId;
      const wasUnemployed = !!draft.jobMarket?.isUnemployed;
      let days = 0;
      let stoppedByMatch: Fixture | null = null;
      let stoppedByUrgent = false;
      let totalImportant = 0;
      for (let i = 0; i < 14; i++) {
        const res = advanceOneDay(draft);
        days++;
        if (res.matchToday) {
          stoppedByMatch = res.matchToday;
          break;
        }
        if (!wasUnemployed && draft.jobMarket?.isUnemployed) {
          stoppedByUrgent = true;
          break;
        }
        const recentImportant = draft.inbox
          .slice(0, res.messagesAdded)
          .filter(
            (m) =>
              m.important &&
              (m.action?.status === 'pending' ||
                (!m.read &&
                  (m.category === 'diretoria' ||
                    m.category === 'lesao' ||
                    m.category === 'transferencia')))
          ).length;
        if (recentImportant > 0) {
          totalImportant = recentImportant;
          break;
        }
      }
      if (stoppedByMatch) {
        const oppId =
          stoppedByMatch.homeClubId === userClubId
            ? stoppedByMatch.awayClubId
            : stoppedByMatch.homeClubId;
        toastMsg = `Dia de jogo (+${days}d)! Enfrente o ${draft.clubs[oppId]?.shortName}.`;
      } else if (stoppedByUrgent) {
        toastMsg = `Avançou ${days} dia(s): mudança urgente no seu vínculo com o clube.`;
      } else if (totalImportant > 0) {
        toastMsg = `Avançou ${days} dia(s): decisão importante na Caixa de Entrada.`;
      } else {
        toastMsg = `Avançou ${days} dia(s) até ${draft.currentDate.split('-').reverse().join('/')}.`;
      }
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleMatchFinished = (live: LiveMatchState) => {
    commitState((draft) => {
      commitMatchResult(live, draft);
    });
    setActiveMatch(null);
    setActiveTab('inicio');
    showToast('Resultado registrado na classificação e nas estatísticas.');
  };

  const handleRenewContract = (playerId: string, newSalary: number, years: number) => {
    let renewedTo = 0;
    let errorMsg = '';
    commitState((draft) => {
      const p = draft.players[playerId];
      const club = draft.clubs[draft.manager.clubId];
      if (!p || !club) return;
      if (p.clubId !== club.id) {
        errorMsg = 'Este jogador não pertence ao seu elenco atual.';
        return;
      }
      if (p.loan) {
        errorMsg = 'Não é possível renovar diretamente o contrato de um jogador emprestado.';
        return;
      }
      const maxYear = draft.seasonYear + 5;
      if (p.contractUntil >= maxYear) {
        errorMsg = 'O contrato já está no limite máximo permitido (5 temporadas).';
        return;
      }
      const currentWages = Object.values(draft.players)
        .filter((x) => x.clubId === club.id)
        .reduce((sum, x) => sum + x.salary, 0);
      const projectedWages = currentWages - p.salary + newSalary;
      if (projectedWages > club.wageBudget * 1.25 && newSalary > p.salary) {
        errorMsg = `A diretoria bloqueou a renovação: a folha ultrapassaria o limite (${formatMoney(Math.round(club.wageBudget * 1.25))}/sem).`;
        return;
      }
      const nextYear = Math.min(maxYear, p.contractUntil + years);
      p.salary = newSalary;
      p.contractUntil = nextYear;
      p.morale = Math.min(100, p.morale + 10);
      renewedTo = nextYear;
      logTimelineEvent(
        draft,
        'mercado',
        `Renovação: ${p.name}`,
        `Contrato estendido até Jun/${nextYear} (${formatMoney(newSalary)}/sem).`
      );
    });
    if (errorMsg) {
      showToast(errorMsg);
    } else if (renewedTo > 0) {
      showToast(`Contrato renovado até Jun/${renewedTo}!`);
    }
  };

  const handleToggleTransferList = (playerId: string) => {
    commitState((draft) => {
      const p = draft.players[playerId];
      if (p) p.transferListed = !p.transferListed;
    });
  };

  const handlePraisePlayer = (playerId: string) => {
    commitState((draft) => {
      const p = draft.players[playerId];
      if (p) p.morale = Math.min(100, p.morale + 8);
    });
  };

  const handleCriticizePlayer = (playerId: string) => {
    commitState((draft) => {
      const p = draft.players[playerId];
      if (!p) return;
      const avg = p.stats.ratingCount ? p.stats.ratingSum / p.stats.ratingCount : 6.7;
      const accepted = avg < 6.8 || p.attributes.workRate >= 13;
      if (accepted) {
        p.sharpness = Math.min(100, p.sharpness + 6);
        p.morale = Math.min(100, p.morale + 2);
      } else {
        p.morale = Math.max(25, p.morale - 7);
      }
      draft.inbox.unshift({
        id: `msg_crit_${Date.now()}`,
        date: draft.currentDate,
        from: p.name,
        role: 'Reação do Elenco',
        subject: accepted
          ? `${p.name} aceitou sua cobrança`
          : `${p.name} ficou insatisfeito com a crítica`,
        body: accepted
          ? `"Concordo que posso render mais, professor. Vou dobrar o foco nos treinos para recuperar o nível." (+ritmo de jogo)`
          : `"Achei a cobrança injusta pelo meu momento atual. Espero ter mais reconhecimento em campo." (-moral)`,
        category: 'diretoria',
        read: false,
      });
    });
  };

  const handlePromisePlayingTime = (playerId: string) => {
    commitState((draft) => {
      const p = draft.players[playerId];
      if (!p) return;
      p.morale = Math.min(100, p.morale + 10);
      p.playingTimePromise = 'titular';
      draft.inbox.unshift({
        id: `msg_prom_${Date.now()}`,
        date: draft.currentDate,
        from: p.name,
        role: 'Promessa Registrada',
        subject: `Promessa de minutos para ${p.name}`,
        body: `Você prometeu mais oportunidades para ${p.name} nas próximas partidas. O atleta reagiu com motivação (+10 moral).`,
        category: 'contrato',
        read: false,
      });
    });
  };

  const handleOfferToClubs = (playerId: string) => {
    let toastMsg = '';
    commitState((draft) => {
      const p = draft.players[playerId];
      const userClub = draft.clubs[draft.manager.clubId];
      if (!p || !userClub) return;
      p.transferListed = true;

      const hasPendingBid = draft.inbox.some(
        (m) =>
          m.action?.type === 'incoming_bid' &&
          m.action.status === 'pending' &&
          m.action.playerId === p.id
      );
      if (hasPendingBid) {
        toastMsg = `Já existe uma proposta pendente por ${p.name} na Caixa de Entrada.`;
        return;
      }

      const candidates = Object.values(draft.clubs).filter(
        (c) =>
          c.id !== userClub.id &&
          c.transferBudget >= p.marketValue * 0.65 &&
          c.balance >= p.marketValue * 0.35
      );
      if (candidates.length === 0) {
        toastMsg = `Nenhum clube possui orçamento disponível para fazer oferta por ${p.name} agora.`;
        return;
      }
      const buyer = candidates[Math.floor(Math.random() * candidates.length)];

      const amount = Math.min(
        buyer.transferBudget,
        Math.round((p.marketValue * (0.82 + Math.random() * 0.25)) / 10000) * 10000
      );
      draft.inbox.unshift({
        id: `msg_offer_${Date.now()}`,
        date: draft.currentDate,
        from: buyer.name,
        role: 'Proposta Oficial',
        subject: `Proposta de ${formatMoney(amount)} por ${p.name}`,
        body: `Após você oferecer ${p.name} ao mercado, o ${buyer.shortName} apresentou proposta oficial de ${formatMoney(amount)} pela transferência definitiva.`,
        category: 'transferencia',
        read: false,
        important: true,
        action: {
          type: 'incoming_bid',
          playerId: p.id,
          fromClubId: buyer.id,
          amount,
          status: 'pending',
        },
      });
      toastMsg = `${buyer.shortName} fez uma proposta por ${p.name}!`;
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleOpenPressConference = () => {
    if (!gameState) return;
    const alreadyToday = gameState.inbox.some(
      (m) => m.id.startsWith('msg_press_') && m.date === gameState.currentDate
    );
    if (alreadyToday) {
      showToast('Você já concedeu uma coletiva hoje. Avance o calendário para a próxima entrevista.');
      return;
    }
    setShowPressConf(true);
  };

  const handleCompletePressConference = (res: PressConferenceResult) => {
    setShowPressConf(false);
    let alreadyToday = false;
    commitState((draft) => {
      const c = draft.clubs[draft.manager.clubId];
      if (!c) return;
      if (draft.inbox.some((m) => m.id.startsWith('msg_press_') && m.date === draft.currentDate)) {
        alreadyToday = true;
        return;
      }
      c.boardConfidence = Math.max(0, Math.min(100, c.boardConfidence + res.boardDelta));
      c.fanConfidence = Math.max(0, Math.min(100, c.fanConfidence + res.fanDelta));
      Object.values(draft.players).forEach((p) => {
        if (p.clubId === c.id) {
          p.morale = Math.max(20, Math.min(100, p.morale + res.moraleDelta));
        }
      });
      if (draft.jobMarket) {
        draft.jobMarket.boardStatus = getBoardStatus(c.boardConfidence);
      }
      draft.inbox.unshift({
        id: `msg_press_${Date.now()}`,
        date: draft.currentDate,
        from: 'Imprensa Esportiva',
        role: 'Coletiva de Imprensa',
        subject: res.headline,
        body: `${res.summary}\n\nImpacto imediato: Diretoria ${res.boardDelta >= 0 ? '+' : ''}${res.boardDelta}% · Torcida ${res.fanDelta >= 0 ? '+' : ''}${res.fanDelta}% · Moral do Elenco ${res.moraleDelta >= 0 ? '+' : ''}${res.moraleDelta}.`,
        category: 'imprensa',
        read: false,
      });
      if (Math.abs(res.boardDelta) >= 3 || Math.abs(res.fanDelta) >= 3) {
        logTimelineEvent(
          draft,
          'diretoria',
          'Repercussão na coletiva',
          `${res.headline} (Diretoria ${res.boardDelta >= 0 ? '+' : ''}${res.boardDelta}% · Torcida ${res.fanDelta >= 0 ? '+' : ''}${res.fanDelta}%)`
        );
      }
      if (c.boardConfidence <= 12 && !draft.jobMarket?.isUnemployed) {
        sackUserManager(
          draft,
          'Declarações explosivas na coletiva de imprensa somadas aos resultados encerraram a paciência do conselho.'
        );
      }
    });
    if (alreadyToday) {
      showToast('Você já concedeu uma coletiva hoje.');
      return;
    }
    showToast('Coletiva concluída! Confira a repercussão na Caixa de Entrada.');
  };

  const handleBoardRequest = (type: BoardRequestType) => {
    sound.playClick();
    commitState((draft) => {
      const c = draft.clubs[draft.manager.clubId];
      if (!c) return;

      const curMs = new Date(`${draft.currentDate}T12:00:00`).getTime();
      const recentSame = draft.inbox.find((m) => {
        if (!m.id.startsWith(`msg_board_${type}_`)) return false;
        const msgMs = new Date(`${m.date}T12:00:00`).getTime();
        return Math.floor((curMs - msgMs) / 86_400_000) < 30;
      });
      if (recentSame) {
        const msgMs = new Date(`${recentSame.date}T12:00:00`).getTime();
        const daysLeft = Math.max(1, 30 - Math.floor((curMs - msgMs) / 86_400_000));
        showToast(`Aguarde ${daysLeft} dia(s) para fazer este pedido novamente.`);
        return;
      }

      let approved = false;
      let subject = '';
      let body = '';

      if (type === 'transfer_budget') {
        if (c.boardConfidence >= 52 && c.balance > 0) {
          approved = true;
          const extra = Math.max(500_000, Math.round((c.balance * 0.14) / 100_000) * 100_000);
          c.transferBudget += extra;
          subject = `Diretoria aprova reforço de ${formatMoney(extra)} para transferências`;
          body = `Diante da confiança atual (${c.boardConfidence}%) e do caixa saudável, o conselho liberou ${formatMoney(extra)} extras para contratações.`;
        } else {
          subject = 'Diretoria nega aumento na verba de transferências';
          body = `O conselho entende que o momento financeiro e a confiança atual (${c.boardConfidence}%) não justificam um aporte extra agora.`;
        }
      } else if (type === 'wage_budget') {
        if (c.boardConfidence >= 50) {
          approved = true;
          const extraWage = Math.max(25_000, Math.round((c.wageBudget * 0.12) / 5_000) * 5_000);
          c.wageBudget += extraWage;
          subject = `Teto salarial ampliado em ${formatMoney(extraWage)}/sem`;
          body = `A diretoria concordou em elevar o orçamento semanal para renovações e reforços estratégicos.`;
        } else {
          subject = 'Diretoria recusa ampliação da folha salarial';
          body = `O conselho prefere manter a folha atual até que os resultados em campo melhorem a confiança.`;
        }
      } else if (type === 'youth_facility') {
        if (c.balance > 0) {
          approved = true;
          const cost = Math.min(Math.round(c.balance * 0.08), 2_000_000);
          c.balance -= cost;
          const positions = ['ATA', 'MEI', 'MC', 'PE', 'ZAG', 'VOL'] as const;
          const pos = positions[Math.floor(Math.random() * positions.length)];
          const names = ['Lucas Silva', 'Matheus Costa', 'Gabriel Rocha', 'João Pedro', 'Enzo Ferreira', 'Cauã Oliveira'];
          const yName = names[Math.floor(Math.random() * names.length)];
          const yId = `yp_board_${Date.now()}`;
          const ovr = 62 + Math.floor(Math.random() * 8);
          const pot = Math.min(92, ovr + 16 + Math.floor(Math.random() * 8));
          draft.youthPlayers[yId] = {
            id: yId,
            clubId: c.id,
            name: yName,
            number: 40 + Math.floor(Math.random() * 50),
            position: pos,
            altPositions: [],
            age: 16 + Math.floor(Math.random() * 2),
            nationality: c.country === 'Brasil' ? 'Brasil' : c.country,
            preferredFoot: Math.random() > 0.35 ? 'Direito' : 'Esquerdo',
            overall: ovr,
            potential: pot,
            marketValue: 900_000,
            salary: 8_000,
            contractUntil: draft.seasonYear + 3,
            morale: 90,
            condition: 96,
            sharpness: 88,
            injuryDays: 0,
            suspendedMatches: 0,
            transferListed: false,
            isYouth: true,
            individualFocus: 'nenhum',
            attributes: {
              finishing: 11, passing: 12, dribbling: 13, crossing: 10, shooting: 11,
              tackling: 10, marking: 10, heading: 10, firstTouch: 13, setPieces: 10,
              vision: 12, decisions: 11, positioning: 11, workRate: 13, composure: 11,
              aggression: 10, leadership: 9, teamwork: 12,
              pace: 14, acceleration: 14, stamina: 13, strength: 10, agility: 14, jumping: 11,
              reflexes: 6, handling: 6, kicking: 6, oneOnOnes: 6,
            },
            stats: { apps: 0, starts: 0, minutes: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0, cleanSheets: 0, xg: 0, ratingSum: 0, ratingCount: 0 },
            form: [],
          };
          subject = `Investimento na Base Sub-20 revela ${yName}!`;
          body = `Com aporte de ${formatMoney(cost)}, a captação da base trouxe ${yName} (${pos}, POT ${pot}) imediatamente para o Sub-20.`;
        } else {
          subject = 'Investimento na base adiado';
          body = 'Com o saldo em caixa negativo, o clube não conseguiu liberar recursos para a captação agora.';
        }
      } else if (type === 'stadium_expansion') {
        if (c.boardConfidence >= 62 && c.balance > 0) {
          approved = true;
          c.stadiumCapacity += 3500;
          subject = `Ampliação do ${c.stadium} aprovada (+3.500 lugares)!`;
          body = `O conselho autorizou a expansão imediata do estádio, agora com capacidade para ${c.stadiumCapacity.toLocaleString('pt-BR')} torcedores — aumentando a renda de bilheteria!`;
        } else {
          subject = 'Expansão do estádio negada';
          body = `O projeto de ampliação exige confiança mínima de 62% e caixa positivo (atual: ${c.boardConfidence}%).`;
        }
      }

      draft.inbox.unshift({
        id: `msg_board_${type}_${draft.currentDate}_${Date.now()}`,
        date: draft.currentDate,
        from: 'Presidência',
        role: 'Diretoria',
        subject,
        body,
        category: 'diretoria',
        read: false,
        important: approved,
      });
      showToast(approved ? 'Pedido aprovado pela diretoria!' : 'Pedido recusado pela diretoria.');
    });
  };

  const handleSetPlayerFocus = (playerId: string, focus: IndividualFocus) => {
    commitState((draft) => {
      const p = draft.players[playerId];
      if (p) p.individualFocus = focus;
    });
  };

  const handleReleasePlayer = (playerId: string) => {
    commitState((draft) => {
      const p = draft.players[playerId];
      if (!p) return;
      const cid = p.clubId;
      const userClub = draft.clubs[cid];
      const severance = Math.round(p.salary * 6);
      if (userClub) {
        userClub.balance -= severance;
      }
      p.clubId = 'free_agent';
      p.transferListed = false;
      const tac = draft.tactics[cid];
      if (tac) {
        tac.startingXI = tac.startingXI.filter((id) => id !== playerId);
        tac.bench = tac.bench.filter((id) => id !== playerId);
        if (tac.captainId === playerId) tac.captainId = tac.startingXI[0] || '';
        if (tac.penaltyTakerId === playerId) tac.penaltyTakerId = tac.startingXI[0] || '';
        if (tac.freeKickTakerId === playerId) tac.freeKickTakerId = tac.startingXI[0] || '';
        if (tac.cornerTakerId === playerId) tac.cornerTakerId = tac.startingXI[0] || '';
      }
      draft.inbox.unshift({
        id: `msg_rel_${Date.now()}`,
        date: draft.currentDate,
        from: 'Departamento Jurídico',
        role: 'Contratos',
        subject: `Rescisão concluída: ${p.name}`,
        body: `O contrato de ${p.name} foi rescindido em comum acordo${severance > 0 ? ` com indenização de ${formatMoney(severance)}` : ''}. O atleta agora está livre no mercado.`,
        category: 'transferencia',
        read: false,
      });
      showToast(`${p.name} rescindiu contrato${severance > 0 ? ` (multa ${formatMoney(severance)})` : ''}.`);
    });
  };

  const handleToggleShortlist = (playerId: string) => {
    commitState((draft) => {
      if (draft.shortlist.includes(playerId)) {
        draft.shortlist = draft.shortlist.filter((id) => id !== playerId);
      } else {
        draft.shortlist.push(playerId);
      }
    });
  };

  const handleCompleteSigning = (
    playerId: string,
    fee: number,
    weeklySalary: number,
    years: number,
    dealType: 'compra' | 'emprestimo' = 'compra',
    extras?: { buyOptionFee?: number; agentFee?: number; sellOnPercent?: number }
  ) => {
    let signedName = '';
    let errorMsg = '';
    commitState((draft) => {
      const p = draft.players[playerId];
      const userClub = draft.clubs[draft.manager.clubId];
      if (!p || !userClub || p.clubId === userClub.id) return;
      if (p.loan) {
        errorMsg = `${p.name} está emprestado a outro clube e não pode ser negociado diretamente agora.`;
        return;
      }
      if (fee > userClub.transferBudget) {
        errorMsg = `Orçamento de transferências insuficiente (disponível: ${formatMoney(userClub.transferBudget)}).`;
        return;
      }
      const currentWages = Object.values(draft.players)
        .filter((x) => x.clubId === userClub.id)
        .reduce((sum, x) => sum + x.salary, 0);
      if (currentWages + weeklySalary > userClub.wageBudget * 1.25) {
        errorMsg = `A diretoria bloqueou a contratação: a folha salarial excederia o limite (${formatMoney(Math.round(userClub.wageBudget * 1.25))}/sem).`;
        return;
      }

      const fromClubId = p.clubId;
      let priorSellOnNote = '';
      if (fromClubId !== 'free_agent' && draft.clubs[fromClubId]) {
        const isPermanent = dealType === 'compra';
        let sellerNet = fee;
        if (isPermanent && p.sellOnPercent && p.sellOnClubId && p.sellOnClubId !== fromClubId && draft.clubs[p.sellOnClubId] && fee > 0) {
          const cut = Math.round((fee * p.sellOnPercent) / 100);
          sellerNet = Math.max(0, fee - cut);
          draft.clubs[p.sellOnClubId].transferBudget += cut;
          draft.clubs[p.sellOnClubId].balance += cut;
          priorSellOnNote = ` (${p.sellOnPercent}% repassado ao ${draft.clubs[p.sellOnClubId].shortName})`;
        }
        draft.clubs[fromClubId].transferBudget += sellerNet;
        draft.clubs[fromClubId].balance += sellerNet;
        const oldTac = draft.tactics[fromClubId];
        if (oldTac) {
          oldTac.startingXI = oldTac.startingXI.filter((id) => id !== playerId);
          oldTac.bench = oldTac.bench.filter((id) => id !== playerId);
          ensureValidClubLineup(fromClubId, draft, true);
        }
      }

      const agentFee = extras?.agentFee || 0;
      userClub.transferBudget -= fee;
      userClub.balance -= fee + agentFee;
      if (fee > 0 && draft.finances.length > 0) {
        draft.finances[draft.finances.length - 1].transfers -= fee;
        draft.finances[draft.finances.length - 1].expenses += fee + agentFee;
      }

      const isLoan = dealType === 'emprestimo' && fromClubId !== 'free_agent';
      p.clubId = userClub.id;
      p.salary = weeklySalary;
      p.playingTimePromise = undefined;
      p.pendingRegistration = false;
      p.pendingRegistrationReason = undefined;
      if (isLoan) {
        p.contractUntil = Math.max(p.contractUntil, draft.seasonYear + 1);
        p.loan = {
          fromClubId,
          untilSeasonYear: draft.seasonYear + 1,
          fee,
          wageShare: 1,
          buyOptionFee: extras?.buyOptionFee,
        };
      } else {
        p.contractUntil = draft.seasonYear + years;
        delete p.loan;
        delete p.preContractClubId;
        delete p.releaseClause;
        if (fromClubId !== 'free_agent' && extras?.sellOnPercent && extras.sellOnPercent > 0) {
          p.sellOnPercent = extras.sellOnPercent;
          p.sellOnClubId = fromClubId;
        } else {
          delete p.sellOnPercent;
          delete p.sellOnClubId;
        }
      }
      p.transferListed = false;
      p.morale = 88;
      draft.shortlist = draft.shortlist.filter((id) => id !== playerId);
      if (draft.medicalTreatedIds) {
        draft.medicalTreatedIds = draft.medicalTreatedIds.filter((id) => id !== playerId);
      }
      draft.inbox.forEach((m) => {
        if (m.action?.type === 'incoming_bid' && m.action.status === 'pending' && m.action.playerId === playerId) {
          m.action.status = 'rejected';
        }
      });

      // Put on bench only if fit and eligible to play
      const myTac = draft.tactics[userClub.id];
      const isAvailable = p.injuryDays <= 0 && p.suspendedMatches <= 0 && !p.pendingRegistration;
      if (myTac && isAvailable && myTac.bench.length < 7 && !myTac.startingXI.includes(p.id)) {
        myTac.bench.push(p.id);
      }

      draft.transfers.unshift({
        id: `tr_${Date.now()}`,
        date: draft.currentDate,
        playerId: p.id,
        playerName: p.name,
        fromClubId,
        toClubId: userClub.id,
        fee,
      });

      draft.inbox.unshift({
        id: `msg_sign_${Date.now()}`,
        date: draft.currentDate,
        from: 'Diretoria de Futebol',
        role: 'Mercado da Bola',
        subject: isLoan ? `Empréstimo concluído: ${p.name}` : `Contratação concluída: ${p.name}`,
        body: isLoan
          ? `${p.name} (${p.position}, ${p.age} anos) chegou por empréstimo até a temporada ${draft.seasonYear + 1} (origem: ${draft.clubs[fromClubId]?.shortName || fromClubId})${fee > 0 ? `, com taxa de ${formatMoney(fee)}` : ''}. O atleta já está integrado ao elenco principal.`
          : `${p.name} (${p.position}, ${p.age} anos) assinou contrato por ${years === 1 ? '1 temporada' : `${years} anos`}${fee > 0 ? ` por ${formatMoney(fee)}` : ' em transferência gratuita'}${extras?.sellOnPercent ? ` (+${extras.sellOnPercent}% de futura venda para o ${draft.clubs[fromClubId]?.shortName || fromClubId})` : ''}${priorSellOnNote}. O atleta já está integrado ao elenco principal.`,
        category: 'transferencia',
        read: false,
      });
      logTimelineEvent(
        draft,
        isLoan ? 'emprestimo' : 'mercado',
        isLoan ? `Empréstimo: ${p.name}` : `Contratação: ${p.name}`,
        isLoan
          ? `Chegou de ${draft.clubs[fromClubId]?.shortName || fromClubId} até ${draft.seasonYear + 1}${fee > 0 ? ` (${formatMoney(fee)})` : ''}.`
          : `Assinou por ${years} ano(s)${fee > 0 ? ` por ${formatMoney(fee)}` : ' (livre)'}.`
      );
      signedName = p.name;
    });
    if (errorMsg) showToast(errorMsg);
    else if (signedName) showToast(`${signedName} contratado com sucesso!`);
  };

  const handleRespondBid = (msgId: string, accept: boolean) => {
    let toastMsg = '';
    commitState((draft) => {
      const msg = draft.inbox.find((m) => m.id === msgId);
      if (!msg || !msg.action || msg.action.type !== 'incoming_bid' || msg.action.status !== 'pending') return;

      const { playerId, fromClubId, amount } = msg.action;
      const p = draft.players[playerId];
      const userClub = draft.clubs[draft.manager.clubId];
      const buyer = draft.clubs[fromClubId];

      if (accept && p && userClub && buyer) {
        if (p.clubId !== userClub.id) {
          msg.action.status = 'rejected';
          toastMsg = `${p.name} não pertence mais ao elenco.`;
          return;
        }
        if (buyer.transferBudget < amount) {
          msg.action.status = 'rejected';
          toastMsg = `Negócio cancelado: o ${buyer.shortName} não possui mais orçamento para cobrir a proposta.`;
          return;
        }
        const mySquadCount = Object.values(draft.players).filter((pl) => pl.clubId === userClub.id).length;
        if (mySquadCount <= 12) {
          toastMsg = 'Você precisa manter pelo menos 12 atletas no elenco principal.';
          return;
        }
        msg.action.status = 'accepted';
        // Reject any other pending offers for this same player
        draft.inbox.forEach((other) => {
          if (
            other.id !== msg.id &&
            other.action?.type === 'incoming_bid' &&
            other.action.status === 'pending' &&
            other.action.playerId === playerId
          ) {
            other.action.status = 'rejected';
          }
        });

        let sellOnCut = 0;
        let sellOnRecipientName = '';
        if (p.sellOnPercent && p.sellOnClubId && p.sellOnClubId !== userClub.id && draft.clubs[p.sellOnClubId]) {
          sellOnCut = Math.round((amount * p.sellOnPercent) / 100);
          const recipient = draft.clubs[p.sellOnClubId];
          recipient.transferBudget += sellOnCut;
          recipient.balance += sellOnCut;
          sellOnRecipientName = recipient.shortName;
        }
        const netAmount = Math.max(0, amount - sellOnCut);
        userClub.transferBudget += netAmount;
        userClub.balance += netAmount;
        if (draft.finances.length > 0) {
          draft.finances[draft.finances.length - 1].transfers += netAmount;
          draft.finances[draft.finances.length - 1].income += netAmount;
        }
        buyer.transferBudget -= amount;
        buyer.balance -= amount;
        p.clubId = buyer.id;
        p.transferListed = false;
        p.playingTimePromise = undefined;
        delete p.preContractClubId;
        delete p.releaseClause;
        if (msg.action.sellOnPercent && msg.action.sellOnPercent > 0) {
          p.sellOnPercent = msg.action.sellOnPercent;
          p.sellOnClubId = userClub.id;
        } else {
          delete p.sellOnPercent;
          delete p.sellOnClubId;
        }
        draft.shortlist = draft.shortlist.filter((id) => id !== playerId);
        if (draft.medicalTreatedIds) {
          draft.medicalTreatedIds = draft.medicalTreatedIds.filter((id) => id !== playerId);
        }
        if (draft.international?.pendingCallUpsForClub) {
          draft.international.pendingCallUpsForClub = draft.international.pendingCallUpsForClub.filter(
            (id) => id !== playerId
          );
        }

        const myTac = draft.tactics[userClub.id];
        if (myTac) {
          myTac.startingXI = myTac.startingXI.filter((id) => id !== playerId);
          myTac.bench = myTac.bench.filter((id) => id !== playerId);
          if (myTac.captainId === playerId) myTac.captainId = myTac.startingXI[0] || '';
          if (myTac.penaltyTakerId === playerId) myTac.penaltyTakerId = myTac.startingXI[0] || '';
          if (myTac.freeKickTakerId === playerId) myTac.freeKickTakerId = myTac.startingXI[0] || '';
          if (myTac.cornerTakerId === playerId) myTac.cornerTakerId = myTac.startingXI[0] || '';
        }
        ensureValidClubLineup(userClub.id, draft, true);
        ensureValidClubLineup(buyer.id, draft, true);

        draft.transfers.unshift({
          id: `tr_sell_${Date.now()}`,
          date: draft.currentDate,
          playerId: p.id,
          playerName: p.name,
          fromClubId: userClub.id,
          toClubId: buyer.id,
          fee: amount,
        });
        toastMsg = `${p.name} vendido ao ${buyer.shortName} por ${formatMoney(amount)}${sellOnCut > 0 ? ` (líquido ${formatMoney(netAmount)}; ${formatMoney(sellOnCut)} ao ${sellOnRecipientName})` : ''}${msg.action.sellOnPercent ? ` + ${msg.action.sellOnPercent}% futura venda` : ''}.`;
      } else {
        msg.action.status = 'rejected';
        if (p && userClub && buyer && buyer.reputation >= userClub.reputation + 8 && p.clubId === userClub.id) {
          p.morale = Math.max(25, p.morale - 12);
          draft.inbox.unshift({
            id: `msg_unhappy_${p.id}_${Date.now()}`,
            date: draft.currentDate,
            from: p.name,
            role: 'Empresário / Atleta',
            subject: `Insatisfação: ${p.name} queria sair para o ${buyer.shortName}`,
            body: `Após a recusa da proposta de ${formatMoney(amount)} do ${buyer.name}, ${p.name} demonstrou forte insatisfação com a diretoria. O atleta acredita que a transferência seria um grande salto na carreira e teve queda de moral (-12%).`,
            category: 'contrato',
            read: false,
          });
          toastMsg = `Proposta recusada. ${p.name} ficou insatisfeito por perder a chance de ir ao ${buyer.shortName}.`;
        } else {
          toastMsg = 'Proposta de transferência recusada.';
        }
      }
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleSignPreContract = (playerId: string) => {
    let toastMsg = '';
    commitState((draft) => {
      const p = draft.players[playerId];
      const userClub = draft.clubs[draft.manager.clubId];
      if (!p || !userClub) return;
      if (p.clubId === userClub.id || p.clubId === 'free_agent') return;
      if (p.loan) {
        toastMsg = `${p.name} está emprestado e não pode assinar pré-contrato agora.`;
        return;
      }
      if (p.contractUntil > draft.seasonYear) {
        toastMsg = `${p.name} ainda tem contrato até ${p.contractUntil} e não está liberado para pré-contrato.`;
        return;
      }
      if (p.preContractClubId) {
        toastMsg = `${p.name} já possui pré-contrato assinado com ${draft.clubs[p.preContractClubId]?.shortName || p.preContractClubId}.`;
        return;
      }
      const oldClubName = draft.clubs[p.clubId]?.shortName || p.clubId;
      p.preContractClubId = userClub.id;
      draft.inbox.unshift({
        id: `msg_pre_${p.id}_${Date.now()}`,
        date: draft.currentDate,
        from: 'Diretoria de Futebol',
        role: 'Pré-Contratos (Bosman)',
        subject: `Pré-contrato assinado: ${p.name}`,
        body: `${p.name} (${p.position}, ${p.age} anos), atualmente no ${oldClubName}, assinou pré-contrato gratuito com o ${userClub.shortName}. O atleta chegará sem custos de transferência na virada da temporada.`,
        category: 'contrato',
        read: false,
      });
      logTimelineEvent(
        draft,
        'mercado',
        `Pré-contrato (Bosman): ${p.name}`,
        `Chegará de graça do ${oldClubName} ao fim da temporada.`
      );
      toastMsg = `Pré-contrato gratuito assinado com ${p.name}! Chegada na virada da temporada.`;
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handlePromoteYouth = (playerId: string) => {
    let promotedName = '';
    commitState((draft) => {
      const yp = draft.youthPlayers[playerId];
      if (!yp) return;
      yp.isYouth = false;
      yp.clubId = draft.manager.clubId;
      draft.players[yp.id] = yp;
      delete draft.youthPlayers[playerId];
      const myTac = draft.tactics[draft.manager.clubId];
      if (myTac && myTac.bench.length < 7 && !myTac.startingXI.includes(yp.id)) myTac.bench.push(yp.id);
      draft.inbox.forEach((m) => {
        if (m.action?.type === 'youth_intake' && m.action.playerId === playerId && m.action.status === 'pending') {
          m.action.status = 'promoted';
        }
      });
      promotedName = yp.name;
    });
    if (promotedName) showToast(`${promotedName} promovido ao elenco principal!`);
  };

  const handleDismissYouth = (playerId: string) => {
    commitState((draft) => {
      const yp = draft.youthPlayers[playerId];
      if (!yp) return;
      delete draft.youthPlayers[playerId];
      draft.inbox.forEach((m) => {
        if (m.action?.type === 'youth_intake' && m.action.playerId === playerId && m.action.status === 'pending') {
          m.action.status = 'dismissed';
        }
      });
      showToast(`${yp.name} liberado da base.`);
    });
  };

  const handleRespondYouth = (msgId: string, promote: boolean) => {
    commitState((draft) => {
      const msg = draft.inbox.find((m) => m.id === msgId);
      if (!msg || !msg.action || msg.action.type !== 'youth_intake' || msg.action.status !== 'pending') return;
      if (promote) {
        const yp = draft.youthPlayers[msg.action.playerId];
        if (yp) {
          yp.isYouth = false;
          yp.clubId = draft.manager.clubId;
          draft.players[yp.id] = yp;
          delete draft.youthPlayers[yp.id];
          const myTac = draft.tactics[draft.manager.clubId];
          if (myTac && myTac.bench.length < 7 && !myTac.startingXI.includes(yp.id)) {
            myTac.bench.push(yp.id);
          }
          showToast(`${yp.name} promovido ao elenco principal!`);
        }
        msg.action.status = 'promoted';
      } else {
        msg.action.status = 'dismissed';
      }
    });
  };

  const handleStartNextSeason = () => {
    sound.playClick();
    commitState((draft) => {
      const res = startNextSeason(draft);
      showToast(res.summaryMessage);
    });
    setActiveTab('inicio');
  };

  const handleRespondNationalOffer = (msgId: string, accept: boolean) => {
    sound.playClick();
    let toastMsg = '';
    let accepted = false;
    commitState((draft) => {
      const msg = draft.inbox.find((m) => m.id === msgId);
      if (!msg || !msg.action || msg.action.type !== 'national_offer' || msg.action.status !== 'pending') return;
      if (accept) {
        acceptNationalTeamJob(draft, msg.action.nationCode);
        toastMsg = `Você agora comanda a Seleção de ${msg.action.nationName}!`;
        accepted = true;
      } else {
        msg.action.status = 'rejected';
        toastMsg = `Convite da Seleção de ${msg.action.nationName} recusado.`;
      }
    });
    if (toastMsg) showToast(toastMsg);
    if (accepted) setActiveTab('selecoes');
  };

  const handleApplyNationalVacancy = (nationCode: string) => {
    sound.playClick();
    let toastMsg = '';
    commitState((draft) => {
      const res = applyForNationalVacancy(draft, nationCode);
      toastMsg = res.msg;
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleResignNationalJob = () => {
    sound.playClick();
    let toastMsg = '';
    commitState((draft) => {
      const code = draft.international?.userNationCode;
      const name = code ? draft.international?.teams[code]?.name : '';
      resignNationalTeamJob(draft);
      toastMsg = name ? `Você deixou o comando da Seleção de ${name}.` : 'Você deixou o comando da seleção.';
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleToggleNationalCallUp = (nationCode: string, playerId: string) => {
    let toastMsg = '';
    commitState((draft) => {
      const intl = ensureInternationalState(draft);
      const team = intl.teams[nationCode];
      const p = draft.players[playerId];
      if (!team || !p) return;
      if (team.squadIds.includes(playerId)) {
        team.squadIds = team.squadIds.filter((id) => id !== playerId);
        if (intl.activeWindow && p.calledUpFor === team.name) delete p.calledUpFor;
      } else {
        if (team.squadIds.length >= 23) {
          toastMsg = 'Lista completa: máximo de 23 convocados.';
          return;
        }
        team.squadIds.push(playerId);
        if (intl.activeWindow) p.calledUpFor = team.name;
        if (p.injuryDays > 0) {
          toastMsg = `${p.name} foi convocado, mas está no DM (${p.injuryDays}d).`;
        }
      }
      team.startingXI = pickBestNationalXI(team.squadIds, draft.players);
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleAutoPickNational = (nationCode: string) => {
    sound.playClick();
    let toastMsg = '';
    commitState((draft) => {
      const intl = ensureInternationalState(draft);
      const team = intl.teams[nationCode];
      if (!team) return;
      if (intl.activeWindow) {
        team.squadIds.forEach((id) => {
          const p = draft.players[id];
          if (p?.calledUpFor === team.name) delete p.calledUpFor;
        });
      }
      const auto = autoPickNationalSquad(nationCode, draft);
      team.squadIds = auto.squadIds;
      team.startingXI = auto.startingXI;
      if (intl.activeWindow) {
        team.squadIds.forEach((id) => {
          const p = draft.players[id];
          if (p) p.calledUpFor = team.name;
        });
      }
      toastMsg = `Lista automática de ${team.squadIds.length} convocados definida.`;
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleUpdateNationalFormation = (nationCode: string, formation: FormationId) => {
    commitState((draft) => {
      const intl = ensureInternationalState(draft);
      const team = intl.teams[nationCode];
      if (!team) return;
      team.formation = formation;
      team.startingXI = pickBestNationalXI(team.squadIds, draft.players);
    });
  };

  const handleApplyVacancy = (vacancyId: string) => {
    sound.playClick();
    commitState((draft) => {
      const res = applyForVacancy(draft, vacancyId);
      showToast(res.msg);
    });
  };

  const handleSignClub = (clubId: string, weeklySalary: number, years: number) => {
    sound.playClick();
    commitState((draft) => {
      if (hireUserAtClub(draft, clubId, weeklySalary, years)) {
        const name = draft.clubs[clubId]?.shortName || clubId;
        showToast(`Contrato assinado! Você é o novo técnico do ${name}.`);
        setActiveTab('inicio');
      }
    });
  };

  const handleResignClub = () => {
    sound.playClick();
    commitState((draft) => {
      const oldName = draft.clubs[draft.manager.clubId]?.shortName || '';
      resignUserClub(draft);
      showToast(`Você pediu demissão do ${oldName} e está livre no mercado.`);
    });
  };

  const handleRespondClubOffer = (msgId: string, accept: boolean) => {
    sound.playClick();
    commitState((draft) => {
      const msg = draft.inbox.find((m) => m.id === msgId);
      if (!msg || !msg.action || msg.action.type !== 'club_offer' || msg.action.status !== 'pending') return;
      if (accept) {
        const { clubId, clubName, weeklySalary, years } = msg.action;
        hireUserAtClub(draft, clubId, weeklySalary, years);
        showToast(`Bem-vindo ao ${clubName}!`);
        setActiveTab('inicio');
      } else {
        msg.action.status = 'rejected';
        showToast(`Proposta do ${msg.action.clubName} recusada.`);
      }
    });
  };

  // Career Setup screen
  if (!gameState) {
    return (
      <>
        <CareerSetup
          hasSavedCareer={Boolean(savedSnapshot)}
          savedClubId={savedSnapshot?.manager.clubId}
          savedClubName={savedSnapshot ? savedSnapshot.clubs[savedSnapshot.manager.clubId]?.shortName : undefined}
          savedManagerName={savedSnapshot?.manager.name}
          savedDate={savedSnapshot?.currentDate}
          savedSeasonYear={savedSnapshot?.seasonYear}
          onContinueCareer={handleContinueCareer}
          onDeleteSavedCareer={handleDeleteSavedCareer}
          onStartCareer={handleStartCareer}
        />
        {showSplash && (
          <SplashIntro
            clubCount={INITIAL_CLUBS.length}
            countryCount={ALL_DATABASE_COUNTRIES.length}
            onComplete={() => setShowSplash(false)}
          />
        )}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#121e33] border border-emerald-500/50 text-xs font-medium text-emerald-200 rounded-md shadow-xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  const userClub = gameState.clubs[gameState.manager.clubId];
  const isUnemployed = Boolean(gameState.jobMarket?.isUnemployed);
  const nextFixture = getNextUserFixture(gameState);
  const unreadCount = gameState.inbox.filter((m) => !m.read).length;

  // Live player reference for modal freshness
  const liveSelectedPlayer = selectedPlayer
    ? gameState.players[selectedPlayer.id] || gameState.youthPlayers[selectedPlayer.id] || selectedPlayer
    : null;

  return (
    <div className="min-h-screen w-full bg-[#080d17] text-slate-100 flex">
      <Sidebar
        club={userClub}
        manager={gameState.manager}
        activeTab={activeTab}
        unreadCount={unreadCount}
        pendingBidsCount={
          gameState.inbox.filter(
            (m) => m.action?.type === 'incoming_bid' && m.action.status === 'pending'
          ).length
        }
        shortlistCount={gameState.shortlist.length}
        isUnemployed={isUnemployed}
        onSelectTab={(tab) => {
          sound.playClick();
          setActiveTab(tab);
        }}
        onSaveGame={() => {
          saveGameState(gameState);
          showToast('Carreira salva com sucesso.');
        }}
        onExitToMenu={() => setGameState(null)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {(() => {
          const tickerItems: TickerItem[] = [];
          const recentScores = gameState.fixtures
            .filter((f) => f.played)
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 6);
          recentScores.forEach((f) => {
            const h = gameState.clubs[f.homeClubId]?.shortName || f.homeClubId;
            const a = gameState.clubs[f.awayClubId]?.shortName || f.awayClubId;
            tickerItems.push({
              id: `res_${f.id}`,
              tag: 'RESULTADO',
              text: `${h} ${f.homeGoals ?? 0} × ${f.awayGoals ?? 0} ${a} (${f.roundLabel})`,
            });
          });
          (gameState.jobMarket?.carousel || []).slice(0, 3).forEach((ev) => {
            tickerItems.push({
              id: `car_${ev.id}`,
              tag: 'TÉCNICOS',
              text: `${ev.type === 'demissao' ? 'Demissão' : 'Contratação'}: ${ev.coachName} — ${ev.clubName}`,
            });
          });
          gameState.transfers.slice(0, 3).forEach((t) => {
            const toName = gameState.clubs[t.toClubId]?.shortName || t.toClubId;
            tickerItems.push({
              id: `tr_${t.id}`,
              tag: 'MERCADO',
              text: `${t.playerName} acerta com o ${toName} (${formatMoney(t.fee)})`,
            });
          });
          gameState.inbox.slice(0, 4).forEach((m) => {
            tickerItems.push({
              id: `inb_${m.id}`,
              tag: 'NOTÍCIA',
              text: m.subject,
            });
          });

          return (
            <TopBar
              activeTab={activeTab}
              currentDate={gameState.currentDate}
              club={userClub}
              nextFixture={nextFixture}
              muted={muted}
              isUnemployed={isUnemployed}
              tickerItems={tickerItems}
              state={gameState}
              onToggleMute={() => setMuted(!muted)}
              onAdvanceDay={handleAdvanceDay}
              onAdvanceToEvent={handleAdvanceToEvent}
              onPlayMatch={(f) => setActiveMatch(f)}
              onClickTicker={(tag) => {
                if (tag === 'RESULTADO') setActiveTab('competicoes');
                else if (tag === 'TÉCNICOS') setActiveTab('empregos');
                else if (tag === 'MERCADO') setActiveTab('transferencias');
                else setActiveTab('inicio');
              }}
              onSelectSearchPlayer={(p) => setSelectedPlayer(p)}
              onSelectSearchClub={(c) => setSelectedClubId(c.id)}
            />
          );
        })()}

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          <ErrorBoundary key={activeTab} title="Erro ao exibir esta seção">
          {activeTab === 'inicio' && (
            <DashboardView
              state={gameState}
              nextFixture={nextFixture}
              onPlayMatch={(f) => setActiveMatch(f)}
              onAdvanceDay={handleAdvanceDay}
              onAdvanceToEvent={handleAdvanceToEvent}
              onNavigate={setActiveTab}
              onMarkRead={(id) =>
                commitState((draft) => {
                  const m = draft.inbox.find((x) => x.id === id);
                  if (m) m.read = true;
                })
              }
              onToggleRead={(id) =>
                commitState((draft) => {
                  const m = draft.inbox.find((x) => x.id === id);
                  if (m) m.read = !m.read;
                })
              }
              onToggleStar={(id) =>
                commitState((draft) => {
                  const m = draft.inbox.find((x) => x.id === id);
                  if (m) m.important = !m.important;
                })
              }
              onDeleteMessage={(id) =>
                commitState((draft) => {
                  const target = draft.inbox.find((x) => x.id === id);
                  if (!target || target.action?.status === 'pending') return;
                  draft.inbox = draft.inbox.filter((x) => x.id !== id);
                })
              }
              onClearRead={() =>
                commitState((draft) => {
                  const before = draft.inbox.length;
                  draft.inbox = draft.inbox.filter(
                    (m) => !m.read || m.important || m.action?.status === 'pending'
                  );
                  const removed = before - draft.inbox.length;
                  if (removed > 0) {
                    showToast(`${removed} mensagem(ns) lida(s) removida(s) da Caixa de Entrada.`);
                  }
                })
              }
              onMarkAllRead={() =>
                commitState((draft) => {
                  draft.inbox.forEach((m) => {
                    m.read = true;
                  });
                })
              }
              onRespondBid={handleRespondBid}
              onRespondYouth={handleRespondYouth}
              onRespondNationalOffer={handleRespondNationalOffer}
              onRespondClubOffer={handleRespondClubOffer}
              onOpenPressConference={handleOpenPressConference}
              onOpenPlayer={(pid) => {
                const p = gameState.players[pid];
                if (p) setSelectedPlayer(p);
              }}
              onOpenClub={(cid) => setSelectedClubId(cid)}
              onUpdateSubscriptions={(next) => {
                commitState((draft) => {
                  draft.newsSubscriptions = next;
                });
              }}
            />
          )}

          {activeTab === 'elenco' && (
            <SquadView
              state={gameState}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
              onTeamMeeting={(tone) => {
                commitState((draft) => {
                  const cid = draft.manager.clubId;
                  const squad = Object.values(draft.players).filter((p) => p.clubId === cid);
                  const tac = draft.tactics[cid];
                  if (tone === 'motivador') {
                    squad.forEach((p) => { p.morale = Math.min(100, p.morale + 6); });
                    showToast('Discurso motivador recebido com entusiasmo! (+6 moral geral)');
                  } else if (tone === 'cobranca') {
                    squad.forEach((p) => {
                      const bump = p.attributes.leadership >= 12 || p.morale < 75 ? 7 : -2;
                      p.morale = Math.max(25, Math.min(100, p.morale + bump));
                    });
                    if (tac) tac.familiarity = Math.min(100, tac.familiarity + 2);
                    showToast('Cobrança firme no vestiário! Grupo reagiu com foco.');
                  } else if (tone === 'tatico') {
                    if (tac) tac.familiarity = Math.min(100, tac.familiarity + 4);
                    squad.forEach((p) => { p.morale = Math.min(100, p.morale + 2); });
                    showToast('Reunião tática concluída! (+4% familiaridade)');
                  } else {
                    squad.forEach((p) => {
                      const bump = p.morale < 72 ? 10 : 4;
                      p.morale = Math.min(100, p.morale + bump);
                    });
                    showToast('Ambiente do vestiário fortalecido! União em alta.');
                  }
                  draft.lastTeamMeetingDate = draft.currentDate;
                });
              }}
            />
          )}

          {activeTab === 'taticas' && (
            <TacticsView
              state={gameState}
              onUpdateTactics={(next: TacticsConfig) =>
                commitState((draft) => {
                  draft.tactics[draft.manager.clubId] = next;
                })
              }
              onSelectPlayer={(p) => setSelectedPlayer(p)}
            />
          )}

          {activeTab === 'calendario' && (
            <CalendarView
              state={gameState}
              onPlayMatch={(f) => setActiveMatch(f)}
              onScheduleFriendly={(opponentClubId) => {
                sound.playClick();
                commitState((draft) => {
                  const userClubId = draft.manager.clubId;
                  const opp = draft.clubs[opponentClubId];
                  if (!opp) return;
                  const d = new Date(`${draft.currentDate}T12:00:00`);
                  let dateStr = '';
                  for (let offset = 1; offset <= 14; offset++) {
                    const cand = new Date(d);
                    cand.setDate(d.getDate() + offset);
                    const iso = cand.toISOString().slice(0, 10);
                    const busyDay = draft.fixtures.some(
                      (f) => !f.played && f.date === iso && (f.homeClubId === userClubId || f.awayClubId === userClubId)
                    );
                    if (!busyDay) {
                      dateStr = iso;
                      break;
                    }
                  }
                  if (!dateStr) {
                    const fallback = new Date(d);
                    fallback.setDate(d.getDate() + 1);
                    dateStr = fallback.toISOString().slice(0, 10);
                  }
                  draft.fixtures.push({
                    id: `fx_friend_${Date.now()}`,
                    competition: 'amistoso',
                    stage: 'league',
                    round: 1,
                    roundLabel: 'Amistoso',
                    date: dateStr,
                    homeClubId: userClubId,
                    awayClubId: opponentClubId,
                    played: false,
                  });
                  const dateBr = dateStr.split('-').reverse().join('/');
                  draft.inbox.unshift({
                    id: `msg_friend_${Date.now()}`,
                    date: draft.currentDate,
                    from: 'Departamento Técnico',
                    role: 'Agenda',
                    subject: `Amistoso confirmado contra o ${opp.shortName}`,
                    body: `O amistoso preparatório contra o ${opp.name} foi marcado para ${dateBr}. O resultado não afeta a confiança da diretoria.`,
                    category: 'competicao',
                    read: false,
                  });
                  showToast(`Amistoso agendado contra o ${opp.shortName} para ${dateBr}!`);
                });
              }}
            />
          )}

          {activeTab === 'transferencias' && (
            <TransfersView
              state={gameState}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
              onToggleShortlist={handleToggleShortlist}
              onCompleteSigning={handleCompleteSigning}
              initialOfferPlayer={offerPlayer}
              onClearInitialOffer={() => setOfferPlayer(null)}
              onOpenClub={(cid) => setSelectedClubId(cid)}
            />
          )}

          {activeTab === 'olheiros' && (
            <ScoutingView
              state={gameState}
              onToggleScout={(scoutId) =>
                commitState((draft) => {
                  const sc = draft.scouts.find((s) => s.id === scoutId);
                  if (sc) sc.active = !sc.active;
                })
              }
              onChangeScoutRegion={(scoutId, region) => {
                const labels: Record<ScoutAssignment['region'], string> = {
                  america_sul: 'América do Sul & Brasil',
                  europa: 'Ligas da Europa',
                  america_norte: 'América do Norte & Central',
                  asia: 'Ásia (AFC)',
                  africa: 'África (CAF)',
                  oceania: 'Oceania (OFC)',
                  sub21_global: 'Joias Sub-21 (Wonderkids)',
                };
                commitState((draft) => {
                  const sc = draft.scouts.find((s) => s.id === scoutId);
                  if (!sc || sc.region === region) return;
                  sc.region = region;
                  sc.label = labels[region];
                  sc.progress = 0;
                  sc.active = true;
                });
                showToast(`Olheiro realocado para: ${labels[region]}.`);
              }}
              onToggleShortlist={handleToggleShortlist}
              onOpenOffer={(p) => {
                setOfferPlayer(p);
                setActiveTab('transferencias');
              }}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
            />
          )}

          {activeTab === 'treinamento' && (
            <TrainingView
              state={gameState}
              onUpdateTraining={(next: TrainingConfig) =>
                commitState((draft) => {
                  draft.training = next;
                })
              }
              onSetPlayerFocus={handleSetPlayerFocus}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
              onMedicalAction={(playerId, mode) => {
                let toastMsg = '';
                commitState((draft) => {
                  const p = draft.players[playerId];
                  const club = draft.clubs[draft.manager.clubId];
                  if (!p || !club || p.injuryDays <= 0) return;
                  if (mode === 'physio') {
                    if ((draft.medicalTreatedIds || []).includes(p.id)) {
                      toastMsg = `${p.name} já está em protocolo intensivo. A alta é definida automaticamente pelo DM.`;
                      return;
                    }
                    const cost = Math.max(15000, Math.round(p.salary * 1.5));
                    if (club.balance < cost) {
                      toastMsg = 'Saldo insuficiente para fisioterapia intensiva.';
                      return;
                    }
                    club.balance -= cost;
                    const minDays = p.injuryDays >= 10 ? 2 : 1;
                    const reduced = Math.max(minDays, Math.ceil(p.injuryDays * 0.8));
                    p.injuryDays = reduced;
                    draft.medicalTreatedIds = Array.from(new Set([...(draft.medicalTreatedIds || []), p.id]));
                    toastMsg = `Protocolo intensivo iniciado em ${p.name}: nova previsão de ${reduced} dia(s). Alta controlada automaticamente pelo DM.`;
                  } else {
                    toastMsg = 'A liberação é controlada automaticamente pelo Departamento Médico.';
                  }
                });
                if (toastMsg) showToast(toastMsg);
              }}
            />
          )}

          {activeTab === 'comissao' && (
            <StaffView
              state={gameState}
              onHireStaff={(role: StaffRole, candidate: StaffMember) => {
                let toastMsg = '';
                commitState((draft) => {
                  const club = draft.clubs[draft.manager.clubId];
                  if (club.balance < candidate.hireFee) {
                    toastMsg = 'Saldo insuficiente para contratar este profissional.';
                    return;
                  }
                  const staff = ensureStaffState(draft);
                  club.balance -= candidate.hireFee;
                  staff.members[role] = { ...candidate, hireFee: 0 };
                  staff.candidates[role] = staff.candidates[role].filter((c) => c.id !== candidate.id);
                  draft.inbox.unshift({
                    id: `msg_staff_${candidate.id}_${draft.currentDate}`,
                    date: draft.currentDate,
                    from: 'Diretoria',
                    role: 'Recursos Humanos',
                    subject: `Novo ${STAFF_ROLE_META[role].shortTitle}: ${candidate.name}`,
                    body: `${candidate.name} (${candidate.rating}/20 em ${STAFF_ROLE_META[role].keyAttr}) assumiu oficialmente o cargo de ${STAFF_ROLE_META[role].title}. O efeito já está ativo na rotina diária do clube.`,
                    category: 'diretoria',
                    read: false,
                  });
                  logTimelineEvent(
                    draft,
                    'diretoria',
                    `Comissão técnica: ${candidate.name}`,
                    `Contratado como ${STAFF_ROLE_META[role].title} (nível ${candidate.rating}/20).`
                  );
                  toastMsg = `${candidate.name} contratado como ${STAFF_ROLE_META[role].shortTitle}!`;
                });
                if (toastMsg) showToast(toastMsg);
              }}
              onRefreshMarket={() => {
                commitState((draft) => {
                  refreshStaffCandidates(draft);
                });
                showToast('Lista de profissionais da Comissão Técnica atualizada!');
              }}
              onRenewStaff={(role: StaffRole) => {
                let msg = '';
                commitState((draft) => {
                  const res = renewStaffContract(draft, role);
                  msg = res.message;
                  if (res.ok) {
                    logTimelineEvent(draft, 'diretoria', 'Renovação na Comissão', res.message);
                  }
                });
                if (msg) showToast(msg);
              }}
              onFireStaff={(role: StaffRole) => {
                let msg = '';
                commitState((draft) => {
                  const res = fireStaffMember(draft, role);
                  msg = res.message;
                  if (res.ok) {
                    logTimelineEvent(draft, 'diretoria', 'Mudança na Comissão', res.message);
                  }
                });
                if (msg) showToast(msg);
              }}
              onToggleDelegation={(key) => {
                commitState((draft) => {
                  if (!draft.delegations) draft.delegations = {};
                  draft.delegations[key] = !draft.delegations[key];
                });
                showToast('Preferência de delegação atualizada.');
              }}
            />
          )}

          {activeTab === 'dados' && (
            <DataHubView
              state={gameState}
              onSelectPlayer={(playerId) => {
                const found = gameState.players[playerId];
                if (found) setSelectedPlayer(found);
              }}
            />
          )}

          {activeTab === 'competicoes' && (
            <CompetitionsView
              state={gameState}
              onStartNextSeason={handleStartNextSeason}
              onOpenClub={(cid) => setSelectedClubId(cid)}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
              onToggleFollowCompetition={(compId) => {
                let following = false;
                commitState((draft) => {
                  const subs = ensureNewsSubscriptions(draft);
                  if (subs.competitions.includes(compId)) {
                    subs.competitions = subs.competitions.filter((id) => id !== compId);
                    following = false;
                  } else {
                    subs.competitions.push(compId);
                    following = true;
                  }
                });
                showToast(
                  following
                    ? 'Você agora recebe notícias e resultados desta competição.'
                    : 'Assinatura desta competição removida.'
                );
              }}
            />
          )}

          {activeTab === 'historico' && (
            <ClubHistoryView state={gameState} />
          )}

          {activeTab === 'financas' && (
            <FinancesView
              state={gameState}
              onAdjustBudget={(tb, wb) =>
                commitState((draft) => {
                  const c = draft.clubs[draft.manager.clubId];
                  if (!c) return;
                  const oldPool = c.transferBudget + c.wageBudget * 52;
                  const safeTb = Math.max(0, Math.min(oldPool, tb));
                  const safeWb = Math.max(0, Math.round((oldPool - safeTb) / 52));
                  c.transferBudget = safeTb;
                  c.wageBudget = safeWb;
                })
              }
              onBoardRequest={handleBoardRequest}
              onChangeCurrency={(code: CurrencyCode) => {
                setActiveCurrency(code);
                commitState((draft) => {
                  draft.currency = code;
                });
                showToast(`Moeda alterada para ${code}.`);
              }}
              onNegotiateSponsor={() => {
                let toastMsg = '';
                commitState((draft) => {
                  const c = draft.clubs[draft.manager.clubId];
                  if (!c) return;
                  if (draft.lastSponsorNegotiationDate) {
                    const daysSince = Math.floor(
                      (new Date(draft.currentDate + 'T12:00:00').getTime() -
                        new Date(draft.lastSponsorNegotiationDate + 'T12:00:00').getTime()) /
                        86400000
                    );
                    if (daysSince < 90) {
                      toastMsg = `Aguarde ${90 - daysSince} dia(s) para renegociar o patrocínio máster.`;
                      return;
                    }
                  }
                  const deal = Math.round(
                    (Math.pow(Math.max(30, c.reputation) / 10, 2.35) * 45_000) *
                      (0.75 + (c.fanConfidence / 100) * 0.5)
                  );
                  c.balance += deal;
                  if (draft.finances.length > 0) {
                    draft.finances[draft.finances.length - 1].sponsors += deal;
                    draft.finances[draft.finances.length - 1].income += deal;
                  }
                  draft.lastSponsorNegotiationDate = draft.currentDate;
                  draft.inbox.unshift({
                    id: `msg_sponsor_${draft.currentDate}_${Date.now()}`,
                    date: draft.currentDate,
                    from: 'Marketing & Comercial',
                    role: 'Patrocínio Máster',
                    subject: `Novo acordo de patrocínio: +${formatMoney(deal)}`,
                    body: `O departamento comercial renegociou o patrocínio máster do ${c.name}, aproveitando a reputação (${c.reputation}) e o engajamento da torcida (${c.fanConfidence}%). Foram injetados ${formatMoney(deal)} no caixa do clube.`,
                    category: 'diretoria',
                    read: false,
                  });
                  logTimelineEvent(
                    draft,
                    'diretoria',
                    `Patrocínio renovado (${c.shortName})`,
                    `Novo acordo comercial garantiu +${formatMoney(deal)} no caixa.`
                  );
                  toastMsg = `Patrocínio renovado! +${formatMoney(deal)} no caixa.`;
                });
                if (toastMsg) showToast(toastMsg);
              }}
            />
          )}

          {activeTab === 'base' && (
            <YouthAcademyView
              state={gameState}
              onPromoteYouth={handlePromoteYouth}
              onDismissYouth={handleDismissYouth}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
              onSetYouthFocus={(playerId, focus) => {
                commitState((draft) => {
                  const yp = draft.youthPlayers[playerId];
                  if (yp) yp.individualFocus = focus;
                });
              }}
            />
          )}

          {activeTab === 'selecoes' && (
            <NationalTeamsView
              state={gameState}
              onApplyVacancy={handleApplyNationalVacancy}
              onResignJob={handleResignNationalJob}
              onToggleCallUp={handleToggleNationalCallUp}
              onAutoPick={handleAutoPickNational}
              onUpdateFormation={handleUpdateNationalFormation}
              onNavigateInbox={setActiveTab}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
            />
          )}

          {activeTab === 'empregos' && (
            <JobMarketView
              state={gameState}
              onApplyVacancy={handleApplyVacancy}
              onSignClub={handleSignClub}
              onResignClub={handleResignClub}
              onChangeDifficulty={(diff: GameDifficulty) => {
                commitState((draft) => {
                  draft.difficulty = diff;
                  if (draft.jobMarket) draft.jobMarket.difficulty = diff;
                });
                showToast(`Dificuldade alterada para: ${getDifficultyMeta(diff).label}`);
              }}
            />
          )}

          {activeTab === 'online' && (
            <ErrorBoundary title="Falha no modo online">
              <OnlineView state={gameState} />
            </ErrorBoundary>
          )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Live 2D Match Engine Overlay */}
      {activeMatch && (
        <MatchDayView
          fixture={activeMatch}
          state={gameState}
          onMatchFinished={handleMatchFinished}
        />
      )}

      {/* Player Profile Modal */}
      {liveSelectedPlayer && (
        <PlayerModal
          player={liveSelectedPlayer}
          club={gameState.clubs[liveSelectedPlayer.clubId]}
          seasonYear={gameState.seasonYear}
          isOwnPlayer={liveSelectedPlayer.clubId === userClub.id}
          isShortlisted={gameState.shortlist.includes(liveSelectedPlayer.id)}
          isFollowed={Boolean(gameState.newsSubscriptions?.players.includes(liveSelectedPlayer.id))}
          onToggleFollow={(pid) => {
            let following = false;
            commitState((draft) => {
              const subs = ensureNewsSubscriptions(draft);
              if (subs.players.includes(pid)) {
                subs.players = subs.players.filter((id) => id !== pid);
                following = false;
              } else {
                subs.players.push(pid);
                following = true;
              }
            });
            showToast(following ? 'Você agora segue as notícias deste jogador.' : 'Assinatura de notícias removida.');
          }}
          onClose={() => setSelectedPlayer(null)}
          onRenewContract={handleRenewContract}
          onToggleTransferList={handleToggleTransferList}
          onPraise={handlePraisePlayer}
          onCriticize={handleCriticizePlayer}
          onPromisePlayingTime={handlePromisePlayingTime}
          onOfferToClubs={handleOfferToClubs}
          onRegisterPlayer={(pid) => {
            commitState((draft) => {
              const pl = draft.players[pid];
              if (!pl || !pl.pendingRegistration) return;
              pl.pendingRegistration = false;
              pl.pendingRegistrationReason = undefined;
              ensureValidClubLineup(draft.manager.clubId, draft, true);
              draft.inbox.unshift({
                id: `msg_reg_${pid}_${Date.now()}`,
                date: draft.currentDate,
                from: 'Secretaria de Registros',
                role: 'BID / Federação',
                subject: `Atleta regularizado: ${pl.name}`,
                body: `${pl.name} teve sua documentação regularizada junto à federação e já está liberado para atuar em partidas oficiais.`,
                category: 'diretoria',
                read: false,
              });
              logTimelineEvent(
                draft,
                'diretoria',
                `Regularização (BID): ${pl.name}`,
                `Documentação aprovada; atleta liberado para partidas oficiais.`
              );
            });
          }}
          onLoanOutPlayer={(pid) => {
            let msg = '';
            commitState((draft) => {
              const pl = draft.players[pid];
              const userClub = draft.clubs[draft.manager.clubId];
              if (!pl || !userClub || pl.loan) return;
              if (pl.injuryDays > 0) {
                msg = `${pl.name} está no Departamento Médico (${pl.injuryDays}d) e não pode ser emprestado agora.`;
                return;
              }
              if (pl.pendingRegistration) {
                msg = `${pl.name} precisa estar regularizado antes de ser emprestado.`;
                return;
              }
              const userSquadCount = Object.values(draft.players).filter((x) => x.clubId === userClub.id).length;
              if (userSquadCount <= 13) {
                msg = 'Elenco muito curto para emprestar atletas neste momento.';
                return;
              }
              const target = Object.values(draft.clubs)
                .filter((c) => {
                  if (c.id === userClub.id || c.country !== userClub.country || c.reputation > userClub.reputation + 4) return false;
                  const targetSquad = Object.values(draft.players).filter((x) => x.clubId === c.id);
                  if (targetSquad.length >= 28) return false;
                  const targetWages = targetSquad.reduce((s, x) => s + x.salary, 0);
                  return targetWages + pl.salary <= c.wageBudget * 1.15;
                })
                .sort((a, b) => Math.abs(a.reputation - (userClub.reputation - 6)) - Math.abs(b.reputation - (userClub.reputation - 6)))[0];
              if (!target) {
                msg = 'Nenhum clube com espaço no elenco e orçamento salarial interessado no empréstimo.';
                return;
              }
              const loanFee = Math.round(pl.marketValue * 0.06);
              const buyOptionFee = Math.round(pl.marketValue * 1.05);
              pl.loan = {
                fromClubId: userClub.id,
                untilSeasonYear: draft.seasonYear + 1,
                fee: loanFee,
                wageShare: 1,
                buyOptionFee,
              };
              pl.clubId = target.id;
              pl.playingTimePromise = undefined;
              if (draft.medicalTreatedIds) {
                draft.medicalTreatedIds = draft.medicalTreatedIds.filter((id) => id !== pl.id);
              }
              if (draft.international?.pendingCallUpsForClub) {
                draft.international.pendingCallUpsForClub = draft.international.pendingCallUpsForClub.filter(
                  (id) => id !== pl.id
                );
              }
              userClub.balance += loanFee;
              ensureValidClubLineup(userClub.id, draft, true);
              ensureValidClubLineup(target.id, draft, true);
              draft.transfers.unshift({
                id: `tr_loan_${Date.now()}`,
                date: draft.currentDate,
                playerId: pl.id,
                playerName: pl.name,
                fromClubId: userClub.id,
                toClubId: target.id,
                fee: loanFee,
              });
              draft.inbox.unshift({
                id: `msg_loan_out_${pl.id}_${draft.currentDate}`,
                date: draft.currentDate,
                from: 'Diretoria de Futebol',
                role: 'Empréstimos',
                subject: `Atleta emprestado: ${pl.name} → ${target.shortName}`,
                body: `${pl.name} foi emprestado ao ${target.name} até a temporada ${draft.seasonYear + 1} (taxa: ${formatMoney(loanFee)}, opção de compra: ${formatMoney(buyOptionFee)}). Ele retornará automaticamente ao final da temporada.`,
                category: 'transferencia',
                read: false,
              });
              logTimelineEvent(
                draft,
                'emprestimo',
                `Empréstimo de saída: ${pl.name}`,
                `Cedido ao ${target.shortName} até ${draft.seasonYear + 1} (opção de compra: ${formatMoney(buyOptionFee)}).`
              );
              msg = `${pl.name} emprestado ao ${target.shortName}!`;
            });
            if (msg) showToast(msg);
          }}
          onExerciseBuyOption={(pid) => {
            let msg = '';
            commitState((draft) => {
              const pl = draft.players[pid];
              const userClub = draft.clubs[draft.manager.clubId];
              if (!pl || !userClub || !pl.loan?.buyOptionFee) return;
              const fee = pl.loan.buyOptionFee;
              if (userClub.transferBudget < fee) {
                msg = `Orçamento insuficiente para exercer compra (${formatMoney(fee)}).`;
                return;
              }
              const parentClub = draft.clubs[pl.loan.fromClubId];
              userClub.transferBudget -= fee;
              userClub.balance -= fee;
              if (parentClub) {
                parentClub.transferBudget += fee;
                parentClub.balance += fee;
              }
              if (draft.finances.length > 0) {
                draft.finances[draft.finances.length - 1].transfers -= fee;
                draft.finances[draft.finances.length - 1].expenses += fee;
              }
              delete pl.loan;
              pl.contractUntil = draft.seasonYear + 4;
              pl.playingTimePromise = undefined;
              draft.inbox.forEach((m) => {
                if (m.action?.type === 'incoming_bid' && m.action.status === 'pending' && m.action.playerId === pid) {
                  m.action.status = 'rejected';
                }
              });
              draft.transfers.unshift({
                id: `tr_opt_${Date.now()}`,
                date: draft.currentDate,
                playerId: pl.id,
                playerName: pl.name,
                fromClubId: parentClub?.id || 'free_agent',
                toClubId: userClub.id,
                fee,
              });
              logTimelineEvent(
                draft,
                'mercado',
                `Opção de compra exercida: ${pl.name}`,
                `Adquirido em definitivo por ${formatMoney(fee)} até ${pl.contractUntil}.`
              );
              msg = `${pl.name} comprado em definitivo por ${formatMoney(fee)}!`;
            });
            if (msg) showToast(msg);
          }}
          parentClubName={
            liveSelectedPlayer.loan?.fromClubId
              ? gameState.clubs[liveSelectedPlayer.loan.fromClubId]?.shortName
              : undefined
          }
          sellOnClubName={
            liveSelectedPlayer.sellOnClubId
              ? gameState.clubs[liveSelectedPlayer.sellOnClubId]?.shortName
              : undefined
          }
          preContractClubName={
            liveSelectedPlayer.preContractClubId
              ? gameState.clubs[liveSelectedPlayer.preContractClubId]?.shortName
              : undefined
          }
          onSignPreContract={handleSignPreContract}
          onSetFocus={handleSetPlayerFocus}
          onRelease={handleReleasePlayer}
          onToggleShortlist={handleToggleShortlist}
          onOpenOffer={(p) => {
            setSelectedPlayer(null);
            setOfferPlayer(p);
            setActiveTab('transferencias');
          }}
        />
      )}

      {/* Interactive Press Conference Modal */}
      {showPressConf && (
        <PressConferenceModal
          state={gameState}
          club={userClub}
          onComplete={handleCompletePressConference}
          onClose={() => setShowPressConf(false)}
        />
      )}

      {/* Club Profile Modal (from Global Search) */}
      {selectedClubId && gameState.clubs[selectedClubId] && (
        <ClubModal
          club={gameState.clubs[selectedClubId]}
          state={gameState}
          isFollowed={Boolean(gameState.newsSubscriptions?.clubs.includes(selectedClubId))}
          onToggleFollow={(cid) => {
            let following = false;
            commitState((draft) => {
              const subs = ensureNewsSubscriptions(draft);
              if (subs.clubs.includes(cid)) {
                subs.clubs = subs.clubs.filter((id) => id !== cid);
                following = false;
              } else {
                subs.clubs.push(cid);
                following = true;
              }
            });
            showToast(following ? 'Você agora segue as notícias deste clube.' : 'Assinatura do clube removida.');
          }}
          onSelectPlayer={(p) => setSelectedPlayer(p)}
          onOpenClub={(cid) => setSelectedClubId(cid)}
          onClose={() => setSelectedClubId(null)}
        />
      )}

      {/* Transient toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#121e33] border border-emerald-500/50 text-xs font-medium text-emerald-200 rounded-md shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
