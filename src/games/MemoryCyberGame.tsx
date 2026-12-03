import React, { useEffect, useRef, useState } from 'react';
import {
  Binary,
  Bug,
  Code2,
  Cpu,
  Database,
  KeyRound,
  Lock,
  Radio,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Trophy,
  Wifi,
  Zap,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type Difficulty = 'easy' | 'medium' | 'hard';
type GameState = 'TITLE_MENU' | 'PLAYING' | 'VICTORY';

interface MemoryCard {
  uid: number;
  pairId: string;
  matched: boolean;
  flipped: boolean;
}

interface MemoryCyberGameProps {
  bestMoves: { easy: number | null; medium: number | null; hard: number | null };
  onRecordBestMoves: (difficulty: Difficulty, moves: number) => void;
  onBackToCatalog: () => void;
}

const DIFFICULTY_CFG: Record<
  Difficulty,
  { pairs: number; colsClass: string; label: string }
> = {
  easy: { pairs: 6, colsClass: 'grid-cols-4', label: 'Nivel 1 (4×3)' },
  medium: { pairs: 8, colsClass: 'grid-cols-4', label: 'Nivel 2 (4×4)' },
  hard: { pairs: 12, colsClass: 'grid-cols-4 sm:grid-cols-6', label: 'Nivel 3 (6×4)' },
};

const SYMBOLS: Array<{
  id: string;
  label: string;
  colorClass: string;
  render: () => React.ReactNode;
}> = [
  {
    id: 'terminal',
    label: 'SHELL',
    colorClass: 'text-[#00FF66]',
    render: () => <Terminal className="w-7 h-7" />,
  },
  {
    id: 'lock',
    label: 'AES',
    colorClass: 'text-[#00F0FF]',
    render: () => <Lock className="w-7 h-7" />,
  },
  {
    id: 'cpu',
    label: 'CORE',
    colorClass: 'text-[#FFD600]',
    render: () => <Cpu className="w-7 h-7" />,
  },
  {
    id: 'bug',
    label: 'ZERO',
    colorClass: 'text-[#FF2E93]',
    render: () => <Bug className="w-7 h-7" />,
  },
  {
    id: 'shield',
    label: 'FIRE',
    colorClass: 'text-[#00FF66]',
    render: () => <ShieldAlert className="w-7 h-7" />,
  },
  {
    id: 'key',
    label: 'RSA',
    colorClass: 'text-[#FFD600]',
    render: () => <KeyRound className="w-7 h-7" />,
  },
  {
    id: 'wifi',
    label: 'MESH',
    colorClass: 'text-[#00F0FF]',
    render: () => <Wifi className="w-7 h-7" />,
  },
  {
    id: 'db',
    label: 'ROOT',
    colorClass: 'text-[#A855F7]',
    render: () => <Database className="w-7 h-7" />,
  },
  {
    id: 'binary',
    label: 'BIN',
    colorClass: 'text-[#00FF66]',
    render: () => <Binary className="w-7 h-7" />,
  },
  {
    id: 'zap',
    label: 'VOLT',
    colorClass: 'text-[#FFD600]',
    render: () => <Zap className="w-7 h-7" />,
  },
  {
    id: 'radio',
    label: 'PING',
    colorClass: 'text-[#FF2E93]',
    render: () => <Radio className="w-7 h-7" />,
  },
  {
    id: 'code',
    label: 'HASH',
    colorClass: 'text-[#00F0FF]',
    render: () => <Code2 className="w-7 h-7" />,
  },
];

function buildDeck(pairs: number): MemoryCard[] {
  const chosen = SYMBOLS.slice(0, pairs);
  const deck: MemoryCard[] = [];
  let uid = 0;
  for (const sym of chosen) {
    deck.push({ uid: uid++, pairId: sym.id, matched: false, flipped: false });
    deck.push({ uid: uid++, pairId: sym.id, matched: false, flipped: false });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const MemoryCyberGame: React.FC<MemoryCyberGameProps> = ({
  bestMoves,
  onRecordBestMoves,
  onBackToCatalog,
}) => {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [cards, setCards] = useState<MemoryCard[]>(() => buildDeck(8));
  const [selectedUids, setSelectedUids] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [locked, setLocked] = useState(false);

  const flipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
    };
  }, []);

  const startRound = (targetDiff: Difficulty = difficulty) => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    setDifficulty(targetDiff);
    setCards(buildDeck(DIFFICULTY_CFG[targetDiff].pairs));
    setSelectedUids([]);
    setMoves(0);
    setStreak(0);
    setLocked(false);
    setGameState('PLAYING');
    soundFx.move();
  };

  const handleCardClick = (uid: number) => {
    if (gameState !== 'PLAYING' || locked) return;
    const target = cards.find((c) => c.uid === uid);
    if (!target || target.flipped || target.matched) return;

    soundFx.reveal();
    const nextCards = cards.map((c) =>
      c.uid === uid ? { ...c, flipped: true } : c
    );
    const nextSelected = [...selectedUids, uid];
    setCards(nextCards);
    setSelectedUids(nextSelected);

    if (nextSelected.length === 2) {
      const [firstUid, secondUid] = nextSelected;
      const firstCard = nextCards.find((c) => c.uid === firstUid)!;
      const secondCard = nextCards.find((c) => c.uid === secondUid)!;
      const nextMoves = moves + 1;
      setMoves(nextMoves);

      if (firstCard.pairId === secondCard.pairId) {
        const matchedDeck = nextCards.map((c) =>
          c.uid === firstUid || c.uid === secondUid
            ? { ...c, matched: true }
            : c
        );
        const nextStreak = streak + 1;
        setCards(matchedDeck);
        setSelectedUids([]);
        setStreak(nextStreak);
        soundFx.merge(nextStreak + 2);

        if (matchedDeck.every((c) => c.matched)) {
          setGameState('VICTORY');
          soundFx.win();
          onRecordBestMoves(difficulty, nextMoves);
        }
      } else {
        setLocked(true);
        setStreak(0);
        flipTimerRef.current = window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.uid === firstUid || c.uid === secondUid
                ? { ...c, flipped: false }
                : c
            )
          );
          setSelectedUids([]);
          setLocked(false);
        }, 620);
      }
    }
  };

  const matchedCount = cards.filter((c) => c.matched).length / 2;
  const totalPairs = DIFFICULTY_CFG[difficulty].pairs;

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#A855F7]">
            Memoria Cifrada
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>{DIFFICULTY_CFG[difficulty].label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Mejor marca:{' '}
              {bestMoves[difficulty] !== null
                ? `${bestMoves[difficulty]} jugadas`
                : '—'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#00FF66] font-bold">
              Pares: {matchedCount}/{totalPairs}
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#00F0FF] font-bold">
              Jugadas: {moves}
            </span>
          </div>

          {gameState !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={() => startRound(difficulty)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#00FF66]" />
              <span>Reiniciar</span>
            </button>
          )}
        </div>
      </div>

      {gameState === 'TITLE_MENU' ? (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#e2fbe8]">
                Descifra todos los pares de nodos encriptados
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Voltea dos módulos por turno para encontrar cada pareja de
                símbolos de red. Completa la matriz en la menor cantidad de
                jugadas posible.
              </p>
            </div>

            <div>
              <div className="text-xs font-medium text-[#80b991] mb-2">
                Complejidad de la matriz
              </div>
              <div className="inline-flex flex-wrap p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
                {(['easy', 'medium', 'hard'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficulty(diff)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      difficulty === diff
                        ? 'bg-[#00FF66] text-[#031207]'
                        : 'text-[#a7e9ba] hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_CFG[diff].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => startRound(difficulty)}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Iniciar Descifrado
              </button>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="px-4 py-2.5 text-sm font-medium text-[#a7e9ba] hover:text-[#00FF66] transition-colors cursor-pointer"
              >
                Volver al catálogo
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="aspect-4/3 rounded-xl overflow-hidden border border-[#166534] bg-[#030704]">
              <img
                src="/src/assets/images/cover_memory_cyber_1796340114472.jpg"
                alt="Memoria Cifrada"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-5 sm:p-8 flex flex-col items-center">
          <div className="w-full max-w-[680px] flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="inline-flex p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
              {(['easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => startRound(diff)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    difficulty === diff
                      ? 'bg-[#00FF66] text-[#031207]'
                      : 'text-[#80b991] hover:text-[#e2fbe8]'
                  }`}
                >
                  {diff === 'easy'
                    ? '4×3'
                    : diff === 'medium'
                    ? '4×4'
                    : '6×4'}
                </button>
              ))}
            </div>

            {streak > 1 && (
              <span className="font-mono text-xs font-bold text-[#FFD600]">
                Racha x{streak}
              </span>
            )}
          </div>

          <div
            className={`grid ${DIFFICULTY_CFG[difficulty].colsClass} gap-3 w-full max-w-[640px]`}
          >
            {cards.map((card) => {
              const sym = SYMBOLS.find((s) => s.id === card.pairId)!;
              const revealed = card.flipped || card.matched;

              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={revealed || locked}
                  onClick={() => handleCardClick(card.uid)}
                  aria-label={revealed ? sym.label : 'Módulo cifrado'}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all duration-150 select-none cursor-pointer disabled:cursor-default ${
                    card.matched
                      ? 'bg-[#0B2314] border-[#00FF66] shadow-[0_0_12px_rgba(0,255,102,0.25)]'
                      : card.flipped
                      ? 'bg-[#0E1E14] border-[#00F0FF]'
                      : 'bg-[#030704] border-[#166534] hover:border-[#00FF66] hover:bg-[#0B1C10]'
                  }`}
                >
                  {revealed ? (
                    <>
                      <span className={sym.colorClass}>{sym.render()}</span>
                      <span className="font-mono text-[10px] font-bold text-[#e2fbe8] tracking-wider">
                        {sym.label}
                      </span>
                    </>
                  ) : (
                    <span className="font-mono text-xs font-bold text-[#1E6B38]">
                      0x
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {gameState === 'VICTORY' && (
            <div className="mt-6 w-full max-w-md bg-[#030704] border border-[#00FF66] rounded-xl p-5 text-center space-y-4">
              <div className="flex items-center justify-center gap-2 text-base font-display font-bold text-[#e2fbe8]">
                <Trophy className="w-5 h-5 text-[#00FF66]" />
                <span>¡Matriz descifrada en {moves} jugadas!</span>
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startRound(difficulty)}
                  className="px-5 py-2 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                >
                  Jugar de nuevo
                </button>
                <button
                  type="button"
                  onClick={onBackToCatalog}
                  className="px-4 py-2 text-sm font-medium bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
                >
                  Otros juegos
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
