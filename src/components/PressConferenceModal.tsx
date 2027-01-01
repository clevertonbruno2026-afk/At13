import React, { useMemo, useState } from 'react';
import { Club, SaveState } from '../types/fm';
import { getNextUserFixture } from '../engine/season';
import { ArrowRight, Mic, SkipForward, X } from 'lucide-react';
import { ClubCrest } from './ClubCrest';

export interface PressConferenceResult {
  boardDelta: number;
  fanDelta: number;
  moraleDelta: number;
  headline: string;
  summary: string;
}

interface PressConferenceModalProps {
  state: SaveState;
  club: Club;
  onComplete: (result: PressConferenceResult) => void;
  onClose: () => void;
}

type PressTone = 'Apaixonado' | 'Confiante' | 'Equilibrado' | 'Diplomático' | 'Agressivo' | 'Recusar';

interface PressOption {
  tone: PressTone;
  label: string;
  boardDelta: number;
  fanDelta: number;
  moraleDelta: number;
  quote: string;
  reaction: string;
}

interface PressQuestion {
  reporter: string;
  outlet: string;
  topic: string;
  question: string;
  options: PressOption[];
}

const TONE_BADGE: Record<PressTone, string> = {
  Apaixonado: 'bg-emerald-600/25 text-emerald-300',
  Confiante: 'bg-teal-600/25 text-teal-300',
  Equilibrado: 'bg-sky-600/25 text-sky-300',
  Diplomático: 'bg-slate-700/60 text-slate-300',
  Agressivo: 'bg-rose-600/25 text-rose-300',
  Recusar: 'bg-slate-800 text-slate-400',
};

function deltaText(val: number): string {
  return `${val > 0 ? '+' : ''}${val}`;
}

function deltaColor(val: number): string {
  if (val > 0) return 'text-emerald-400';
  if (val < 0) return 'text-rose-400';
  return 'text-slate-400';
}

