import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';
type Direction = 'up' | 'down' | 'left' | 'right';

interface Puzzle2048GameProps {
  bestScore: number;
  onUpdateBestScore: (score: number) => void;
  onBackToCatalog: () => void;
}

const SIZE = 4;

function createEmptyBoard(): number[][] {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function addRandomTile(board: number[][]): number[][] {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = board.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function createInitialBoard(): number[][] {
  return addRandomTile(addRandomTile(createEmptyBoard()));
}

function slideLineLeft(line: number[]): {
  line: number[];
  gained: number;
  mergedMax: number;
} {
  const nonZero = line.filter((n) => n !== 0);
  const result: number[] = [];
  let gained = 0;
  let mergedMax = 0;

  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      result.push(val);
      gained += val;
      if (val > mergedMax) mergedMax = val;
      i++;
    } else {
      result.push(nonZero[i]);
    }
  }

  while (result.length < SIZE) result.push(0);
  return { line: result, gained, mergedMax };
}

function rotateClockwise(board: number[][]): number[][] {
  const next = createEmptyBoard();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      next[c][SIZE - 1 - r] = board[r][c];
    }
  }
  return next;
}

function moveBoard(
  board: number[][],
  dir: Direction
): { next: number[][]; moved: boolean; gained: number; mergedMax: number } {
  let working = board.map((r) => [...r]);
  const rotations =
    dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;

  for (let i = 0; i < rotations; i++) working = rotateClockwise(working);

  let gained = 0;
  let mergedMax = 0;
  const slid: number[][] = [];
  for (let r = 0; r < SIZE; r++) {
    const res = slideLineLeft(working[r]);
    slid.push(res.line);
    gained += res.gained;
    if (res.mergedMax > mergedMax) mergedMax = res.mergedMax;
  }

  working = slid;
  for (let i = 0; i < (4 - rotations) % 4; i++) {
    working = rotateClockwise(working);
  }

  let moved = false;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (working[r][c] !== board[r][c]) {
        moved = true;
        break;
      }
    }
    if (moved) break;
  }

  return { next: working, moved, gained, mergedMax };
}

function hasMovesAvailable(board: number[][]): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const val = board[r][c];
      if (val === 0) return true;
      if (r + 1 < SIZE && board[r + 1][c] === val) return true;
      if (c + 1 < SIZE && board[r][c + 1] === val) return true;
    }
  }
  return false;
}

function has2048(board: number[][]): boolean {
  return board.some((row) => row.some((val) => val >= 2048));
}

function tileClasses(value: number): string {
  switch (value) {
    case 0:
      return 'bg-[#030704] border-[#14532D] text-transparent';
    case 2:
      return 'bg-[#133820] border-[#22C55E] text-[#e2fbe8]';
    case 4:
      return 'bg-[#166534] border-[#4ade80] text-white';
    case 8:
      return 'bg-[#00FF66] border-[#a7ffc9] text-[#031207]';
    case 16:
      return 'bg-[#00F0FF] border-[#99f8ff] text-[#031207]';
    case 32:
      return 'bg-[#FFD600] border-[#fff099] text-[#031207]';
    case 64:
      return 'bg-[#FF6B00] border-[#ffb077] text-[#031207]';
    case 128:
      return 'bg-[#FF2E93] border-[#ff99ca] text-white';
    case 256:
      return 'bg-[#C026D3] border-[#f0abfc] text-white';
    case 512:
      return 'bg-[#6366F1] border-[#a5b4fc] text-white';
    case 1024:
      return 'bg-[#0EA5E9] border-[#bae6fd] text-white';
    default:
      return 'bg-[#e2fbe8] border-[#00FF66] text-[#031207] ring-2 ring-[#00FF66]';
  }
}

