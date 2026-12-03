import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Music,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BreakoutGame } from './games/BreakoutGame';
import { ConnectFourGame } from './games/ConnectFourGame';
import { CyberKartGame } from './games/CyberKartGame';
import { HoodieEscapeGame } from './games/HoodieEscapeGame';
import { MemoryCyberGame } from './games/MemoryCyberGame';
import { MinesweeperGame } from './games/MinesweeperGame';
import { PacManGame } from './games/PacManGame';
import { Puzzle2048Game } from './games/Puzzle2048Game';
import { SnakeGame } from './games/SnakeGame';
import { ArcadeRecords, loadRecords, saveRecords } from './lib/records';
import { soundFx } from './lib/soundFx';

type ActiveRoute =
  | 'catalog'
  | 'escape'
  | 'kart'
  | 'pacman'
  | 'connect4'
  | 'breakout'
  | 'snake'
  | 'minesweeper'
  | '2048'
  | 'memory';

type GameCategory = 'all' | 'arcade' | 'racing' | 'story' | 'strategy' | 'logic';

interface GameMeta {
  id: Exclude<ActiveRoute, 'catalog'>;
  title: string;
  category: Exclude<GameCategory, 'all'>;
  genre: string;
  players: string;
  description: string;
  coverPath: string;
  accentBorder: string;
}