export const PressConferenceModal: React.FC<PressConferenceModalProps> = ({
  state,
  club,
  onComplete,
  onClose,
}) => {
  const starPlayer = useMemo(() => {
    const squad = Object.values(state.players).filter((p) => p.clubId === club.id);
    return [...squad].sort((a, b) => b.overall - a.overall)[0];
  }, [state.players, club.id]);

  const lowMoralePlayer = useMemo(() => {
    const squad = Object.values(state.players).filter((p) => p.clubId === club.id);
    return [...squad].sort((a, b) => a.morale - b.morale)[0];
  }, [state.players, club.id]);

  const lastPlayed = useMemo(() => {
    return state.fixtures
      .filter((f) => f.played && (f.homeClubId === club.id || f.awayClubId === club.id))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [state.fixtures, club.id]);

  const nextFix = useMemo(() => getNextUserFixture(state), [state]);
  const nextOpp = nextFix
    ? state.clubs[nextFix.homeClubId === club.id ? nextFix.awayClubId : nextFix.homeClubId]
    : undefined;
  const rivalClub = state.clubs[club.rivalId];

  const lastResultContext = useMemo(() => {
    if (!lastPlayed) return null;
    const isHome = lastPlayed.homeClubId === club.id;
    const gf = (isHome ? lastPlayed.homeGoals : lastPlayed.awayGoals) ?? 0;
    const ga = (isHome ? lastPlayed.awayGoals : lastPlayed.homeGoals) ?? 0;
    const opp = state.clubs[isHome ? lastPlayed.awayClubId : lastPlayed.homeClubId];
    return {
      gf,
      ga,
      oppName: opp?.shortName || 'adversário',
      outcome: gf > ga ? 'win' : gf === ga ? 'draw' : 'loss',
    };
  }, [lastPlayed, club.id, state.clubs]);

  const lowBoard = club.boardConfidence < 45;
  const criticalBoard = club.boardConfidence < 28;

  const questions: PressQuestion[] = useMemo(
    () => [
      {
        reporter: 'Ricardo Mendes',
        outlet: 'Gazeta Esportiva',
        topic: 'Último Resultado',
        question: lastResultContext
          ? lastResultContext.outcome === 'loss'
            ? `Após a derrota por ${lastResultContext.gf}×${lastResultContext.ga} diante do ${lastResultContext.oppName}, o que precisa mudar imediatamente no ${club.shortName}?`
            : lastResultContext.outcome === 'draw'
            ? `O empate por ${lastResultContext.gf}×${lastResultContext.ga} contra o ${lastResultContext.oppName} deixou sensação de oportunidade perdida. Como você avalia o jogo?`
            : `Vitória importante por ${lastResultContext.gf}×${lastResultContext.ga} sobre o ${lastResultContext.oppName}! Esse é o nível ideal que a torcida pode esperar?`
          : `Você inicia a preparação para a temporada ${state.seasonYear} no ${club.shortName}. Qual a sua promessa para a torcida?`,
        options: [
          {
            tone: 'Apaixonado',
            label: lastResultContext?.outcome === 'loss'
              ? 'Sinto a dor da torcida tanto quanto eles. Vamos responder em campo com alma!'
              : 'Essa camisa merece entrega total e vamos brigar por cada título com paixão!',
            boardDelta: lastResultContext?.outcome === 'loss' ? 2 : 3,
            fanDelta: 6,
            moraleDelta: 5,
            quote: '"Vamos lutar por cada bola com alma e honrar a torcida."',
            reaction: 'A torcida vibrou com a postura emocional e o vestiário comprou a ideia.',
          },
          {
            tone: 'Confiante',
            label: 'Confio totalmente no processo e na qualidade do nosso elenco.',
            boardDelta: 4,
            fanDelta: 3,
            moraleDelta: 4,
            quote: '"Acreditamos no trabalho diário e os resultados virão com consistência."',
            reaction: 'A diretoria elogiou a segurança e os líderes do elenco aprovaram o apoio.',
          },
          {
            tone: 'Equilibrado',
            label: 'Precisamos manter os pés no chão, analisar os erros e evoluir rodada a rodada.',
            boardDelta: 3,
            fanDelta: 1,
            moraleDelta: 2,
            quote: '"Análise fria e evolução contínua são o caminho."',
            reaction: 'Resposta sóbria — diretoria satisfeita, torcida neutra.',
          },
          {
            tone: 'Diplomático',
            label: 'O futebol é feito de detalhes; merecíamos sorte melhor em lances decisivos.',
            boardDelta: -1,
            fanDelta: -2,
            moraleDelta: 1,
            quote: '"Detalhes decidiram a partida, mas o empenho existiu."',
            reaction: 'Parte da torcida considerou a resposta evasiva e pediu mais autocrítica.',
          },
          {
            tone: 'Agressivo',
            label: lastResultContext?.outcome === 'loss'
              ? 'A atuação foi inaceitável. Se não houver reação, haverá mudanças no time!'
              : 'Quem critica o nosso trabalho não entende nada de futebol.',
            boardDelta: criticalBoard ? -6 : -3,
            fanDelta: lastResultContext?.outcome === 'loss' ? 4 : -2,
            moraleDelta: lastResultContext?.outcome === 'loss' ? -6 : 2,
            quote: lastResultContext?.outcome === 'loss'
              ? '"Atuação abaixo do aceitável. Haverá cobrança severa."'
              : '"Críticas vazias não nos atingem."',
            reaction: lastResultContext?.outcome === 'loss'
              ? 'Jogadores ficaram tensos com a exposição pública; diretoria estranhou o tom.'
              : 'A resposta áspera dividiu a imprensa e incomodou a cúpula do clube.',
          },
        ],
      },
      {
        reporter: 'Fernanda Souza',
        outlet: 'SporTV News',
        topic: 'Pressão da Diretoria',
        question: criticalBoard
          ? `Rumores fortes indicam que o seu cargo no ${club.shortName} está por um fio (confiança em ${club.boardConfidence}%). Você teme demissão?`
          : lowBoard
          ? `A pressão interna aumentou nas últimas semanas. Você sente respaldo total da diretoria?`
          : `O presidente demonstrou confiança no seu trabalho (${club.boardConfidence}%). Você pensa em um projeto de longo prazo aqui?`,
        options: [
          {
            tone: 'Confiante',
            label: 'Meu foco é 100% no próximo jogo. Tenho capacidade para virar qualquer cenário.',
            boardDelta: lowBoard ? 5 : 4,
            fanDelta: 3,
            moraleDelta: 3,
            quote: '"Não temo pressão; confio no trabalho e no elenco."',
            reaction: 'O conselho gostou da firmeza diante da pressão externa.',
          },
          {
            tone: 'Apaixonado',
            label: 'Vivo este clube 24 horas por dia e quero deixar um legado histórico aqui.',
            boardDelta: 3,
            fanDelta: 5,
            moraleDelta: 3,
            quote: '"Quero construir história e conquistar taças importantes neste clube."',
            reaction: 'Torcedores nas redes sociais apoiaram massivamente o discurso.',
          },
          {
            tone: 'Equilibrado',
            label: 'Decisões de diretoria não controlo; cabe a mim entregar resultado em campo.',
            boardDelta: 2,
            fanDelta: 2,
            moraleDelta: 1,
            quote: '"Respeito a hierarquia e me concentro no trabalho tático."',
            reaction: 'Postura profissional bem recebida nos bastidores.',
          },
          {
            tone: 'Diplomático',
            label: 'Toda grande equipe passa por oscilações; precisamos de tempo e paciência.',
            boardDelta: criticalBoard ? -4 : -1,
            fanDelta: -3,
            moraleDelta: 1,
            quote: '"Projetos vencedores exigem paciência e continuidade."',
            reaction: 'A torcida e parte da diretoria ficaram impacientes com o pedido de tempo.',
          },
          {
            tone: 'Agressivo',
            label: 'Se a diretoria não me bancar agora, que tome a decisão que quiser!',
            boardDelta: criticalBoard ? -10 : -7,
            fanDelta: 1,
            moraleDelta: -4,
            quote: '"Não vou implorar por apoio. Meu currículo fala por mim."',
            reaction: 'Clima pesou imediatamente! Diretoria considerou a fala uma afronta direta.',
          },
        ],
      },
      {
        reporter: 'Lucas Andrade',
        outlet: 'ESPN Brasil',
        topic: 'Próximo Confronto',
        question: nextOpp
          ? `O próximo desafio é contra o ${nextOpp.name}${nextOpp.id === rivalClub?.id ? ' — UM GRANDE CLÁSSICO!' : ''}. Qual estratégia podemos esperar?`
          : rivalClub
          ? `A rivalidade contra o ${rivalClub.shortName} sempre mexe com a cidade. Como você enxerga esse duelo nesta temporada?`
          : `Qual identidade tática você quer consolidar nos próximos compromissos?`,
        options: [
          {
            tone: 'Apaixonado',
            label: `Vamos para cima desde o primeiro minuto para vencer e empolgar a arquibancada!`,
            boardDelta: 2,
            fanDelta: 5,
            moraleDelta: 4,
            quote: '"Jogaremos com coragem ofensiva para buscar os três pontos."',
            reaction: 'Ambiente do vestiário e da torcida ficou elétrico para a partida.',
          },
          {
            tone: 'Confiante',
            label: 'Estudamos muito bem o adversário e sabemos exatamente onde explorá-los.',
            boardDelta: 3,
            fanDelta: 3,
            moraleDelta: 3,
            quote: '"Nosso plano tático está pronto e os atletas sabem sua função."',
            reaction: 'Elenco ganhou confiança extra na preparação da semana.',
          },
          {
            tone: 'Equilibrado',
            label: 'Será um jogo disputado; precisamos ser sólidos defensivamente e eficientes no ataque.',
            boardDelta: 2,
            fanDelta: 1,
            moraleDelta: 2,
            quote: '"Equilíbrio entre ataque e defesa será fundamental."',
            reaction: 'Mensagem clara e realista sem expor a estratégia.',
          },
          {
            tone: 'Diplomático',
            label: `O ${nextOpp?.shortName || rivalClub?.shortName || 'adversário'} tem um time muito forte; um empate fora não seria ruim.`,
            boardDelta: -2,
            fanDelta: -4,
            moraleDelta: -2,
            quote: '"Respeitamos muito a força deles; pontuar já tem valor."',
            reaction: 'Torcedores acharam o discurso pequeno demais para a grandeza do clube.',
          },
          {
            tone: 'Agressivo',
            label: 'Eles que se preocupem conosco — não tememos ninguém!',
            boardDelta: -1,
            fanDelta: 4,
            moraleDelta: 1,
            quote: '"Não viemos para nos defender. Vamos impor respeito."',
            reaction: 'A declaração incendiou o pré-jogo e motivou ainda mais o adversário.',
          },
        ],
      },
      {
        reporter: 'Camila Freitas',
        outlet: 'Rádio Globo FM',
        topic: 'Gestão de Elenco',
        question: starPlayer
          ? `${starPlayer.name} é um dos nomes mais comentados do ${club.shortName}${lowMoralePlayer && lowMoralePlayer.morale < 65 ? `, enquanto ${lowMoralePlayer.name} parece insatisfeito com a fase` : ''}. Como está o vestiário?`
          : `Como está a gestão de grupo e a concorrência por posição no elenco?`,
        options: [
          {
            tone: 'Apaixonado',
            label: 'Tenho um grupo maravilhoso e unido. Cada jogador sabe o quanto é valorizado aqui.',
            boardDelta: 2,
            fanDelta: 3,
            moraleDelta: 5,
            quote: '"Nosso vestiário é uma família unida pelo mesmo objetivo."',
            reaction: 'Clima interno melhorou visivelmente após o elogio público.',
          },
          {
            tone: 'Confiante',
            label: starPlayer
              ? `${starPlayer.name} é decisivo e o grupo inteiro confia nele dentro de campo.`
              : 'A concorrência saudável eleva o nível de todos os titulares.',
            boardDelta: 2,
            fanDelta: 3,
            moraleDelta: 3,
            quote: starPlayer
              ? `"${starPlayer.name} representa muito bem a qualidade deste elenco."`
              : '"Todos estão prontos para decidir quando entrarem."',
            reaction: 'Destaque e companheiros receberam positivamente a declaração.',
          },
          {
            tone: 'Equilibrado',
            label: 'Valorizo mérito nos treinos: quem trabalha bem conquista minutos.',
            boardDelta: 3,
            fanDelta: 2,
            moraleDelta: 2,
            quote: '"A escalação é definida diariamente nos treinamentos."',
            reaction: 'Reservas sentiram que há espaço justo para buscar a vaga.',
          },
          {
            tone: 'Diplomático',
            label: 'Assuntos internos ficam dentro do vestiário, não comento casos individuais.',
            boardDelta: 1,
            fanDelta: 0,
            moraleDelta: 0,
            quote: '"O que acontece no vestiário permanece no vestiário."',
            reaction: 'Protegeu o grupo de polêmicas sem gerar grande euforia.',
          },
          {
            tone: 'Agressivo',
            label: 'Quem não estiver feliz ou não correr pelo time pode procurar outro clube.',
            boardDelta: -2,
            fanDelta: 2,
            moraleDelta: -7,
            quote: '"Ninguém está acima do clube. Quem não render, sai."',
            reaction: 'Alerta no vestiário! Moral dos jogadores caiu após a bronca pública.',
          },
        ],
      },
      {
        reporter: 'André Lopes',
        outlet: 'Portal Futebólico',
        topic: 'Mercado & Base',
        question: `Sobre planejamento financeiro: o ${club.shortName} prioriza reforços de peso no mercado ou aposta na Base Sub-20?`,
        options: [
          {
            tone: 'Equilibrado',
            label: 'Buscamos equilíbrio: jovens da Base Sub-20 e reforços pontuais dentro do orçamento.',
            boardDelta: 5,
            fanDelta: 2,
            moraleDelta: 1,
            quote: '"Responsabilidade financeira e olhar atento à base são nossa filosofia."',
            reaction: 'A diretoria aplaudiu o alinhamento com a saúde financeira do clube.',
          },
          {
            tone: 'Apaixonado',
            label: 'Acredito demais nos garotos da nossa base; eles carregam o DNA do clube.',
            boardDelta: 4,
            fanDelta: 4,
            moraleDelta: 2,
            quote: '"Vamos dar espaço real para os talentos formados aqui."',
            reaction: 'Torcida e diretoria gostaram da valorização das categorias de base.',
          },
          {
            tone: 'Confiante',
            label: 'Nosso departamento de olheiros já mapeou ótimas oportunidades para elevar o nível.',
            boardDelta: 2,
            fanDelta: 3,
            moraleDelta: 1,
            quote: '"Estamos monitorando o mercado global com inteligência."',
            reaction: 'Torcida ficou animada com a possibilidade de novos reforços.',
          },
          {
            tone: 'Diplomático',
            label: 'Estou satisfeito com o que tenho agora e só avaliamos o mercado se surgir saída.',
            boardDelta: 3,
            fanDelta: -1,
            moraleDelta: 3,
            quote: '"Confio no grupo atual para cumprir os objetivos."',
            reaction: 'Jogadores atuais se sentiram valorizados; torcida esperava mais ambição.',
          },
          {
            tone: 'Agressivo',
            label: 'Sem investimento da diretoria fica impossível brigar com os elencos mais caros.',
            boardDelta: -6,
            fanDelta: 5,
            moraleDelta: -2,
            quote: '"Precisamos de reforços de qualidade imediatamente."',
            reaction: 'Torcida cobrou o presidente, mas a diretoria ficou irritada com a cobrança pública!',
          },
        ],
      },
    ],
    [
      club.boardConfidence,
      club.shortName,
      criticalBoard,
      lastResultContext,
      lowBoard,
      lowMoralePlayer,
      nextOpp,
      rivalClub,
      starPlayer,
      state.seasonYear,
    ]
  );

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<PressOption[]>([]);
  const [pendingReaction, setPendingReaction] = useState<PressOption | null>(null);
  const [showFinal, setShowFinal] = useState(false);

  const currentQ = questions[step];

  const handleSelectOption = (opt: PressOption) => {
    setPendingReaction(opt);
  };

  const handleSkipQuestion = () => {
    handleSelectOption({
      tone: 'Recusar',
      label: 'Sem comentários.',
      boardDelta: -1,
      fanDelta: -1,
      moraleDelta: 0,
      quote: '"Prefiro não comentar este assunto no momento."',
      reaction: 'A imprensa estranhou a recusa em responder à pergunta.',
    });
  };

  const handleAdvance = () => {
    if (!pendingReaction) return;
    const nextAnswers = [...answers, pendingReaction];
    setAnswers(nextAnswers);
    setPendingReaction(null);
    if (step < questions.length - 1) {
      setStep(step + 1);
    } else {
      setShowFinal(true);
    }
  };

  const handleFinish = () => {
    const boardDelta = answers.reduce((s, a) => s + a.boardDelta, 0);
    const fanDelta = answers.reduce((s, a) => s + a.fanDelta, 0);
    const moraleDelta = answers.reduce((s, a) => s + a.moraleDelta, 0);
    const aggressiveCount = answers.filter((a) => a.tone === 'Agressivo').length;
    const passionateCount = answers.filter((a) => a.tone === 'Apaixonado').length;

    const headline =
      aggressiveCount >= 2
        ? `${state.manager.name} dispara na coletiva e esquenta os bastidores do ${club.shortName}`
        : passionateCount >= 2
        ? `${state.manager.name} inflama a torcida com discurso forte no ${club.shortName}`
        : boardDelta >= 10
        ? `${state.manager.name} agrada diretoria e reforça unidade no ${club.shortName}`
        : `${state.manager.name} adota postura cautelosa em coletiva pelo ${club.shortName}`;

    const summary = answers
      .map((a, idx) => `• ${questions[idx].outlet} (${questions[idx].topic}): ${a.quote}`)
      .join('\n');

    onComplete({
      boardDelta,
      fanDelta,
      moraleDelta,
      headline,
      summary,
    });
  };

  const netBoard = answers.reduce((s, a) => s + a.boardDelta, 0);
  const netFan = answers.reduce((s, a) => s + a.fanDelta, 0);
  const netMorale = answers.reduce((s, a) => s + a.moraleDelta, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] max-h-[92vh] overflow-y-auto bg-[#0e1625] border border-slate-700/80 rounded-lg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#0b1220] border-b border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center">
              <Mic className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-tight">
                Coletiva de Imprensa
              </h2>
              <div className="text-[11px] text-slate-400">
                {showFinal
                  ? `Repercussão Final · ${club.shortName}`
                  : `Pergunta ${step + 1} de ${questions.length} · ${currentQ.topic} · ${club.shortName}`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ClubCrest
              clubId={club.id}
              size={34}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              accentColor={club.accentColor}
              abbr={club.abbr}
              pattern={club.crestPattern}
            />
            <button
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Progress */}
          <div className="flex items-center gap-1.5">
            {questions.map((_, idx) => (
              <div
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  showFinal || idx < step
                    ? 'bg-emerald-500'
                    : idx === step
                    ? 'bg-emerald-400'
                    : 'bg-slate-800'
                }`}
              />
            ))}
          </div>

          {showFinal ? (
            <div className="space-y-5">
              <div className="text-center space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  Coletiva Encerrada
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Repercussão na Imprensa & nos Bastidores
                </h3>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#0b1220] border border-slate-800 rounded-md p-4 text-center">
                  <div className="text-[11px] text-slate-400">Diretoria</div>
                  <div className={`font-mono-num text-2xl font-bold mt-1 ${deltaColor(netBoard)}`}>
                    {deltaText(netBoard)}%
                  </div>
                </div>
                <div className="bg-[#0b1220] border border-slate-800 rounded-md p-4 text-center">
                  <div className="text-[11px] text-slate-400">Torcida</div>
                  <div className={`font-mono-num text-2xl font-bold mt-1 ${deltaColor(netFan)}`}>
                    {deltaText(netFan)}%
                  </div>
                </div>
                <div className="bg-[#0b1220] border border-slate-800 rounded-md p-4 text-center">
                  <div className="text-[11px] text-slate-400">Moral do Elenco</div>
                  <div className={`font-mono-num text-2xl font-bold mt-1 ${deltaColor(netMorale)}`}>
                    {deltaText(netMorale)}
                  </div>
                </div>
              </div>

              <div className="bg-[#080d17] border border-slate-800 rounded-md p-4 space-y-2 max-h-[210px] overflow-y-auto">
                {answers.map((a, idx) => (
                  <div key={idx} className="text-xs pb-2 border-b border-slate-800/70 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sky-400 font-semibold">{questions[idx].topic}</span>
                      <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${TONE_BADGE[a.tone]}`}>
                        {a.tone}
                      </span>
                    </div>
                    <p className="text-slate-300 mt-1 italic">{a.quote}</p>
                  </div>
                ))}
              </div>

              <button
                onClick={handleFinish}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-md transition-colors cursor-pointer"
              >
                Aplicar Impacto e Voltar ao Clube
              </button>
            </div>
          ) : pendingReaction ? (
            <div className="space-y-4">
              <div className="bg-[#080d17] border border-slate-800 rounded-md p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Sua declaração</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${TONE_BADGE[pendingReaction.tone]}`}>
                    {pendingReaction.tone}
                  </span>
                </div>
                <p className="text-sm text-white italic">{pendingReaction.quote}</p>
              </div>

              <div className="bg-[#0b1220] border border-slate-700 rounded-md p-4 space-y-3">
                <div className="text-xs font-semibold text-amber-300">
                  Reação imediata na sala de imprensa:
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{pendingReaction.reaction}</p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                  <div className="text-center">
                    <div className="text-[10px] text-slate-500">Diretoria</div>
                    <div className={`font-mono-num text-sm font-bold ${deltaColor(pendingReaction.boardDelta)}`}>
                      {deltaText(pendingReaction.boardDelta)}%
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-slate-500">Torcida</div>
                    <div className={`font-mono-num text-sm font-bold ${deltaColor(pendingReaction.fanDelta)}`}>
                      {deltaText(pendingReaction.fanDelta)}%
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-slate-500">Jogadores</div>
                    <div className={`font-mono-num text-sm font-bold ${deltaColor(pendingReaction.moraleDelta)}`}>
                      {deltaText(pendingReaction.moraleDelta)}
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={handleAdvance}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {step < questions.length - 1 ? 'Próxima Pergunta' : 'Ver Repercussão Final'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="bg-[#080d17] border border-slate-800 rounded-md p-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-sky-400">
                  {currentQ.reporter} · {currentQ.outlet}
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">"{currentQ.question}"</p>
              </div>

              <div className="space-y-2">
                {currentQ.options.map((opt) => (
                  <button
                    key={opt.tone}
                    onClick={() => handleSelectOption(opt)}
                    className="w-full text-left p-3 rounded-md bg-[#0b1220] hover:bg-[#152238] border border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-mono-num font-bold uppercase tracking-wider px-2 py-0.5 rounded ${TONE_BADGE[opt.tone]}`}>
                        {opt.tone}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono-num">
                        Dir <span className={deltaColor(opt.boardDelta)}>{deltaText(opt.boardDelta)}</span>
                        {' · '}Tor <span className={deltaColor(opt.fanDelta)}>{deltaText(opt.fanDelta)}</span>
                        {' · '}Jog <span className={deltaColor(opt.moraleDelta)}>{deltaText(opt.moraleDelta)}</span>
                      </span>
                    </div>
                    <div className="text-xs text-slate-200 leading-relaxed">{opt.label}</div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-end pt-1">
                <button
                  onClick={handleSkipQuestion}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Recusar comentar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