export const Puzzle2048Game: React.FC<Puzzle2048GameProps> = ({
  bestScore,
  onUpdateBestScore,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [board, setBoard] = useState<number[][]>(() => createInitialBoard());
  const [score, setScore] = useState(0);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    board: number[][];
    score: number;
  } | null>(null);
  const [victoryAcknowledged, setVictoryAcknowledged] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const startNewGame = () => {
    setBoard(createInitialBoard());
    setScore(0);
    setUndoSnapshot(null);
    setVictoryAcknowledged(false);
    setGameState('PLAYING');
    soundFx.move();
  };

  const applyMove = useCallback(
    (dir: Direction) => {
      if (gameState !== 'PLAYING') return;
      const { next, moved, gained, mergedMax } = moveBoard(board, dir);
      if (!moved) return;

      setUndoSnapshot({
        board: board.map((r) => [...r]),
        score,
      });

      const withTile = addRandomTile(next);
      const nextScore = score + gained;
      setBoard(withTile);
      setScore(nextScore);
      onUpdateBestScore(nextScore);

      if (gained > 0) {
        soundFx.merge(Math.log2(Math.max(2, mergedMax)));
      } else {
        soundFx.move();
      }

      if (!victoryAcknowledged && has2048(withTile)) {
        setGameState('VICTORY');
        soundFx.win();
      } else if (!hasMovesAvailable(withTile)) {
        setGameState('GAME_OVER');
        soundFx.gameOver();
      }
    },
    [board, gameState, onUpdateBestScore, score, victoryAcknowledged]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        applyMove('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        applyMove('right');
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        applyMove('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        applyMove('down');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyMove, gameState]);

  const handleUndo = () => {
    if (!undoSnapshot || gameState !== 'PLAYING') return;
    setBoard(undoSnapshot.board);
    setScore(undoSnapshot.score);
    setUndoSnapshot(null);
    soundFx.move();
  };

  return (
    <div className="max-w-[920px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#FFD600]">2048</h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>Rompecabezas numérico</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#00FF66]">
              Récord: {bestScore} pts
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#00FF66] font-bold">
              Puntos: {score}
            </span>
          </div>

          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={!undoSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5 text-[#00F0FF]" />
              <span>Deshacer</span>
            </button>
          )}

          {gameState !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={startNewGame}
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
                Combina bloques iguales hasta formar el 2048
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Desliza el tablero en cuatro direcciones para fusionar fichas del
                mismo valor. Usa las flechas del teclado, WASD o desliza sobre el
                tablero en pantallas táctiles.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startNewGame}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Comenzar Partida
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
                src="/src/assets/images/cover_puzzle_2048_1796338989289.jpg"
                alt="Tablero minimalista de 2048"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-5 sm:p-8 flex flex-col items-center">
          {/* 4x4 Board */}
          <div
            className="relative w-full max-w-[400px] aspect-square bg-[#061109] border border-[#16A34A] rounded-2xl p-3 select-none touch-none"
            onTouchStart={(e) => {
              if (e.touches[0]) {
                touchStartRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }
            }}
            onTouchEnd={(e) => {
              if (!touchStartRef.current || !e.changedTouches[0]) return;
              const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
              const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
              touchStartRef.current = null;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
              if (Math.abs(dx) > Math.abs(dy)) {
                applyMove(dx > 0 ? 'right' : 'left');
              } else {
                applyMove(dy > 0 ? 'down' : 'up');
              }
            }}
          >
            <div className="grid grid-cols-4 grid-rows-4 gap-2.5 w-full h-full">
              {board.map((rowArr, r) =>
                rowArr.map((val, c) => (
                  <div
                    key={`${r}-${c}`}
                    className={`rounded-xl border flex items-center justify-center font-display font-bold tabular-nums transition-transform duration-150 ${
                      val >= 1024
                        ? 'text-xl sm:text-2xl'
                        : 'text-2xl sm:text-3xl'
                    } ${tileClasses(val)}`}
                  >
                    {val > 0 ? val : ''}
                  </div>
                ))
              )}
            </div>

            {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
              <div className="absolute inset-0 rounded-2xl bg-[#030704]/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
                <Trophy
                  className={`w-10 h-10 mb-3 ${
                    gameState === 'VICTORY'
                      ? 'text-[#00FF66]'
                      : 'text-[#FFD600]'
                  }`}
                />
                <h3 className="font-display text-2xl font-bold text-[#e2fbe8]">
                  {gameState === 'VICTORY'
                    ? '¡Alcanzaste 2048!'
                    : 'Sin movimientos posibles'}
                </h3>
                <p className="font-mono text-sm tabular-nums text-[#a7e9ba] mt-1.5 mb-6">
                  Puntuación: {score} pts · Récord: {bestScore} pts
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {gameState === 'VICTORY' && (
                    <button
                      type="button"
                      onClick={() => {
                        setVictoryAcknowledged(true);
                        setGameState('PLAYING');
                      }}
                      className="px-5 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                    >
                      Seguir jugando
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
                  >
                    Jugar de nuevo
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Tactile Direction Controls */}
          <div className="mt-6 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyMove('up')}
              aria-label="Mover arriba"
              className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyMove('left')}
                aria-label="Mover izquierda"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyMove('down')}
                aria-label="Mover abajo"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyMove('right')}
                aria-label="Mover derecha"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