const GAMES: GameMeta[] = [
  {
    id: 'escape',
    title: 'Sombra Urbana: Escape',
    category: 'story',
    genre: 'Historia y acción 2D',
    players: '1 jugador',
    description:
      'Guía a Kael en su sudadera neón huyendo de la patrulla policial a lo largo de 3 capítulos con historia original y modo infinito.',
    coverPath: '/src/assets/images/cover_hoodie_escape_1796340429634.jpg',
    accentBorder: 'hover:border-[#00FF66]',
  },
  {
    id: 'kart',
    title: 'Cyber Kart 2D',
    category: 'racing',
    genre: 'Carreras 2D',
    players: '1 jugador vs IA',
    description:
      'Compite a 3 vueltas en circuito neón contra 3 rivales, recoge cajas sorpresa con Nitro, PEM o Escudo y domina las curvas.',
    coverPath: '/src/assets/images/cover_cyber_kart_1796340428439.jpg',
    accentBorder: 'hover:border-[#00F0FF]',
  },
  {
    id: 'pacman',
    title: 'Cyber-Pac',
    category: 'arcade',
    genre: 'Arcade laberinto',
    players: '1 jugador',
    description:
      'Devora paquetes de datos en laberintos neón, usa nodos de poder para cazar fantasmas digitales y supera múltiples niveles.',
    coverPath: '/src/assets/images/cover_cyber_pacman_1796340427793.jpg',
    accentBorder: 'hover:border-[#FFD600]',
  },
  {
    id: 'snake',
    title: 'Snake Cyber-Grid',
    category: 'arcade',
    genre: 'Arcade clásico',
    players: '1 jugador',
    description:
      'Captura nodos de datos y paquetes dorados a tres velocidades distintas con modo muro sólido o portal infinito.',
    coverPath: '/src/assets/images/cover_snake_cyber_1796340114171.jpg',
    accentBorder: 'hover:border-[#00FF66]',
  },
  {
    id: 'connect4',
    title: 'Conecta 4 Táctico',
    category: 'strategy',
    genre: 'Estrategia de mesa',
    players: '1–2 jugadores',
    description:
      'Compite contra una IA con tres niveles de dificultad o desafía a alguien en el mismo dispositivo.',
    coverPath: '/src/assets/images/cover_connect_four_1796338988635.jpg',
    accentBorder: 'hover:border-[#00FF66]',
  },
  {
    id: 'breakout',
    title: 'Rompebloques Arcade',
    category: 'arcade',
    genre: 'Acción 2D',
    players: '1 jugador',
    description:
      'Despeja tres niveles de bloques neón con física de rebote precisa, combos y control por ratón, teclado o táctil.',
    coverPath: '/src/assets/images/cover_brick_breaker_1796338989276.jpg',
    accentBorder: 'hover:border-[#00F0FF]',
  },
  {
    id: 'memory',
    title: 'Memoria Cifrada',
    category: 'logic',
    genre: 'Memoria y cifrado',
    players: '1 jugador',
    description:
      'Empareja nodos encriptados en matrices de hasta 24 módulos con bonificaciones por racha consecutiva.',
    coverPath: '/src/assets/images/cover_memory_cyber_1796340114472.jpg',
    accentBorder: 'hover:border-[#A855F7]',
  },
  {
    id: 'minesweeper',
    title: 'Buscaminas Táctico',
    category: 'logic',
    genre: 'Lógica y deducción',
    players: '1 jugador',
    description:
      'Tres tamaños de tablero con primer clic seguro garantizado, banderas rápidas y registro de mejores tiempos.',
    coverPath: '/src/assets/images/cover_minesweeper_1796338989553.jpg',
    accentBorder: 'hover:border-[#FF2E93]',
  },
  {
    id: '2048',
    title: '2048',
    category: 'logic',
    genre: 'Rompecabezas numérico',
    players: '1 jugador',
    description:
      'Fusiona fichas numéricas deslizando con teclado o gesto táctil, con opción para deshacer el último turno.',
    coverPath: '/src/assets/images/cover_puzzle_2048_1796338989289.jpg',
    accentBorder: 'hover:border-[#FFD600]',
  },
];

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('catalog');
  const [catalogFilter, setCatalogFilter] = useState<GameCategory>('all');
  const [sfxMuted, setSfxMuted] = useState(() => soundFx.isSfxMuted());
  const [musicMuted, setMusicMuted] = useState(() => soundFx.isMusicMuted());
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [records, setRecords] = useState<ArcadeRecords>(() => loadRecords());
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [logoError, setLogoError] = useState(false);
  const audioMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFirstInteraction = () => {
      soundFx.unlockAndAutoStartMusic();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, {
      once: true,
      passive: true,
    });
    window.addEventListener('keydown', handleFirstInteraction, {
      once: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      soundFx.stopMusic();
    };
  }, []);

  useEffect(() => {
    if (!audioMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        audioMenuRef.current &&
        !audioMenuRef.current.contains(e.target as Node)
      ) {
        setAudioMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [audioMenuOpen]);

  const toggleMusic = () => {
    const next = !musicMuted;
    soundFx.setMusicMuted(next);
    setMusicMuted(next);
  };

  const toggleSfx = () => {
    const next = !sfxMuted;
    soundFx.setSfxMuted(next);
    setSfxMuted(next);
  };

  const handleRecordConnect4Win = () => {
    setRecords((prev) => {
      const next = { ...prev, connect4Wins: prev.connect4Wins + 1 };
      saveRecords(next);
      return next;
    });
  };

  const handleUpdateBreakoutScore = (score: number) => {
    setRecords((prev) => {
      if (score <= prev.breakoutBestScore) return prev;
      const next = { ...prev, breakoutBestScore: score };
      saveRecords(next);
      return next;
    });
  };

  const handleUpdateSnakeScore = (score: number) => {
    setRecords((prev) => {
      if (score <= prev.snakeBestScore) return prev;
      const next = { ...prev, snakeBestScore: score };
      saveRecords(next);
      return next;
    });
  };

  const handleRecordMinesweeperTime = (
    difficulty: 'easy' | 'medium' | 'hard',
    seconds: number
  ) => {
    setRecords((prev) => {
      const currentBest = prev.minesweeperBestTimes[difficulty];
      if (currentBest !== null && seconds >= currentBest) return prev;
      const next = {
        ...prev,
        minesweeperBestTimes: {
          ...prev.minesweeperBestTimes,
          [difficulty]: seconds,
        },
      };
      saveRecords(next);
      return next;
    });
  };

  const handleRecordMemoryMoves = (
    difficulty: 'easy' | 'medium' | 'hard',
    moves: number
  ) => {
    setRecords((prev) => {
      const currentBest = prev.memoryBestMoves[difficulty];
      if (currentBest !== null && moves >= currentBest) return prev;
      const next = {
        ...prev,
        memoryBestMoves: {
          ...prev.memoryBestMoves,
          [difficulty]: moves,
        },
      };
      saveRecords(next);
      return next;
    });
  };

  const handleUpdate2048Score = (score: number) => {
    setRecords((prev) => {
      if (score <= prev.puzzle2048BestScore) return prev;
      const next = { ...prev, puzzle2048BestScore: score };
      saveRecords(next);
      return next;
    });
  };

  const handleUpdatePacmanScore = (score: number) => {
    setRecords((prev) => {
      if (score <= prev.pacmanBestScore) return prev;
      const next = { ...prev, pacmanBestScore: score };
      saveRecords(next);
      return next;
    });
  };

  const handleFinishKartRace = (rank: number, elapsedSec: number) => {
    setRecords((prev) => {
      const nextWins = rank === 1 ? prev.kartWins + 1 : prev.kartWins;
      const nextBestSec =
        prev.kartBestRaceSec === null || elapsedSec < prev.kartBestRaceSec
          ? elapsedSec
          : prev.kartBestRaceSec;
      const next = {
        ...prev,
        kartWins: nextWins,
        kartBestRaceSec: nextBestSec,
      };
      saveRecords(next);
      return next;
    });
  };

  const handleUpdateEscapeProgress = (meters: number, clearedCount: number) => {
    setRecords((prev) => {
      const nextMeters = Math.max(prev.escapeBestMeters, meters);
      const nextChapters = Math.max(prev.escapeChaptersCleared, clearedCount);
      if (
        nextMeters === prev.escapeBestMeters &&
        nextChapters === prev.escapeChaptersCleared
      ) {
        return prev;
      }
      const next = {
        ...prev,
        escapeBestMeters: nextMeters,
        escapeChaptersCleared: nextChapters,
      };
      saveRecords(next);
      return next;
    });
  };

  const getRecordLabel = (id: GameMeta['id']): string => {
    if (id === 'escape') {
      return records.escapeChaptersCleared > 0
        ? `Cap. ${records.escapeChaptersCleared}/3 · ${records.escapeBestMeters}m`
        : `${records.escapeBestMeters}m máx`;
    }
    if (id === 'kart') {
      if (records.kartBestRaceSec !== null) {
        return `${records.kartWins} vic. · ${records.kartBestRaceSec.toFixed(1)}s`;
      }
      return `${records.kartWins} victorias`;
    }
    if (id === 'pacman') return `Récord: ${records.pacmanBestScore} pts`;
    if (id === 'connect4') return `${records.connect4Wins} victorias`;
    if (id === 'breakout') return `Récord: ${records.breakoutBestScore} pts`;
    if (id === 'snake') return `Récord: ${records.snakeBestScore} pts`;
    if (id === 'minesweeper') {
      const easy = records.minesweeperBestTimes.easy;
      return easy !== null ? `Mejor 9×9: ${easy}s` : 'Sin récord aún';
    }
    if (id === 'memory') {
      const med = records.memoryBestMoves.medium;
      return med !== null ? `Mejor 4×4: ${med} jugadas` : 'Sin récord aún';
    }
    return `Récord: ${records.puzzle2048BestScore} pts`;
  };

  const visibleGames =
    catalogFilter === 'all'
      ? GAMES
      : GAMES.filter((g) => g.category === catalogFilter);

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#e2fbe8]">
      {/* Three-Zone Top Bar Contract */}
      <header className="w-full bg-[#060E08]/95 backdrop-blur-xs border-b border-[#166534] sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setRoute('catalog')}
            className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            {!logoError ? (
              <img
                src="/src/assets/images/laugames_ninja_logo_1796339344724.jpg"
                alt="Logo de Laugames"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-10 h-10 rounded-lg border border-[#00FF66]/70 shadow-[0_0_12px_rgba(0,255,102,0.3)] object-cover shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-lg border border-[#00FF66]/70 bg-[#08120B] flex items-center justify-center shrink-0">
                <Gamepad2 className="w-5 h-5 text-[#00FF66]" />
              </span>
            )}
            <span className="font-hacker text-2xl sm:text-[28px] tracking-wider text-[#00FF66] drop-shadow-[0_0_10px_rgba(0,255,102,0.55)] group-hover:text-[#7dffb0] transition-colors">
              LAUGAMES
            </span>
          </button>

          <nav
            aria-label="Juegos"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#a7e9ba]"
          >
            {(
              [
                { id: 'catalog', label: 'Catálogo' },
                { id: 'escape', label: 'Sombra Urbana' },
                { id: 'kart', label: 'Cyber Kart' },
                { id: 'pacman', label: 'Cyber-Pac' },
                { id: 'snake', label: 'Snake' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === item.id
                    ? 'text-[#00FF66] underline underline-offset-8 decoration-2 font-bold'
                    : 'hover:text-[#00F0FF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="relative flex items-center shrink-0" ref={audioMenuRef}>
            <button
              type="button"
              onClick={() => {
                soundFx.unlockAndAutoStartMusic();
                setAudioMenuOpen((prev) => !prev);
              }}
              aria-expanded={audioMenuOpen}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#08120B] hover:bg-[#0D2113] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {musicMuted && sfxMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#71a883]" />
              ) : (
                <Music className="w-3.5 h-3.5 text-[#00FF66]" />
              )}
              <span>
                {!musicMuted
                  ? 'Beat hacker activo'
                  : !sfxMuted
                  ? 'Solo efectos'
                  : 'Audio silenciado'}
              </span>
            </button>

            {audioMenuOpen && (
              <div className="absolute right-0 top-12 w-64 bg-[#08120B] border border-[#00FF66]/60 rounded-xl shadow-[0_0_24px_rgba(0,255,102,0.18)] p-2 z-40 space-y-1">
                <button
                  type="button"
                  onClick={toggleMusic}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#0F2415] text-left flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-[#e2fbe8] font-medium">
                    <Music className="w-3.5 h-3.5 text-[#00FF66]" />
                    <span>Música cyber-hacker</span>
                  </span>
                  <span
                    className={`font-mono font-bold text-[11px] ${
                      !musicMuted ? 'text-[#00FF66]' : 'text-[#5b8669]'
                    }`}
                  >
                    {!musicMuted ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleSfx}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#0F2415] text-left flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-[#e2fbe8] font-medium">
                    <Volume2 className="w-3.5 h-3.5 text-[#00F0FF]" />
                    <span>Efectos de sonido</span>
                  </span>
                  <span
                    className={`font-mono font-bold text-[11px] ${
                      !sfxMuted ? 'text-[#00FF66]' : 'text-[#5b8669]'
                    }`}
                  >
                    {!sfxMuted ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {route === 'catalog' ? (
          <div className="space-y-8">
            {/* Hero Header */}
            <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#166534]">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold text-[#00F0FF] mb-2">
                  Acceso directo al salón arcade
                </p>
                <h1
                  className="font-hacker text-4xl sm:text-5xl lg:text-[56px] tracking-wider text-[#00FF66] drop-shadow-[0_0_16px_rgba(0,255,102,0.45)] leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  LAUGAMES
                </h1>
                <p className="font-display text-lg sm:text-xl font-bold text-[#e2fbe8] mt-3">
                  Nueve juegos arcade, carreras 2D y modo historia en neón terminal.
                </p>
                <p className="text-sm sm:text-base text-[#98cfa8] mt-2 leading-relaxed">
                  Elige tu partida, supera tus propios récords y juega con banda
                  sonora cyber-hacker sintetizada directamente desde tu
                  navegador.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setRoute('escape')}
                  className="px-5 py-3 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg shadow-[0_0_18px_rgba(0,255,102,0.35)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Jugar Sombra Urbana
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('kart')}
                  className="px-5 py-3 text-sm font-bold bg-[#08120B] hover:bg-[#0D2113] text-[#00F0FF] border border-[#00F0FF]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cyber Kart 2D
                </button>
              </div>
            </section>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex flex-wrap p-1 bg-[#08120B] border border-[#166534] rounded-lg gap-1">
                {(
                  [
                    { id: 'all', label: `Todos (${GAMES.length})` },
                    { id: 'story', label: 'Historia 2D' },
                    { id: 'racing', label: 'Carreras 2D' },
                    { id: 'arcade', label: 'Arcade' },
                    { id: 'strategy', label: 'Estrategia' },
                    { id: 'logic', label: 'Lógica' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCatalogFilter(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      catalogFilter === tab.id
                        ? 'bg-[#00FF66] text-[#031207]'
                        : 'text-[#80b991] hover:text-[#e2fbe8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Game Catalog Grid */}
            <section aria-label="Catálogo de juegos">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleGames.map((game) => {
                  const imgFailed = failedCovers[game.id];
                  return (
                    <article
                      key={game.id}
                      className={`group bg-[#08120B] border border-[#166534] ${game.accentBorder} rounded-xl overflow-hidden transition-colors flex flex-col`}
                    >
                      <button
                        type="button"
                        onClick={() => setRoute(game.id)}
                        className="aspect-4/3 w-full overflow-hidden border-b border-[#166534] bg-[#030704] text-left cursor-pointer"
                      >
                        {!imgFailed ? (
                          <img
                            src={game.coverPath}
                            alt={game.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedCovers((prev) => ({
                                ...prev,
                                [game.id]: true,
                              }))
                            }
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#060E08] text-[#98cfa8]">
                            <Gamepad2 className="w-9 h-9 text-[#00FF66]" />
                            <span className="font-display text-sm font-semibold text-[#e2fbe8]">
                              {game.title}
                            </span>
                          </div>
                        )}
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <h2 className="font-display text-lg font-bold text-[#e2fbe8]">
                            {game.title}
                          </h2>

                          {/* Zero-Pill Unboxed Metadata */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#80b991]">
                            <span className="text-[#00F0FF]">{game.genre}</span>
                            <span aria-hidden="true">·</span>
                            <span>{game.players}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#FFD600] font-semibold">
                              {getRecordLabel(game.id)}
                            </span>
                          </div>

                          <p className="mt-3 text-sm text-[#b3e4c1] leading-relaxed">
                            {game.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#12381E] flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setRoute(game.id)}
                            className="px-4 py-2 text-xs font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Abrir juego
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <button
                type="button"
                onClick={() => setRoute('catalog')}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#00FF66] hover:text-[#00F0FF] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver al catálogo de juegos</span>
              </button>
            </div>

            {route === 'escape' && (
              <HoodieEscapeGame
                bestMeters={records.escapeBestMeters}
                chaptersCleared={records.escapeChaptersCleared}
                onUpdateProgress={handleUpdateEscapeProgress}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'kart' && (
              <CyberKartGame
                bestRaceSec={records.kartBestRaceSec}
                winsCount={records.kartWins}
                onFinishRace={handleFinishKartRace}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'pacman' && (
              <PacManGame
                bestScore={records.pacmanBestScore}
                onUpdateBestScore={handleUpdatePacmanScore}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'connect4' && (
              <ConnectFourGame
                winsCount={records.connect4Wins}
                onRecordWin={handleRecordConnect4Win}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'breakout' && (
              <BreakoutGame
                bestScore={records.breakoutBestScore}
                onUpdateBestScore={handleUpdateBreakoutScore}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'snake' && (
              <SnakeGame
                bestScore={records.snakeBestScore}
                onUpdateBestScore={handleUpdateSnakeScore}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'minesweeper' && (
              <MinesweeperGame
                bestTimes={records.minesweeperBestTimes}
                onRecordBestTime={handleRecordMinesweeperTime}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === 'memory' && (
              <MemoryCyberGame
                bestMoves={records.memoryBestMoves}
                onRecordBestMoves={handleRecordMemoryMoves}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
            {route === '2048' && (
              <Puzzle2048Game
                bestScore={records.puzzle2048BestScore}
                onUpdateBestScore={handleUpdate2048Score}
                onBackToCatalog={() => setRoute('catalog')}
              />
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-[#166534] bg-[#060E08]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#80b991]">
          <span className="font-display font-bold text-[#00FF66]">
            LAUGAMES
          </span>
          <span className="font-mono tabular-nums text-[#00F0FF]">
            {GAMES.length} juegos disponibles · Récords guardados localmente
          </span>
        </div>
      </footer>
    </div>
  );
}
