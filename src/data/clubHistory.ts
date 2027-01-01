import { Club, CompetitionType, SaveState } from '../types/fm';
import { getCompetitionName } from '../engine/season';

export type HonourScope = 'internacional' | 'nacional' | 'estadual';

export interface ClubHonour {
  competitionId?: CompetitionType;
  name: string;
  count: number;
  years?: string;
  scope: HonourScope;
}

export interface ClubHistoryProfile {
  nickname?: string;
  summary: string;
  legends: string[];
  honours: ClubHonour[];
}

export interface PastWinnerEntry {
  year: number;
  championId?: string;
  championName: string;
  runnerUpId?: string;
  runnerUpName?: string;
  source: 'real' | 'carreira';
}

export interface MergedClubHonour {
  key: string;
  competitionId?: CompetitionType;
  name: string;
  scope: HonourScope;
  realCount: number;
  careerCount: number;
  totalCount: number;
  yearsText: string;
  careerYears: string[];
}

/**
 * Curated real historical honours (through 2026) for major clubs across all 6 continents.
 * Dynamic career trophies from 2027+ are automatically merged on top via getClubFullHistory().
 */
export const CLUB_HISTORY_DB: Record<string, ClubHistoryProfile> = {
  // ==================== BRASIL ====================
  flamengo: {
    nickname: 'Mengão • Rubro-Negro',
    summary: 'Um dos clubes mais populares e vitoriosos do futebol mundial, marcado pela era Zico nos anos 80 e pelas conquistas recentes da América e do Brasil.',
    legends: ['Zico', 'Leandro', 'Júnior', 'Adriano', 'Gabigol', 'Arrascaeta', 'Bruno Henrique'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1981', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 4, years: '2025, 2022, 2019, 1981', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 8, years: '2025, 2020, 2019, 2009, 1992, 1983, 1982, 1980', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 5, years: '2024, 2022, 2013, 2006, 1990', scope: 'nacional' },
      { competitionId: 'supercopa_brasil', name: 'Supercopa do Brasil', count: 3, years: '2025, 2021, 2020', scope: 'nacional' },
      { competitionId: 'carioca', name: 'Campeonato Carioca', count: 39, years: 'último: 2025', scope: 'estadual' },
    ],
  },
  palmeiras: {
    nickname: 'Verdão • Maior Campeão Nacional',
    summary: 'Recordista de títulos brasileiros e protagonista recente da América do Sul com múltiplas Libertadores e hegemonia estadual.',
    legends: ['Ademir da Guia', 'Dudu (Olegário)', 'Marcos', 'Oberdan Cattani', 'Evair', 'Gustavo Gómez', 'Raphael Veiga'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 3, years: '2021, 2020, 1999', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 12, years: '2023, 2022, 2018, 2016, 1994, 1993, 1973, 1972...', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 4, years: '2020, 2015, 2012, 1998', scope: 'nacional' },
      { competitionId: 'supercopa_brasil', name: 'Supercopa do Brasil', count: 1, years: '2023', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 2, years: '2013, 2003', scope: 'nacional' },
      { competitionId: 'paulistao', name: 'Campeonato Paulista', count: 26, years: 'último: 2024', scope: 'estadual' },
    ],
  },
  sao_paulo: {
    nickname: 'Tricolor Paulista',
    summary: 'Referência internacional do futebol brasileiro, tricampeão mundial e primeiro brasileiro a conquistar três Libertadores.',
    legends: ['Rogério Ceni', 'Raí', 'Telê Santana', 'Müller', 'Careca', 'Diego Lugano', 'Muricy Ramalho'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 3, years: '2005, 1993, 1992', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 3, years: '2005, 1993, 1992', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 1, years: '2012', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 6, years: '2008, 2007, 2006, 1991, 1986, 1977', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '2023', scope: 'nacional' },
      { competitionId: 'supercopa_brasil', name: 'Supercopa do Brasil', count: 1, years: '2024', scope: 'nacional' },
      { competitionId: 'paulistao', name: 'Campeonato Paulista', count: 22, years: 'último: 2021', scope: 'estadual' },
    ],
  },
  corinthians: {
    nickname: 'Timão • Todo Poderoso',
    summary: 'Gigante paulista de torcida apaixonada, bicampeão mundial FIFA e colecionador de títulos nacionais e estaduais.',
    legends: ['Sócrates', 'Rivelino', 'Marcelinho Carioca', 'Cássio', 'Neto', 'Emerson Sheik', 'Wladimir'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial de Clubes FIFA', count: 2, years: '2012, 2000', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '2012', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 7, years: '2017, 2015, 2011, 2005, 1999, 1998, 1990', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 3, years: '2009, 2002, 1995', scope: 'nacional' },
      { competitionId: 'supercopa_brasil', name: 'Supercopa do Brasil', count: 1, years: '1991', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '2008', scope: 'nacional' },
      { competitionId: 'paulistao', name: 'Campeonato Paulista', count: 31, years: 'último: 2025', scope: 'estadual' },
    ],
  },
  santos: {
    nickname: 'Peixe • Alvinegro Praiano',
    summary: 'Casa de Pelé e Neymar, eternizou o futebol arte mundial nos anos 60 e revelou gerações lendárias de craques.',
    legends: ['Pelé', 'Pepe', 'Coutinho', 'Zito', 'Robinho', 'Neymar', 'Giovanni'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 2, years: '1963, 1962', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 3, years: '2011, 1963, 1962', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 8, years: '2004, 2002, 1968, 1965, 1964, 1963, 1962, 1961', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '2010', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '2024', scope: 'nacional' },
      { competitionId: 'paulistao', name: 'Campeonato Paulista', count: 22, years: 'último: 2016', scope: 'estadual' },
    ],
  },
  gremio: {
    nickname: 'Imortal Tricolor',
    summary: 'Tradição copeira gaúcha com três Libertadores, Mundial Intercontinental e cinco Copas do Brasil.',
    legends: ['Renato Portaluppi', 'Hugo de León', 'Paulo Nunes', 'Danrlei', 'Kannemann', 'Geromel', 'Luan'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1983', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 3, years: '2017, 1995, 1983', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 2, years: '1996, 1981', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 5, years: '2016, 2001, 1997, 1994, 1989', scope: 'nacional' },
      { competitionId: 'supercopa_brasil', name: 'Supercopa do Brasil', count: 1, years: '1990', scope: 'nacional' },
      { competitionId: 'gaucho', name: 'Campeonato Gaúcho', count: 43, years: 'último: 2024', scope: 'estadual' },
    ],
  },
  internacional: {
    nickname: 'Colorado • Clube do Povo',
    summary: 'Campeão mundial FIFA sobre o Barcelona e tricampeão brasileiro invicto em 1979.',
    legends: ['Falcão', 'Figueroa', 'Fernandão', 'D’Alessandro', 'Valdomiro', 'Carpegiani', 'Taffarel'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial de Clubes FIFA', count: 1, years: '2006', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 2, years: '2010, 2006', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 1, years: '2008', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 3, years: '1979, 1976, 1975', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '1992', scope: 'nacional' },
      { competitionId: 'gaucho', name: 'Campeonato Gaúcho', count: 46, years: 'último: 2025', scope: 'estadual' },
    ],
  },
  cruzeiro: {
    nickname: 'Raposa • Maior de Minas',
    summary: 'Recordista histórico da Copa do Brasil com 6 conquistas e bicampeão da Libertadores.',
    legends: ['Tostão', 'Dirceu Lopes', 'Alex', 'Fábio', 'Joãozinho', 'Piazza', 'Ronaldo Fenômeno'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 2, years: '1997, 1976', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 4, years: '2014, 2013, 2003, 1966', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 6, years: '2018, 2017, 2003, 2000, 1996, 1993', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '2022', scope: 'nacional' },
      { competitionId: 'mineiro', name: 'Campeonato Mineiro', count: 38, years: 'último: 2019', scope: 'estadual' },
    ],
  },
  atletico_mg: {
    nickname: 'Galo • Alvinegro Mineiro',
    summary: 'Campeão da Libertadores em 2013 e protagonista de grandes conquistas nacionais como a dobradinha de 2021.',
    legends: ['Reinaldo', 'Dadá Maravilha', 'Ronaldinho Gaúcho', 'Hulk', 'Toninho Cerezo', 'Victor', 'Éder Aleixo'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '2013', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 3, years: '2021, 1971, 1937', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 2, years: '2021, 2014', scope: 'nacional' },
      { competitionId: 'supercopa_brasil', name: 'Supercopa do Brasil', count: 1, years: '2022', scope: 'nacional' },
      { competitionId: 'mineiro', name: 'Campeonato Mineiro', count: 50, years: 'último: 2025', scope: 'estadual' },
    ],
  },
  fluminense: {
    nickname: 'Fluzão • Tricolor das Laranjeiras',
    summary: 'Tradicional clube carioca, campeão da Libertadores 2023 e tetracampeão brasileiro.',
    legends: ['Castilho', 'Assis', 'Washington', 'Fred', 'Thiago Silva', 'Conca', 'Germán Cano'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '2023', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 4, years: '2012, 2010, 1984, 1970', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '2007', scope: 'nacional' },
      { competitionId: 'carioca', name: 'Campeonato Carioca', count: 33, years: 'último: 2023', scope: 'estadual' },
    ],
  },
  botafogo: {
    nickname: 'Fogão • Glorioso',
    summary: 'Berço de Garrincha e Nilton Santos, viveu temporada histórica em 2024 conquistando Libertadores e Brasileirão.',
    legends: ['Garrincha', 'Nilton Santos', 'Didi', 'Jairzinho', 'Túlio Maravilha', 'Jefferson', 'Luiz Henrique'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '2024', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 3, years: '2024, 1995, 1968', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 2, years: '2021, 2015', scope: 'nacional' },
      { competitionId: 'carioca', name: 'Campeonato Carioca', count: 21, years: 'último: 2018', scope: 'estadual' },
    ],
  },
  vasco: {
    nickname: 'Gigante da Colina • Cruzmaltino',
    summary: 'Pioneiro na luta contra o racismo no futebol, campeão da Libertadores em 1998 e tetracampeão brasileiro.',
    legends: ['Roberto Dinamite', 'Edmundo', 'Romário', 'Juninho Pernambucano', 'Barbosa', 'Bellini', 'Ademir Menezes'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '1998', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 4, years: '2000, 1997, 1989, 1974', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '2011', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '2009', scope: 'nacional' },
      { competitionId: 'carioca', name: 'Campeonato Carioca', count: 24, years: 'último: 2016', scope: 'estadual' },
    ],
  },
  bahia: {
    nickname: 'Tricolor de Aço • Esquadrão',
    summary: 'Primeiro campeão brasileiro da história (1959) e maior força tradicional da Bahia.',
    legends: ['Bobô', 'Douglas', 'Beijoca', 'Sanhô', 'Charles', 'Marinho Chagas', 'Éverton Ribeiro'],
    honours: [
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 2, years: '1988, 1959', scope: 'nacional' },
      { competitionId: 'baiano', name: 'Campeonato Baiano', count: 51, years: 'último: 2025', scope: 'estadual' },
    ],
  },
  athletico_pr: {
    nickname: 'Furacão',
    summary: 'Modelo de gestão e estrutura moderna, bicampeão da Sul-Americana e campeão brasileiro e da Copa do Brasil.',
    legends: ['Sicupira', 'Barcímio', 'Alex Mineiro', 'Kléberson', 'Fernandinho', 'Nikão', 'Weverton'],
    honours: [
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 2, years: '2021, 2018', scope: 'internacional' },
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 1, years: '2001', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '2019', scope: 'nacional' },
      { competitionId: 'paranaense', name: 'Campeonato Paranaense', count: 28, years: 'último: 2024', scope: 'estadual' },
    ],
  },
  fortaleza: {
    nickname: 'Leão do Pici',
    summary: 'Protagonista da ascensão nordestina no futebol brasileiro, finalista da Sul-Americana e hegemônico no Ceará.',
    legends: ['Clodoaldo', 'Tinga', 'Yago Pikachu', 'Rinaldo', 'Juan Pablo Vojvoda'],
    honours: [
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '2018', scope: 'nacional' },
      { competitionId: 'cearense', name: 'Campeonato Cearense', count: 46, years: 'último: 2023', scope: 'estadual' },
    ],
  },
  sport: {
    nickname: 'Leão da Ilha',
    summary: 'Campeão brasileiro de 1987 e da Copa do Brasil de 2008, gigante pernambucano.',
    legends: ['Magrão', 'Carlinhos Bala', 'Diego Souza', 'Dário', 'Durval'],
    honours: [
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 1, years: '1987', scope: 'nacional' },
      { competitionId: 'copa_brasil', name: 'Copa do Brasil', count: 1, years: '2008', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '1990', scope: 'nacional' },
      { competitionId: 'pernambucano', name: 'Campeonato Pernambucano', count: 45, years: 'último: 2025', scope: 'estadual' },
    ],
  },
  coritiba: {
    nickname: 'Coxa',
    summary: 'Primeiro clube paranaense campeão brasileiro (1985) e recordista estadual no Paraná.',
    legends: ['Alex', 'Dirceu Krüger', 'Lela', 'Tostão (PR)', 'Rafael'],
    honours: [
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 1, years: '1985', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 2, years: '2010, 2007', scope: 'nacional' },
      { competitionId: 'paranaense', name: 'Campeonato Paranaense', count: 39, years: 'último: 2022', scope: 'estadual' },
    ],
  },
  guarani: {
    nickname: 'Bugre',
    summary: 'Único clube do interior brasileiro a conquistar o Brasileirão Série A (1978).',
    legends: ['Careca', 'Zenon', 'Jorge Mendonça', 'Renato', 'Amoroso'],
    honours: [
      { competitionId: 'brasileirao', name: 'Brasileirão Série A', count: 1, years: '1978', scope: 'nacional' },
      { competitionId: 'serie_b', name: 'Brasileirão Série B', count: 1, years: '1981', scope: 'nacional' },
    ],
  },

  // ==================== AMÉRICA DO SUL ====================
  river_plate: {
    nickname: 'Los Millonarios',
    summary: 'Maior vencedor do futebol argentino, reconhecido pelo estilo ofensivo e pela histórica final da Libertadores de 2018.',
    legends: ['Labruna', 'Di Stéfano', 'Enzo Francescoli', 'Ariel Ortega', 'Marcelo Gallardo', 'Julián Álvarez'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1986', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 4, years: '2018, 2015, 1996, 1986', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 1, years: '2014', scope: 'internacional' },
      { competitionId: 'argentina_primera', name: 'Primera División Argentina', count: 38, years: 'último: 2023', scope: 'nacional' },
    ],
  },
  boca_juniors: {
    nickname: 'Xeneizes',
    summary: 'Gigante de La Bombonera, hexacampeão da Libertadores e tricampeão mundial.',
    legends: ['Diego Maradona', 'Juan Román Riquelme', 'Martín Palermo', 'Carlos Tevez', 'Carlos Bianchi', 'Óscar Córdoba'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 3, years: '2003, 2000, 1977', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 6, years: '2007, 2003, 2001, 2000, 1978, 1977', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 2, years: '2005, 2004', scope: 'internacional' },
      { competitionId: 'argentina_primera', name: 'Primera División Argentina', count: 35, years: 'último: 2022', scope: 'nacional' },
    ],
  },
  independiente: {
    nickname: 'Rey de Copas',
    summary: 'Maior campeão histórico da CONMEBOL Libertadores com sete conquistas, sendo quatro consecutivas.',
    legends: ['Ricardo Bochini', 'Daniel Bertoni', 'Jorge Burruchaga', 'Sergio Agüero'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 2, years: '1984, 1973', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 7, years: '1984, 1975, 1974, 1973, 1972, 1965, 1964', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 2, years: '2017, 2010', scope: 'internacional' },
      { competitionId: 'argentina_primera', name: 'Primera División Argentina', count: 16, years: 'último: 2002', scope: 'nacional' },
    ],
  },
  racing: {
    nickname: 'La Academia',
    summary: 'Primeiro clube argentino campeão mundial e campeão da Sul-Americana 2024.',
    legends: ['Diego Milito', 'Lisandro López', 'Juan José Pizzuti', 'Lautaro Martínez'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1967', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '1967', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 1, years: '2024', scope: 'internacional' },
      { competitionId: 'argentina_primera', name: 'Primera División Argentina', count: 18, years: 'último: 2019', scope: 'nacional' },
    ],
  },
  penarol: {
    nickname: 'Manya • Carbonero',
    summary: 'Um dos pilares da história sul-americana, pentacampeão da Libertadores e tricampeão mundial.',
    legends: ['Alberto Spencer', 'Fernando Morena', 'Antonio Pacheco', 'Diego Forlán'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 3, years: '1982, 1966, 1961', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 5, years: '1987, 1982, 1966, 1961, 1960', scope: 'internacional' },
      { competitionId: 'uruguay_primera', name: 'Campeonato Uruguaio', count: 52, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  nacional_uruguay: {
    nickname: 'El Bolso',
    summary: 'Tricampeão mundial e tricampeão da Libertadores, maior rival do Peñarol em Montevidéu.',
    legends: ['Héctor Scarone', 'Hugo de León', 'Álvaro Recoba', 'Luis Suárez'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 3, years: '1988, 1980, 1971', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 3, years: '1988, 1980, 1971', scope: 'internacional' },
      { competitionId: 'uruguay_primera', name: 'Campeonato Uruguaio', count: 49, years: 'último: 2022', scope: 'nacional' },
    ],
  },
  olimpia: {
    nickname: 'El Decano • Rey de Copas',
    summary: 'Único clube paraguaio campeão mundial e tricampeão da CONMEBOL Libertadores.',
    legends: ['Éver Hugo Almeida', 'Raúl Vicente Amarilla', 'Roque Santa Cruz', 'José Cardozo'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1979', scope: 'internacional' },
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 3, years: '2002, 1990, 1979', scope: 'internacional' },
      { competitionId: 'paraguay_primera', name: 'Primera División Paraguaia', count: 47, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  colo_colo: {
    nickname: 'El Cacique',
    summary: 'Maior campeão chileno e único clube do país a vencer a CONMEBOL Libertadores.',
    legends: ['Carlos Caszely', 'Marcelo Barticciotto', 'Arturo Vidal', 'Alexis Sánchez'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '1991', scope: 'internacional' },
      { competitionId: 'chile_primera', name: 'Campeonato Chileno', count: 34, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  atletico_nacional: {
    nickname: 'Verdolaga',
    summary: 'Maior potência do futebol colombiano, bicampeão da CONMEBOL Libertadores.',
    legends: ['René Higuita', 'Faustino Asprilla', 'Víctor Aristizábal', 'Franco Armani'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 2, years: '2016, 1989', scope: 'internacional' },
      { competitionId: 'colombia_primera_a', name: 'Categoría Primera A', count: 18, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  ldu_quito: {
    nickname: 'La U',
    summary: 'Maior colecionador de títulos continentais do Equador, campeão da Libertadores e bicampeão da Sul-Americana.',
    legends: ['José Francisco Cevallos', 'Claudio Bieler', 'Patricio Urrutia', 'Alex Aguinaga'],
    honours: [
      { competitionId: 'libertadores', name: 'CONMEBOL Libertadores', count: 1, years: '2008', scope: 'internacional' },
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 2, years: '2023, 2009', scope: 'internacional' },
      { competitionId: 'ecuador_serie_a', name: 'Serie A do Equador', count: 13, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  ind_del_valle: {
    nickname: 'Matagigantes',
    summary: 'Referência moderna de formação de atletas na América do Sul, bicampeão da Sul-Americana.',
    legends: ['Moisés Caicedo', 'Piero Hincapié', 'Kendry Páez', 'Moisés Ramírez'],
    honours: [
      { competitionId: 'sulamericana', name: 'CONMEBOL Sul-Americana', count: 2, years: '2022, 2019', scope: 'internacional' },
      { competitionId: 'ecuador_serie_a', name: 'Serie A do Equador', count: 1, years: '2021', scope: 'nacional' },
    ],
  },

  // ==================== EUROPA ====================
  real_madrid: {
    nickname: 'Los Blancos • Merengues',
    summary: 'O clube mais laureado da história da UEFA Champions League, sinônimo de grandeza europeia e mundial.',
    legends: ['Di Stéfano', 'Raúl', 'Zinedine Zidane', 'Cristiano Ronaldo', 'Luka Modrić', 'Sergio Ramos', 'Karim Benzema'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 9, years: '2024, 2022, 2018, 2017, 2016, 2014, 2002...', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 15, years: '2024, 2022, 2018, 2017, 2016, 2014, 2002...', scope: 'internacional' },
      { competitionId: 'uefa_super_cup', name: 'UEFA Super Cup', count: 6, years: '2024, 2022, 2017, 2016, 2014, 2002', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'UEFA Europa League / Taça UEFA', count: 2, years: '1986, 1985', scope: 'internacional' },
      { competitionId: 'laliga', name: 'LaLiga', count: 36, years: 'último: 2024', scope: 'nacional' },
      { competitionId: 'copa_del_rey', name: 'Copa del Rey', count: 20, years: 'último: 2023', scope: 'nacional' },
    ],
  },
  barcelona: {
    nickname: 'Barça • Blaugrana',
    summary: 'Símbolo do jogo de posse e da La Masia, pentacampeão europeu e protagonista do histórico sextete.',
    legends: ['Johan Cruyff', 'Ronaldinho', 'Lionel Messi', 'Xavi', 'Andrés Iniesta', 'Carles Puyol', 'Pep Guardiola'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial de Clubes FIFA', count: 3, years: '2015, 2011, 2009', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 5, years: '2015, 2011, 2009, 2006, 1992', scope: 'internacional' },
      { competitionId: 'uefa_super_cup', name: 'UEFA Super Cup', count: 5, years: '2015, 2011, 2009, 1997, 1992', scope: 'internacional' },
      { competitionId: 'laliga', name: 'LaLiga', count: 28, years: 'último: 2025', scope: 'nacional' },
      { competitionId: 'copa_del_rey', name: 'Copa del Rey', count: 32, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  atletico_madrid: {
    nickname: 'Colchoneros',
    summary: 'Terceiro gigante espanhol, tricampeão da Europa League e marcado pela garra de Diego Simeone.',
    legends: ['Luis Aragonés', 'Fernando Torres', 'Antoine Griezmann', 'Diego Godín', 'Koke'],
    honours: [
      { competitionId: 'europa_league', name: 'UEFA Europa League', count: 3, years: '2018, 2012, 2010', scope: 'internacional' },
      { competitionId: 'uefa_super_cup', name: 'UEFA Super Cup', count: 3, years: '2018, 2012, 2010', scope: 'internacional' },
      { competitionId: 'laliga', name: 'LaLiga', count: 11, years: 'último: 2021', scope: 'nacional' },
      { competitionId: 'copa_del_rey', name: 'Copa del Rey', count: 10, years: 'último: 2013', scope: 'nacional' },
    ],
  },
  sevilla: {
    nickname: 'Los Nervionenses • Rei da Europa League',
    summary: 'Recordista absoluto da UEFA Europa League com sete conquistas.',
    legends: ['Jesús Navas', 'Frédéric Kanouté', 'Ivan Rakitić', 'Daniel Alves'],
    honours: [
      { competitionId: 'europa_league', name: 'UEFA Europa League', count: 7, years: '2023, 2020, 2016, 2015, 2014, 2007, 2006', scope: 'internacional' },
      { competitionId: 'laliga', name: 'LaLiga', count: 1, years: '1946', scope: 'nacional' },
      { competitionId: 'copa_del_rey', name: 'Copa del Rey', count: 5, years: 'último: 2010', scope: 'nacional' },
    ],
  },
  liverpool: {
    nickname: 'The Reds',
    summary: 'Maior clube inglês em conquistas europeias, dono de seis Champions Leagues e 20 títulos ingleses.',
    legends: ['Kenny Dalglish', 'Steven Gerrard', 'Ian Rush', 'Mohamed Salah', 'Virgil van Dijk', 'Jürgen Klopp'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial de Clubes FIFA', count: 1, years: '2019', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 6, years: '2019, 2005, 1984, 1981, 1978, 1977', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'UEFA Europa League / Taça UEFA', count: 3, years: '2001, 1976, 1973', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês / Premier League', count: 20, years: 'último: 2025', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 8, years: 'último: 2022', scope: 'nacional' },
      { competitionId: 'efl_cup', name: 'EFL Cup (Carabao Cup)', count: 10, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  man_utd: {
    nickname: 'Red Devils',
    summary: 'Potência histórica de Old Trafford, tricampeão europeu e ícone da era Sir Alex Ferguson.',
    legends: ['Bobby Charlton', 'George Best', 'Eric Cantona', 'Ryan Giggs', 'Wayne Rooney', 'Cristiano Ronaldo', 'Alex Ferguson'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 2, years: '2008, 1999', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 3, years: '2008, 1999, 1968', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'UEFA Europa League', count: 1, years: '2017', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês / Premier League', count: 20, years: 'último: 2013', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 13, years: 'último: 2024', scope: 'nacional' },
      { competitionId: 'efl_cup', name: 'EFL Cup', count: 6, years: 'último: 2023', scope: 'nacional' },
    ],
  },
  man_city: {
    nickname: 'Citizens • Sky Blues',
    summary: 'Dominou a Premier League na era Pep Guardiola e conquistou a tríplice coroa em 2023.',
    legends: ['Sergio Agüero', 'David Silva', 'Vincent Kompany', 'Kevin De Bruyne', 'Yaya Touré', 'Pep Guardiola'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial de Clubes FIFA', count: 1, years: '2023', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '2023', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês / Premier League', count: 10, years: 'último: 2024', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 7, years: 'último: 2023', scope: 'nacional' },
      { competitionId: 'efl_cup', name: 'EFL Cup', count: 8, years: 'último: 2021', scope: 'nacional' },
    ],
  },
  chelsea: {
    nickname: 'The Blues',
    summary: 'Protagonista londrino no século XXI, bicampeão da Champions League e da Europa League.',
    legends: ['Frank Lampard', 'Didier Drogba', 'John Terry', 'Eden Hazard', 'Gianfranco Zola', 'Petr Čech'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial de Clubes FIFA', count: 2, years: '2025, 2021', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 2, years: '2021, 2012', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'UEFA Europa League', count: 2, years: '2019, 2013', scope: 'internacional' },
      { competitionId: 'conference_league', name: 'UEFA Conference League', count: 1, years: '2025', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês / Premier League', count: 6, years: 'último: 2017', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 8, years: 'último: 2018', scope: 'nacional' },
    ],
  },
  arsenal: {
    nickname: 'The Gunners',
    summary: 'Recordista absoluto da FA Cup e dono da histórica campanha invicta dos "Invincibles" em 2003/04.',
    legends: ['Thierry Henry', 'Dennis Bergkamp', 'Patrick Vieira', 'Tony Adams', 'Arsène Wenger', 'Bukayo Saka'],
    honours: [
      { competitionId: 'premier_league', name: 'Campeonato Inglês / Premier League', count: 13, years: 'último: 2004', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 14, years: 'último: 2020', scope: 'nacional' },
      { competitionId: 'efl_cup', name: 'EFL Cup', count: 2, years: '1993, 1987', scope: 'nacional' },
    ],
  },
  tottenham: {
    nickname: 'Spurs',
    summary: 'Tradicional clube do norte de Londres, campeão da Europa League 2025 e pioneiro da dobradinha inglesa.',
    legends: ['Jimmy Greaves', 'Glenn Hoddle', 'Harry Kane', 'Heung-min Son', 'Gareth Bale'],
    honours: [
      { competitionId: 'europa_league', name: 'UEFA Europa League / Taça UEFA', count: 3, years: '2025, 1984, 1972', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês', count: 2, years: '1961, 1951', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 8, years: 'último: 1991', scope: 'nacional' },
    ],
  },
  nottm_forest: {
    nickname: 'Tricky Trees',
    summary: 'Um dos feitos mais lendários do futebol: bicampeão europeu consecutivo sob o comando de Brian Clough.',
    legends: ['Brian Clough', 'Trevor Francis', 'Peter Shilton', 'Stuart Pearce'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 2, years: '1980, 1979', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês', count: 1, years: '1978', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 2, years: '1959, 1898', scope: 'nacional' },
    ],
  },
  aston_villa: {
    nickname: 'The Villans',
    summary: 'Fundador da Football League e campeão europeu de 1982 em Roterdã.',
    legends: ['Peter Withe', 'Paul McGrath', 'Gordon Cowans', 'Jack Grealish'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '1982', scope: 'internacional' },
      { competitionId: 'premier_league', name: 'Campeonato Inglês', count: 7, years: 'último: 1981', scope: 'nacional' },
      { competitionId: 'fa_cup', name: 'FA Cup', count: 7, years: 'último: 1957', scope: 'nacional' },
    ],
  },
  bayern: {
    nickname: 'Die Roten • Rekordmeister',
    summary: 'Hegemonia incontestável na Alemanha e hexacampeão da UEFA Champions League.',
    legends: ['Franz Beckenbauer', 'Gerd Müller', 'Lothar Matthäus', 'Oliver Kahn', 'Philipp Lahm', 'Thomas Müller', 'Manuel Neuer'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 4, years: '2020, 2013, 2001, 1976', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 6, years: '2020, 2013, 2001, 1976, 1975, 1974', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 1, years: '1996', scope: 'internacional' },
      { competitionId: 'bundesliga', name: 'Bundesliga', count: 34, years: 'último: 2025', scope: 'nacional' },
      { competitionId: 'dfb_pokal', name: 'DFB-Pokal', count: 20, years: 'último: 2020', scope: 'nacional' },
    ],
  },
  dortmund: {
    nickname: 'BVB • Die Schwarzgelben',
    summary: 'Dono da icônica Muralha Amarela no Signal Iduna Park e campeão europeu em 1997.',
    legends: ['Michael Zorc', 'Matthias Sammer', 'Marco Reus', 'Robert Lewandowski', 'Jürgen Klopp'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1997', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '1997', scope: 'internacional' },
      { competitionId: 'bundesliga', name: 'Bundesliga', count: 8, years: 'último: 2012', scope: 'nacional' },
      { competitionId: 'dfb_pokal', name: 'DFB-Pokal', count: 5, years: 'último: 2021', scope: 'nacional' },
    ],
  },
  leverkusen: {
    nickname: 'Die Werkself',
    summary: 'Fez história em 2023/24 conquistando sua primeira Bundesliga de forma invicta.',
    legends: ['Ulf Kirsten', 'Michael Ballack', 'Bernd Schneider', 'Florian Wirtz', 'Xabi Alonso'],
    honours: [
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 1, years: '1988', scope: 'internacional' },
      { competitionId: 'bundesliga', name: 'Bundesliga', count: 1, years: '2024', scope: 'nacional' },
      { competitionId: 'dfb_pokal', name: 'DFB-Pokal', count: 2, years: '2024, 1993', scope: 'nacional' },
    ],
  },
  juventus: {
    nickname: 'Vecchia Signora',
    summary: 'Maior campeão da Serie A italiana com 36 Scudetti e bicampeão europeu.',
    legends: ['Michel Platini', 'Alessandro Del Piero', 'Gianluigi Buffon', 'Giorgio Chiellini', 'Roberto Baggio', 'Zidane'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 2, years: '1996, 1985', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 2, years: '1996, 1985', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 3, years: '1993, 1990, 1977', scope: 'internacional' },
      { competitionId: 'serie_a_ita', name: 'Serie A', count: 36, years: 'último: 2020', scope: 'nacional' },
      { competitionId: 'coppa_italia', name: 'Coppa Italia', count: 15, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  milan: {
    nickname: 'Rossoneri • Il Diavolo',
    summary: 'Segundo maior campeão da história da UEFA Champions League com sete orelhudas.',
    legends: ['Paolo Maldini', 'Franco Baresi', 'Marco van Basten', 'Kaká', 'Andriy Shevchenko', 'Andrea Pirlo', 'Cafu'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 4, years: '2007, 1990, 1989, 1969', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 7, years: '2007, 2003, 1994, 1990, 1989, 1969, 1963', scope: 'internacional' },
      { competitionId: 'uefa_super_cup', name: 'UEFA Super Cup', count: 5, years: '2007, 2003, 1994, 1990, 1989', scope: 'internacional' },
      { competitionId: 'serie_a_ita', name: 'Serie A', count: 19, years: 'último: 2022', scope: 'nacional' },
      { competitionId: 'coppa_italia', name: 'Coppa Italia', count: 5, years: 'último: 2003', scope: 'nacional' },
    ],
  },
  inter: {
    nickname: 'Nerazzurri',
    summary: 'Primeiro clube italiano a conquistar a tríplice coroa (2010), tricampeão europeu e detentor de duas estrelas na camisa.',
    legends: ['Javier Zanetti', 'Giuseppe Meazza', 'Lothar Matthäus', 'Ronaldo Fenômeno', 'Diego Milito', 'Lautaro Martínez'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 3, years: '2010, 1965, 1964', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 3, years: '2010, 1965, 1964', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 3, years: '1998, 1994, 1991', scope: 'internacional' },
      { competitionId: 'serie_a_ita', name: 'Serie A', count: 20, years: 'último: 2024', scope: 'nacional' },
      { competitionId: 'coppa_italia', name: 'Coppa Italia', count: 9, years: 'último: 2023', scope: 'nacional' },
    ],
  },
  napoli: {
    nickname: 'Partenopei',
    summary: 'Eternizado pela era Diego Maradona nos anos 80 e renascido com o Scudetto de 2023 e 2025.',
    legends: ['Diego Maradona', 'Careca', 'Marek Hamšík', 'Lorenzo Insigne', 'Victor Osimhen'],
    honours: [
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 1, years: '1989', scope: 'internacional' },
      { competitionId: 'serie_a_ita', name: 'Serie A', count: 4, years: '2025, 2023, 1990, 1987', scope: 'nacional' },
      { competitionId: 'coppa_italia', name: 'Coppa Italia', count: 6, years: 'último: 2020', scope: 'nacional' },
    ],
  },
  psg: {
    nickname: 'Les Parisiens',
    summary: 'Maior potência da França moderna, conquistou sua tão sonhada UEFA Champions League em 2025.',
    legends: ['Raí', 'Pauleta', 'Zlatan Ibrahimović', 'Thiago Silva', 'Kylian Mbappé', 'Marquinhos'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '2025', scope: 'internacional' },
      { competitionId: 'ligue1', name: 'Ligue 1', count: 13, years: 'último: 2025', scope: 'nacional' },
      { competitionId: 'coupe_france', name: 'Coupe de France', count: 16, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  marseille: {
    nickname: 'OM • Les Phocéens',
    summary: 'Primeiro clube francês a vencer a UEFA Champions League (1993) e dono de uma das maiores torcidas da Europa.',
    legends: ['Jean-Pierre Papin', 'Didier Deschamps', 'Chris Waddle', 'Dimitri Payet'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '1993', scope: 'internacional' },
      { competitionId: 'ligue1', name: 'Ligue 1', count: 9, years: 'último: 2010', scope: 'nacional' },
      { competitionId: 'coupe_france', name: 'Coupe de France', count: 10, years: 'último: 1989', scope: 'nacional' },
    ],
  },
  benfica: {
    nickname: 'As Águias • Glorioso',
    summary: 'Recordista de títulos portugueses e bicampeão europeu na era Eusébio.',
    legends: ['Eusébio', 'Rui Costa', 'Luisão', 'Nuno Gomes', 'Ángel Di María'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 2, years: '1962, 1961', scope: 'internacional' },
      { competitionId: 'primeira_liga', name: 'Liga Portugal', count: 38, years: 'último: 2023', scope: 'nacional' },
      { competitionId: 'taca_portugal', name: 'Taça de Portugal', count: 26, years: 'último: 2017', scope: 'nacional' },
    ],
  },
  fc_porto: {
    nickname: 'Dragões',
    summary: 'Referência europeia de Portugal, bicampeão da Champions League e do Mundial Intercontinental.',
    legends: ['Deco', 'Vítor Baía', 'Ricardo Carvalho', 'Hulk', 'Pepe', 'José Mourinho'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 2, years: '2004, 1987', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 2, years: '2004, 1987', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'UEFA Europa League / Taça UEFA', count: 2, years: '2011, 2003', scope: 'internacional' },
      { competitionId: 'primeira_liga', name: 'Liga Portugal', count: 30, years: 'último: 2022', scope: 'nacional' },
      { competitionId: 'taca_portugal', name: 'Taça de Portugal', count: 20, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  sporting: {
    nickname: 'Leões',
    summary: 'Academia lendária que revelou Cristiano Ronaldo, Figo e Futre, bicampeão português recente.',
    legends: ['Fernando Peyroteo', 'Luís Figo', 'Cristiano Ronaldo', 'Bruno Fernandes', 'Viktor Gyökeres'],
    honours: [
      { competitionId: 'primeira_liga', name: 'Liga Portugal', count: 21, years: 'último: 2025', scope: 'nacional' },
      { competitionId: 'taca_portugal', name: 'Taça de Portugal', count: 18, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  ajax: {
    nickname: 'Godenzonen • Filhos dos Deuses',
    summary: 'Berço do Futebol Total, tetracampeão da Champions League e referência mundial de formação.',
    legends: ['Johan Cruyff', 'Marco van Basten', 'Dennis Bergkamp', 'Frank Rijkaard', 'Clarence Seedorf'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 2, years: '1995, 1972', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 4, years: '1995, 1973, 1972, 1971', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 1, years: '1992', scope: 'internacional' },
      { competitionId: 'eredivisie', name: 'Eredivisie', count: 36, years: 'último: 2022', scope: 'nacional' },
    ],
  },
  psv: {
    nickname: 'Boeren',
    summary: 'Potência de Eindhoven, campeão europeu em 1988 e lar de Romário e Ronaldo no início da carreira.',
    legends: ['Romário', 'Ronaldo Fenômeno', 'Ruud van Nistelrooy', 'Arjen Robben', 'Luuk de Jong'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '1988', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 1, years: '1978', scope: 'internacional' },
      { competitionId: 'eredivisie', name: 'Eredivisie', count: 26, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  feyenoord: {
    nickname: 'De Club van het Volk',
    summary: 'Primeiro clube holandês campeão europeu e mundial em 1970.',
    legends: ['Willem van Hanegem', 'Dirk Kuyt', 'Robin van Persie', 'Giovanni van Bronckhorst'],
    honours: [
      { competitionId: 'copa_mundial', name: 'Mundial / Intercontinental', count: 1, years: '1970', scope: 'internacional' },
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '1970', scope: 'internacional' },
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 2, years: '2002, 1974', scope: 'internacional' },
      { competitionId: 'eredivisie', name: 'Eredivisie', count: 16, years: 'último: 2023', scope: 'nacional' },
    ],
  },
  celtic: {
    nickname: 'The Bhoys • Hoops',
    summary: 'Os Leões de Lisboa: primeiro clube britânico campeão da Copa dos Campeões da Europa (1967).',
    legends: ['Jimmy Johnstone', 'Kenny Dalglish', 'Henrik Larsson', 'Scott Brown'],
    honours: [
      { competitionId: 'champions_league', name: 'UEFA Champions League', count: 1, years: '1967', scope: 'internacional' },
      { competitionId: 'scottish_prem', name: 'Scottish Premiership', count: 55, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  rangers: {
    nickname: 'The Gers',
    summary: 'Um dos clubes com mais títulos nacionais na história do futebol mundial.',
    legends: ['Ally McCoist', 'Brian Laudrup', 'Paul Gascoigne', 'John Greig'],
    honours: [
      { competitionId: 'scottish_prem', name: 'Scottish Premiership', count: 55, years: 'último: 2021', scope: 'nacional' },
    ],
  },
  galatasaray: {
    nickname: 'Cimbom',
    summary: 'Maior campeão turco e único clube do país a vencer a Taça UEFA e a Supercopa Europeia.',
    legends: ['Gheorghe Hagi', 'Hakan Şükür', 'Fernando Muslera', 'Wesley Sneijder'],
    honours: [
      { competitionId: 'europa_league', name: 'Taça UEFA', count: 1, years: '2000', scope: 'internacional' },
      { competitionId: 'uefa_super_cup', name: 'UEFA Super Cup', count: 1, years: '2000', scope: 'internacional' },
      { competitionId: 'super_lig', name: 'Süper Lig', count: 25, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  olympiacos: {
    nickname: 'Thrylos',
    summary: 'Maior potência grega, campeão da UEFA Conference League em 2024.',
    legends: ['Giovanni', 'Rivaldo', 'Predrag Đorđević', 'Ayoub El Kaabi'],
    honours: [
      { competitionId: 'conference_league', name: 'UEFA Conference League', count: 1, years: '2024', scope: 'internacional' },
      { competitionId: 'super_league_gre', name: 'Super League Grécia', count: 48, years: 'último: 2025', scope: 'nacional' },
    ],
  },

  // ==================== AMÉRICA DO NORTE, ÁSIA, ÁFRICA & OCEANIA ====================
  america: {
    nickname: 'Las Águilas',
    summary: 'Maior campeão do México e recordista da CONCACAF Champions Cup.',
    legends: ['Cuauhtémoc Blanco', 'Carlos Reinoso', 'Guillermo Ochoa', 'Salvador Cabañas'],
    honours: [
      { competitionId: 'concacaf_champions', name: 'CONCACAF Champions Cup', count: 7, years: 'último: 2016', scope: 'internacional' },
      { competitionId: 'liga_mx', name: 'Liga MX', count: 16, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  cruz_azul: {
    nickname: 'La Máquina',
    summary: 'Gigante da Cidade do México, hexacampeão da CONCACAF Champions Cup.',
    legends: ['Miguel Marín', 'Christian Giménez', 'Carlos Hermosillo'],
    honours: [
      { competitionId: 'concacaf_champions', name: 'CONCACAF Champions Cup', count: 7, years: 'último: 2025', scope: 'internacional' },
      { competitionId: 'liga_mx', name: 'Liga MX', count: 9, years: 'último: 2021', scope: 'nacional' },
    ],
  },
  la_galaxy: {
    nickname: 'Galaxy',
    summary: 'Franquia mais vencedora da história da MLS, lar de Beckham, Ibrahimović e Landon Donovan.',
    legends: ['Landon Donovan', 'David Beckham', 'Robbie Keane', 'Cobi Jones'],
    honours: [
      { competitionId: 'concacaf_champions', name: 'CONCACAF Champions Cup', count: 1, years: '2000', scope: 'internacional' },
      { competitionId: 'mls', name: 'MLS Cup', count: 6, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  miami: {
    nickname: 'The Herons',
    summary: 'Clube em ascensão global na MLS que reuniu Lionel Messi, Busquets, Suárez e Jordi Alba.',
    legends: ['Lionel Messi', 'Sergio Busquets', 'Luis Suárez', 'Jordi Alba'],
    honours: [
      { competitionId: 'mls', name: 'Supporters’ Shield', count: 1, years: '2024', scope: 'nacional' },
    ],
  },
  al_hilal: {
    nickname: 'Al-Za’eem (O Chefe)',
    summary: 'Maior potência da história da Ásia, recordista absoluto da AFC Champions League e da Saudi Pro League.',
    legends: ['Sami Al-Jaber', 'Salem Al-Dawsari', 'Yasser Al-Qahtani', 'Aleksandar Mitrović'],
    honours: [
      { competitionId: 'afc_champions', name: 'AFC Champions League', count: 4, years: '2021, 2019, 2000, 1991', scope: 'internacional' },
      { competitionId: 'saudi_pro', name: 'Saudi Pro League', count: 19, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  al_ahly_egy: {
    nickname: 'O Clube do Século na África',
    summary: 'Maior vencedor da história da CAF Champions League e um dos clubes com mais troféus do planeta.',
    legends: ['Mohamed Aboutrika', 'Mahmoud El Khatib', 'Wael Gomaa', 'Mohamed El Shenawy'],
    honours: [
      { competitionId: 'caf_champions', name: 'CAF Champions League', count: 12, years: '2024, 2023, 2021, 2020, 2013, 2012...', scope: 'internacional' },
      { competitionId: 'africa_elite', name: 'Campeonato Egípcio', count: 44, years: 'último: 2024', scope: 'nacional' },
    ],
  },
  zamalek: {
    nickname: 'The White Knights',
    summary: 'Gigante do Cairo, pentacampeão africano e maior rival do Al Ahly.',
    legends: ['Hazem Emam', 'Shikabala', 'Hassan Shehata'],
    honours: [
      { competitionId: 'caf_champions', name: 'CAF Champions League', count: 5, years: '2002, 1996, 1993, 1986, 1984', scope: 'internacional' },
    ],
  },
  wydad_ac: {
    nickname: 'Wydad Casablanca',
    summary: 'Tradicional potência marroquina, tricampeão da CAF Champions League.',
    legends: ['Noureddine Naybet', 'Badou Zaki', 'Walid El Karti'],
    honours: [
      { competitionId: 'caf_champions', name: 'CAF Champions League', count: 3, years: '2022, 2017, 1992', scope: 'internacional' },
    ],
  },
  m_sundowns: {
    nickname: 'The Brazilians',
    summary: 'Maior potência da África do Sul moderna, campeão da CAF Champions League em 2016.',
    legends: ['Hlompho Kekana', 'Themba Zwane', 'Denis Onyango', 'Percy Tau'],
    honours: [
      { competitionId: 'caf_champions', name: 'CAF Champions League', count: 1, years: '2016', scope: 'internacional' },
      { competitionId: 'psl_africa_sul', name: 'Premiership África do Sul', count: 15, years: 'último: 2025', scope: 'nacional' },
    ],
  },
  urawa_reds: {
    nickname: 'Red Diamonds',
    summary: 'Clube japonês de torcida apaixonada, tricampeão da AFC Champions League.',
    legends: ['Shinji Ono', 'Yuki Abe', 'Makoto Hasebe'],
    honours: [
      { competitionId: 'afc_champions', name: 'AFC Champions League', count: 3, years: '2022, 2017, 2007', scope: 'internacional' },
      { competitionId: 'j1_league', name: 'J1 League', count: 1, years: '2006', scope: 'nacional' },
    ],
  },
  kashima: {
    nickname: 'Antlers',
    summary: 'Maior vencedor da era profissional da J1 League, marcado pela era Zico no Japão.',
    legends: ['Zico', 'Mitsuo Ogasawara', 'Atsuto Uchida'],
    honours: [
      { competitionId: 'afc_champions', name: 'AFC Champions League', count: 1, years: '2018', scope: 'internacional' },
      { competitionId: 'j1_league', name: 'J1 League', count: 8, years: 'último: 2016', scope: 'nacional' },
    ],
  },
  sydney_fc: {
    nickname: 'Sky Blues',
    summary: 'Franquia mais vencedora da A-League Men da Austrália.',
    legends: ['Alessandro Del Piero', 'Alex Brosque', 'Miloš Ninković'],
    honours: [
      { competitionId: 'a_league', name: 'A-League Championship', count: 5, years: '2020, 2019, 2017, 2010, 2006', scope: 'nacional' },
    ],
  },
};

/**
 * Year-by-year historical champions & runners-up (through 2025/2026) for major competitions.
 * Live career seasons from 2027+ are merged automatically.
 */
export const COMPETITION_PAST_WINNERS: Partial<Record<CompetitionType, Omit<PastWinnerEntry, 'source'>[]>> = {
  brasileirao: [
    { year: 2025, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2024, championId: 'botafogo', championName: 'Botafogo', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2023, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'gremio', runnerUpName: 'Grêmio' },
    { year: 2022, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'internacional', runnerUpName: 'Internacional' },
    { year: 2021, championId: 'atletico_mg', championName: 'Atlético-MG', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2020, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'internacional', runnerUpName: 'Internacional' },
    { year: 2019, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'santos', runnerUpName: 'Santos' },
    { year: 2018, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2017, championId: 'corinthians', championName: 'Corinthians', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2016, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'santos', runnerUpName: 'Santos' },
    { year: 2015, championId: 'corinthians', championName: 'Corinthians', runnerUpId: 'atletico_mg', runnerUpName: 'Atlético-MG' },
  ],
  copa_brasil: [
    { year: 2025, championId: 'corinthians', championName: 'Corinthians', runnerUpId: 'vasco', runnerUpName: 'Vasco' },
    { year: 2024, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'atletico_mg', runnerUpName: 'Atlético-MG' },
    { year: 2023, championId: 'sao_paulo', championName: 'São Paulo', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2022, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'corinthians', runnerUpName: 'Corinthians' },
    { year: 2021, championId: 'atletico_mg', championName: 'Atlético-MG', runnerUpId: 'athletico_pr', runnerUpName: 'Athletico-PR' },
    { year: 2020, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'gremio', runnerUpName: 'Grêmio' },
    { year: 2019, championId: 'athletico_pr', championName: 'Athletico-PR', runnerUpId: 'internacional', runnerUpName: 'Internacional' },
    { year: 2018, championId: 'cruzeiro', championName: 'Cruzeiro', runnerUpId: 'corinthians', runnerUpName: 'Corinthians' },
    { year: 2017, championId: 'cruzeiro', championName: 'Cruzeiro', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2016, championId: 'gremio', championName: 'Grêmio', runnerUpId: 'atletico_mg', runnerUpName: 'Atlético-MG' },
  ],
  supercopa_brasil: [
    { year: 2025, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'botafogo', runnerUpName: 'Botafogo' },
    { year: 2024, championId: 'sao_paulo', championName: 'São Paulo', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2023, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2022, championId: 'atletico_mg', championName: 'Atlético-MG', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2021, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2020, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'athletico_pr', runnerUpName: 'Athletico-PR' },
  ],
  libertadores: [
    { year: 2025, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2024, championId: 'botafogo', championName: 'Botafogo', runnerUpId: 'atletico_mg', runnerUpName: 'Atlético-MG' },
    { year: 2023, championId: 'fluminense', championName: 'Fluminense', runnerUpId: 'boca_juniors', runnerUpName: 'Boca Juniors' },
    { year: 2022, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'athletico_pr', runnerUpName: 'Athletico-PR' },
    { year: 2021, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2020, championId: 'palmeiras', championName: 'Palmeiras', runnerUpId: 'santos', runnerUpName: 'Santos' },
    { year: 2019, championId: 'flamengo', championName: 'Flamengo', runnerUpId: 'river_plate', runnerUpName: 'River Plate' },
    { year: 2018, championId: 'river_plate', championName: 'River Plate', runnerUpId: 'boca_juniors', runnerUpName: 'Boca Juniors' },
    { year: 2017, championId: 'gremio', championName: 'Grêmio', runnerUpId: 'lanus', runnerUpName: 'Lanús' },
    { year: 2016, championId: 'atletico_nacional', championName: 'Atlético Nacional', runnerUpId: 'ind_del_valle', runnerUpName: 'Ind. del Valle' },
    { year: 2015, championId: 'river_plate', championName: 'River Plate', runnerUpId: 'tigres', runnerUpName: 'Tigres' },
  ],
  sulamericana: [
    { year: 2024, championId: 'racing', championName: 'Racing', runnerUpId: 'cruzeiro', runnerUpName: 'Cruzeiro' },
    { year: 2023, championId: 'ldu_quito', championName: 'LDU Quito', runnerUpId: 'fortaleza', runnerUpName: 'Fortaleza' },
    { year: 2022, championId: 'ind_del_valle', championName: 'Ind. del Valle', runnerUpId: 'sao_paulo', runnerUpName: 'São Paulo' },
    { year: 2021, championId: 'athletico_pr', championName: 'Athletico-PR', runnerUpId: 'bragantino', runnerUpName: 'RB Bragantino' },
    { year: 2020, championName: 'Defensa y Justicia', runnerUpId: 'lanus', runnerUpName: 'Lanús' },
    { year: 2019, championId: 'ind_del_valle', championName: 'Ind. del Valle', runnerUpName: 'Colón' },
    { year: 2018, championId: 'athletico_pr', championName: 'Athletico-PR', runnerUpId: 'junior_barranquilla', runnerUpName: 'Junior' },
    { year: 2017, championId: 'independiente', championName: 'Independiente', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
  ],
  champions_league: [
    { year: 2025, championId: 'psg', championName: 'PSG', runnerUpId: 'inter', runnerUpName: 'Inter de Milão' },
    { year: 2024, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'dortmund', runnerUpName: 'Borussia Dortmund' },
    { year: 2023, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'inter', runnerUpName: 'Inter de Milão' },
    { year: 2022, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'liverpool', runnerUpName: 'Liverpool' },
    { year: 2021, championId: 'chelsea', championName: 'Chelsea', runnerUpId: 'man_city', runnerUpName: 'Manchester City' },
    { year: 2020, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'psg', runnerUpName: 'PSG' },
    { year: 2019, championId: 'liverpool', championName: 'Liverpool', runnerUpId: 'tottenham', runnerUpName: 'Tottenham' },
    { year: 2018, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'liverpool', runnerUpName: 'Liverpool' },
    { year: 2017, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'juventus', runnerUpName: 'Juventus' },
    { year: 2016, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'atletico_madrid', runnerUpName: 'Atlético de Madrid' },
    { year: 2015, championId: 'barcelona', championName: 'Barcelona', runnerUpId: 'juventus', runnerUpName: 'Juventus' },
  ],
  europa_league: [
    { year: 2025, championId: 'tottenham', championName: 'Tottenham', runnerUpId: 'man_utd', runnerUpName: 'Manchester United' },
    { year: 2024, championId: 'atalanta', championName: 'Atalanta', runnerUpId: 'leverkusen', runnerUpName: 'Bayer Leverkusen' },
    { year: 2023, championId: 'sevilla', championName: 'Sevilla', runnerUpId: 'as_roma', runnerUpName: 'Roma' },
    { year: 2022, championId: 'frankfurt', championName: 'Eintracht Frankfurt', runnerUpId: 'rangers', runnerUpName: 'Rangers' },
    { year: 2021, championId: 'villarreal', championName: 'Villarreal', runnerUpId: 'man_utd', runnerUpName: 'Manchester United' },
    { year: 2020, championId: 'sevilla', championName: 'Sevilla', runnerUpId: 'inter', runnerUpName: 'Inter de Milão' },
    { year: 2019, championId: 'chelsea', championName: 'Chelsea', runnerUpId: 'arsenal', runnerUpName: 'Arsenal' },
    { year: 2018, championId: 'atletico_madrid', championName: 'Atlético de Madrid', runnerUpId: 'marseille', runnerUpName: 'Olympique Marseille' },
  ],
  conference_league: [
    { year: 2025, championId: 'chelsea', championName: 'Chelsea', runnerUpId: 'betis', runnerUpName: 'Real Betis' },
    { year: 2024, championId: 'olympiacos', championName: 'Olympiacos', runnerUpId: 'fiorentina', runnerUpName: 'Fiorentina' },
    { year: 2023, championId: 'west_ham', championName: 'West Ham', runnerUpId: 'fiorentina', runnerUpName: 'Fiorentina' },
    { year: 2022, championId: 'as_roma', championName: 'Roma', runnerUpId: 'feyenoord', runnerUpName: 'Feyenoord' },
  ],
  premier_league: [
    { year: 2025, championId: 'liverpool', championName: 'Liverpool', runnerUpId: 'arsenal', runnerUpName: 'Arsenal' },
    { year: 2024, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'arsenal', runnerUpName: 'Arsenal' },
    { year: 2023, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'arsenal', runnerUpName: 'Arsenal' },
    { year: 2022, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'liverpool', runnerUpName: 'Liverpool' },
    { year: 2021, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'man_utd', runnerUpName: 'Manchester United' },
    { year: 2020, championId: 'liverpool', championName: 'Liverpool', runnerUpId: 'man_city', runnerUpName: 'Manchester City' },
    { year: 2019, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'liverpool', runnerUpName: 'Liverpool' },
    { year: 2018, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'man_utd', runnerUpName: 'Manchester United' },
    { year: 2017, championId: 'chelsea', championName: 'Chelsea', runnerUpId: 'tottenham', runnerUpName: 'Tottenham' },
    { year: 2016, championId: 'leicester', championName: 'Leicester City', runnerUpId: 'arsenal', runnerUpName: 'Arsenal' },
  ],
  laliga: [
    { year: 2025, championId: 'barcelona', championName: 'Barcelona', runnerUpId: 'real_madrid', runnerUpName: 'Real Madrid' },
    { year: 2024, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'barcelona', runnerUpName: 'Barcelona' },
    { year: 2023, championId: 'barcelona', championName: 'Barcelona', runnerUpId: 'real_madrid', runnerUpName: 'Real Madrid' },
    { year: 2022, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'barcelona', runnerUpName: 'Barcelona' },
    { year: 2021, championId: 'atletico_madrid', championName: 'Atlético de Madrid', runnerUpId: 'real_madrid', runnerUpName: 'Real Madrid' },
    { year: 2020, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'barcelona', runnerUpName: 'Barcelona' },
    { year: 2019, championId: 'barcelona', championName: 'Barcelona', runnerUpId: 'atletico_madrid', runnerUpName: 'Atlético de Madrid' },
    { year: 2018, championId: 'barcelona', championName: 'Barcelona', runnerUpId: 'atletico_madrid', runnerUpName: 'Atlético de Madrid' },
  ],
  serie_a_ita: [
    { year: 2025, championId: 'napoli', championName: 'Napoli', runnerUpId: 'inter', runnerUpName: 'Inter de Milão' },
    { year: 2024, championId: 'inter', championName: 'Inter de Milão', runnerUpId: 'milan', runnerUpName: 'Milan' },
    { year: 2023, championId: 'napoli', championName: 'Napoli', runnerUpId: 'lazio', runnerUpName: 'Lazio' },
    { year: 2022, championId: 'milan', championName: 'Milan', runnerUpId: 'inter', runnerUpName: 'Inter de Milão' },
    { year: 2021, championId: 'inter', championName: 'Inter de Milão', runnerUpId: 'milan', runnerUpName: 'Milan' },
    { year: 2020, championId: 'juventus', championName: 'Juventus', runnerUpId: 'inter', runnerUpName: 'Inter de Milão' },
    { year: 2019, championId: 'juventus', championName: 'Juventus', runnerUpId: 'napoli', runnerUpName: 'Napoli' },
  ],
  bundesliga: [
    { year: 2025, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'leverkusen', runnerUpName: 'Bayer Leverkusen' },
    { year: 2024, championId: 'leverkusen', championName: 'Bayer Leverkusen', runnerUpId: 'stuttgart', runnerUpName: 'Stuttgart' },
    { year: 2023, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'dortmund', runnerUpName: 'Borussia Dortmund' },
    { year: 2022, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'dortmund', runnerUpName: 'Borussia Dortmund' },
    { year: 2021, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'rb_leipzig', runnerUpName: 'RB Leipzig' },
    { year: 2020, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'dortmund', runnerUpName: 'Borussia Dortmund' },
  ],
  ligue1: [
    { year: 2025, championId: 'psg', championName: 'PSG', runnerUpId: 'marseille', runnerUpName: 'Olympique Marseille' },
    { year: 2024, championId: 'psg', championName: 'PSG', runnerUpId: 'monaco', runnerUpName: 'Monaco' },
    { year: 2023, championId: 'psg', championName: 'PSG', runnerUpId: 'lens', runnerUpName: 'Lens' },
    { year: 2022, championId: 'psg', championName: 'PSG', runnerUpId: 'marseille', runnerUpName: 'Olympique Marseille' },
    { year: 2021, championId: 'lille', championName: 'Lille', runnerUpId: 'psg', runnerUpName: 'PSG' },
  ],
  primeira_liga: [
    { year: 2025, championId: 'sporting', championName: 'Sporting CP', runnerUpId: 'benfica', runnerUpName: 'Benfica' },
    { year: 2024, championId: 'sporting', championName: 'Sporting CP', runnerUpId: 'benfica', runnerUpName: 'Benfica' },
    { year: 2023, championId: 'benfica', championName: 'Benfica', runnerUpId: 'fc_porto', runnerUpName: 'FC Porto' },
    { year: 2022, championId: 'fc_porto', championName: 'FC Porto', runnerUpId: 'sporting', runnerUpName: 'Sporting CP' },
    { year: 2021, championId: 'sporting', championName: 'Sporting CP', runnerUpId: 'fc_porto', runnerUpName: 'FC Porto' },
  ],
  eredivisie: [
    { year: 2025, championId: 'psv', championName: 'PSV', runnerUpId: 'ajax', runnerUpName: 'Ajax' },
    { year: 2024, championId: 'psv', championName: 'PSV', runnerUpId: 'feyenoord', runnerUpName: 'Feyenoord' },
    { year: 2023, championId: 'feyenoord', championName: 'Feyenoord', runnerUpId: 'psv', runnerUpName: 'PSV' },
    { year: 2022, championId: 'ajax', championName: 'Ajax', runnerUpId: 'psv', runnerUpName: 'PSV' },
    { year: 2021, championId: 'ajax', championName: 'Ajax', runnerUpId: 'psv', runnerUpName: 'PSV' },
  ],
  copa_mundial: [
    { year: 2025, championId: 'chelsea', championName: 'Chelsea', runnerUpId: 'psg', runnerUpName: 'PSG' },
    { year: 2023, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'fluminense', runnerUpName: 'Fluminense' },
    { year: 2022, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'al_hilal', runnerUpName: 'Al-Hilal' },
    { year: 2021, championId: 'chelsea', championName: 'Chelsea', runnerUpId: 'palmeiras', runnerUpName: 'Palmeiras' },
    { year: 2020, championId: 'bayern', championName: 'Bayern de Munique', runnerUpId: 'tigres', runnerUpName: 'Tigres' },
    { year: 2019, championId: 'liverpool', championName: 'Liverpool', runnerUpId: 'flamengo', runnerUpName: 'Flamengo' },
    { year: 2018, championId: 'real_madrid', championName: 'Real Madrid', runnerUpName: 'Al Ain' },
    { year: 2017, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'gremio', runnerUpName: 'Grêmio' },
  ],
  fa_cup: [
    { year: 2025, championName: 'Crystal Palace', runnerUpId: 'man_city', runnerUpName: 'Manchester City' },
    { year: 2024, championId: 'man_utd', championName: 'Manchester United', runnerUpId: 'man_city', runnerUpName: 'Manchester City' },
    { year: 2023, championId: 'man_city', championName: 'Manchester City', runnerUpId: 'man_utd', runnerUpName: 'Manchester United' },
    { year: 2022, championId: 'liverpool', championName: 'Liverpool', runnerUpId: 'chelsea', runnerUpName: 'Chelsea' },
    { year: 2021, championId: 'leicester', championName: 'Leicester City', runnerUpId: 'chelsea', runnerUpName: 'Chelsea' },
  ],
  copa_del_rey: [
    { year: 2025, championId: 'barcelona', championName: 'Barcelona', runnerUpId: 'real_madrid', runnerUpName: 'Real Madrid' },
    { year: 2024, championId: 'athletic', championName: 'Athletic Club', runnerUpName: 'Mallorca' },
    { year: 2023, championId: 'real_madrid', championName: 'Real Madrid', runnerUpId: 'osasuna', runnerUpName: 'Osasuna' },
    { year: 2022, championId: 'betis', championName: 'Real Betis', runnerUpId: 'valencia', runnerUpName: 'Valencia' },
  ],
  caf_champions: [
    { year: 2025, championId: 'pyramids_fc', championName: 'Pyramids FC', runnerUpId: 'm_sundowns', runnerUpName: 'Mamelodi Sundowns' },
    { year: 2024, championId: 'al_ahly_egy', championName: 'Al Ahly', runnerUpId: 'esperance_tun', runnerUpName: 'Espérance' },
    { year: 2023, championId: 'al_ahly_egy', championName: 'Al Ahly', runnerUpId: 'wydad_ac', runnerUpName: 'Wydad Casablanca' },
    { year: 2022, championId: 'wydad_ac', championName: 'Wydad Casablanca', runnerUpId: 'al_ahly_egy', runnerUpName: 'Al Ahly' },
    { year: 2021, championId: 'al_ahly_egy', championName: 'Al Ahly', runnerUpId: 'kaizer_chiefs', runnerUpName: 'Kaizer Chiefs' },
  ],
  concacaf_champions: [
    { year: 2025, championId: 'cruz_azul', championName: 'Cruz Azul', runnerUpName: 'Vancouver Whitecaps' },
    { year: 2024, championId: 'pachuca', championName: 'Pachuca', runnerUpId: 'columbus', runnerUpName: 'Columbus Crew' },
    { year: 2023, championId: 'leon', championName: 'León', runnerUpName: 'LAFC' },
    { year: 2022, championId: 'seattle', championName: 'Seattle Sounders', runnerUpName: 'Pumas' },
  ],
  afc_champions: [
    { year: 2025, championId: 'al_ahli', championName: 'Al-Ahli', runnerUpId: 'kawasaki', runnerUpName: 'Kawasaki Frontale' },
    { year: 2024, championName: 'Al Ain', runnerUpId: 'yokohama_fm', runnerUpName: 'Yokohama F. Marinos' },
    { year: 2022, championId: 'urawa_reds', championName: 'Urawa Red Diamonds', runnerUpId: 'al_hilal', runnerUpName: 'Al-Hilal' },
    { year: 2021, championId: 'al_hilal', championName: 'Al-Hilal', runnerUpName: 'Pohang Steelers' },
  ],
  mls: [
    { year: 2024, championId: 'la_galaxy', championName: 'LA Galaxy', runnerUpId: 'red_bull_ny', runnerUpName: 'NY Red Bulls' },
    { year: 2023, championId: 'columbus', championName: 'Columbus Crew', runnerUpName: 'LAFC' },
    { year: 2022, championName: 'LAFC', runnerUpName: 'Philadelphia Union' },
  ],
  liga_mx: [
    { year: 2024, championId: 'america', championName: 'Club América', runnerUpId: 'monterrey', runnerUpName: 'Monterrey' },
    { year: 2023, championId: 'america', championName: 'Club América', runnerUpId: 'tigres', runnerUpName: 'Tigres' },
    { year: 2022, championId: 'pachuca', championName: 'Pachuca', runnerUpName: 'Toluca' },
  ],
  saudi_pro: [
    { year: 2025, championId: 'al_ittihad', championName: 'Al-Ittihad', runnerUpId: 'al_hilal', runnerUpName: 'Al-Hilal' },
    { year: 2024, championId: 'al_hilal', championName: 'Al-Hilal', runnerUpId: 'al_nassr', runnerUpName: 'Al-Nassr' },
    { year: 2023, championId: 'al_ittihad', championName: 'Al-Ittihad', runnerUpId: 'al_nassr', runnerUpName: 'Al-Nassr' },
  ],
  j1_league: [
    { year: 2024, championId: 'vissel_kobe', championName: 'Vissel Kobe', runnerUpName: 'Sanfrecce Hiroshima' },
    { year: 2023, championId: 'vissel_kobe', championName: 'Vissel Kobe', runnerUpId: 'yokohama_fm', runnerUpName: 'Yokohama F. Marinos' },
    { year: 2022, championId: 'yokohama_fm', championName: 'Yokohama F. Marinos', runnerUpId: 'kawasaki', runnerUpName: 'Kawasaki Frontale' },
  ],
};

function inferScopeFromComp(compName: string, compId?: CompetitionType): HonourScope {
  const low = `${compId || ''} ${compName}`.toLowerCase();
  if (
    low.includes('mundial') ||
    low.includes('intercontinental') ||
    low.includes('libertadores') ||
    low.includes('sulamericana') ||
    low.includes('sul-americana') ||
    low.includes('champions') ||
    low.includes('europa_league') ||
    low.includes('europa league') ||
    low.includes('conference') ||
    low.includes('super_cup') ||
    low.includes('supercopa uefa') ||
    low.includes('concacaf') ||
    low.includes('afc') ||
    low.includes('caf') ||
    low.includes('ofc')
  ) {
    return 'internacional';
  }
  if (
    low.includes('paulist') ||
    low.includes('carioc') ||
    low.includes('mineir') ||
    low.includes('gauch') ||
    low.includes('gaúch') ||
    low.includes('paranaense') ||
    low.includes('catarinense') ||
    low.includes('pernambuc') ||
    low.includes('cearense') ||
    low.includes('baiano') ||
    low.includes('goiano') ||
    low.includes('paraense') ||
    low.includes('alagoano') ||
    low.includes('potiguar') ||
    low.includes('paraibano') ||
    low.includes('maranhense') ||
    low.includes('sergipano') ||
    low.includes('amazonense') ||
    low.includes('matogrossense') ||
    low.includes('candango') ||
    low.includes('capixaba') ||
    low.includes('piauiense') ||
    low.includes('acreano')
  ) {
    return 'estadual';
  }
  return 'nacional';
}

function stripTrailingYear(title: string): string {
  return title.replace(/\s+\d{4}(?:\/\d{2,4})?$/, '').trim();
}

export function getClubFullHistory(
  club: Club,
  state: SaveState
): {
  profile: ClubHistoryProfile;
  honours: MergedClubHonour[];
  totalReal: number;
  totalCareer: number;
  totalAll: number;
  totalInternational: number;
  totalNational: number;
  seasonHistory: {
    year: number;
    leagueId: string;
    position: number;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    points: number;
    championId?: string;
  }[];
} {
  const realProfile = CLUB_HISTORY_DB[club.id];
  const profile: ClubHistoryProfile = realProfile || {
    summary: `Fundado em ${club.founded}, o ${club.name} representa ${club.city} (${club.country}) e manda seus jogos no ${club.stadium}.`,
    legends: [],
    honours: [],
  };

  const mergedMap = new Map<string, MergedClubHonour>();
  for (const h of profile.honours) {
    const key = h.competitionId || stripTrailingYear(h.name).toLowerCase();
    mergedMap.set(key, {
      key,
      competitionId: h.competitionId,
      name: h.name,
      scope: h.scope,
      realCount: h.count,
      careerCount: 0,
      totalCount: h.count,
      yearsText: h.years || '',
      careerYears: [],
    });
  }

  // Merge trophies won during the active save (2027+)
  const careerTrophies = state.trophies.filter((t) => t.clubId === club.id);
  for (const t of careerTrophies) {
    const cleanName = stripTrailingYear(t.competition);
    const key = t.competitionId || cleanName.toLowerCase();
    const existing = mergedMap.get(key);
    if (existing) {
      existing.careerCount += 1;
      existing.totalCount += 1;
      existing.careerYears.unshift(t.year);
    } else {
      mergedMap.set(key, {
        key,
        competitionId: t.competitionId,
        name: t.competitionId ? getCompetitionName(t.competitionId) : cleanName,
        scope: inferScopeFromComp(cleanName, t.competitionId),
        realCount: 0,
        careerCount: 1,
        totalCount: 1,
        yearsText: '',
        careerYears: [t.year],
      });
    }
  }

  const scopeWeight: Record<HonourScope, number> = { internacional: 0, nacional: 1, estadual: 2 };
  const honours = Array.from(mergedMap.values()).sort(
    (a, b) => scopeWeight[a.scope] - scopeWeight[b.scope] || b.totalCount - a.totalCount
  );

  const totalReal = honours.reduce((s, h) => s + h.realCount, 0);
  const totalCareer = honours.reduce((s, h) => s + h.careerCount, 0);
  const totalInternational = honours
    .filter((h) => h.scope === 'internacional')
    .reduce((s, h) => s + h.totalCount, 0);
  const totalNational = honours
    .filter((h) => h.scope === 'nacional')
    .reduce((s, h) => s + h.totalCount, 0);

  const seasonHistory = (state.pastSeasons || [])
    .map((ps) => {
      const rec = ps.clubRecords[club.id];
      if (!rec) return null;
      return {
        year: ps.year,
        ...rec,
        championId: ps.champions[rec.leagueId],
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.year - a.year);

  return {
    profile,
    honours,
    totalReal,
    totalCareer,
    totalAll: totalReal + totalCareer,
    totalInternational,
    totalNational,
    seasonHistory,
  };
}

export function getCompetitionFullHistory(
  compId: CompetitionType,
  state: SaveState
): PastWinnerEntry[] {
  const compNameLower = getCompetitionName(compId).toLowerCase();
  const realRows: PastWinnerEntry[] = (COMPETITION_PAST_WINNERS[compId] || []).map((r) => ({
    ...r,
    source: 'real',
  }));

  const careerRows: PastWinnerEntry[] = state.trophies
    .filter((t) => {
      if (t.competitionId) return t.competitionId === compId;
      return stripTrailingYear(t.competition).toLowerCase() === compNameLower;
    })
    .map((t) => ({
      year: parseInt(t.year, 10) || state.seasonYear,
      championId: t.clubId,
      championName: state.clubs[t.clubId]?.shortName || state.clubs[t.clubId]?.name || t.clubId,
      source: 'carreira' as const,
    }));

  // Combine and deduplicate by year (preferring live career entry if same year)
  const byYear = new Map<number, PastWinnerEntry>();
  for (const r of realRows) byYear.set(r.year, r);
  for (const c of careerRows) byYear.set(c.year, c);

  return Array.from(byYear.values()).sort((a, b) => b.year - a.year);
}

export function getCompetitionAllTimeRanking(
  compId: CompetitionType,
  state: SaveState
): { clubId?: string; name: string; count: number; careerAdded: number }[] {
  const entries = getCompetitionFullHistory(compId, state);
  const map = new Map<string, { clubId?: string; name: string; count: number; careerAdded: number }>();
  for (const e of entries) {
    const key = e.championId || e.championName.toLowerCase();
    const cur = map.get(key);
    if (cur) {
      cur.count += 1;
      if (e.source === 'carreira') cur.careerAdded += 1;
    } else {
      map.set(key, {
        clubId: e.championId,
        name: (e.championId && state.clubs[e.championId]?.shortName) || e.championName,
        count: 1,
        careerAdded: e.source === 'carreira' ? 1 : 0,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}
