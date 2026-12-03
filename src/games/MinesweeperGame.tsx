import React, { useEffect, useState } from 'react';
import { Bomb, Flag, RotateCcw, Trophy } from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type Difficulty = 'easy' | 'medium' | 'hard';
type GameState = 'TITLE_MENU' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';

interface MineCell {
  isMine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

interface MinesweeperGameProps {
  bestTimes: { easy: number | null; medium: number | null; hard: number | null };
  onRecordBestTime: (difficulty: Difficulty, seconds: number) => void;
  onBackToCatalog: () => void;
}

const CONFIG: Record<
  Difficulty,
  { rows: number; cols: number; mines: number; label: string }
> = {
  easy: { rows: 9, cols: 9, mines: 10, label: 'Principiante (9×9)' },
  medium: { rows: 12, cols: 12, mines: 22, label: 'Intermedio (12×12)' },
  hard: { rows: 12, cols: 16, mines: 36, label: 'Experto (16×12)' },
};

function createEmptyGrid(rows: number, cols: number): MineCell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      isMine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

function populateMines(
  rows: number,
  cols: number,
  minesCount: number,
  safeR: number,
  safeC: number
): MineCell[][] {
  const grid = createEmptyGrid(rows, cols);
  const candidates: Array<[number, number]> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push([r, c]);
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (let i = 0; i < Math.min(minesCount, candidates.length); i++) {
    const [mr, mc] = candidates[i];
    grid[mr][mc].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c].isMine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr >= 0 &&
            nr < rows &&
            nc >= 0 &&
            nc < cols &&
            grid[nr][nc].isMine
          ) {
            count++;
          }
        }
      }
      grid[r][c].adjacent = count;
    }
  }

  return grid;
}

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-[#00F0FF]',
  2: 'text-[#00FF66]',
  3: 'text-[#FF2E93]',
  4: 'text-[#FFD600]',
  5: 'text-[#FF6B00]',
  6: 'text-[#2DD4BF]',
  7: 'text-[#e2fbe8]',
  8: 'text-[#80b991]',
};

export const MinesweeperGame: React.FC<MinesweeperGameProps> = ({
  bestTimes,
  onRecordBestTime,
  onBackToCatalog,
}) => {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [grid, setGrid] = useState<MineCell[][]>(() =>
    createEmptyGrid(CONFIG.easy.rows, CONFIG.easy.cols)
  );
  const [minesPlaced, setMinesPlaced] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const cfg = CONFIG[difficulty];

  useEffect(() => {
    if (gameState !== 'PLAYING' || !minesPlaced) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState, minesPlaced]);

  const startBoard = (targetDiff: Difficulty = difficulty) => {
    const targetCfg = CONFIG[targetDiff];
    setDifficulty(targetDiff);
    setGrid(createEmptyGrid(targetCfg.rows, targetCfg.cols));
    setMinesPlaced(false);
    setElapsedSec(0);
    setFlagMode(false);
    setGameState('PLAYING');
  };

  const revealFlood = (
    board: MineCell[][],
    startR: number,
    startC: number
  ): boolean => {
    const rows = board.length;
    const cols = board[0].length;
    const queue: Array<[number, number]> = [[startR, startC]];

    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
      const cell = board[r][c];
      if (cell.revealed || cell.flagged) continue;
      cell.revealed = true;
      if (cell.isMine) return true;

      if (cell.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < rows &&
              nc >= 0 &&
              nc < cols &&
              !board[nr][nc].revealed &&
              !board[nr][nc].flagged
            ) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }
    return false;
  };

  const checkVictory = (board: MineCell[][]): boolean => {
    for (const row of board) {
      for (const cell of row) {
        if (!cell.isMine && !cell.revealed) return false;
      }
    }
    return true;
  };

  const revealAllMines = (board: MineCell[][]) => {
    for (const row of board) {
      for (const cell of row) {
        if (cell.isMine) cell.revealed = true;
      }
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;

    if (flagMode) {
      toggleFlag(r, c);
      return;
    }

    let nextGrid: MineCell[][];
    if (!minesPlaced) {
      nextGrid = populateMines(cfg.rows, cfg.cols, cfg.mines, r, c);
      setMinesPlaced(true);
    } else {
      nextGrid = grid.map((row) => row.map((cell) => ({ ...cell })));
    }

    const clicked = nextGrid[r][c];
    if (clicked.flagged) return;

    // Chord reveal if clicking an already revealed number
    if (clicked.revealed && clicked.adjacent > 0) {
      let flagsAround = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr >= 0 &&
            nr < cfg.rows &&
            nc >= 0 &&
            nc < cfg.cols &&
            nextGrid[nr][nc].flagged
          ) {
            flagsAround++;
          }
        }
      }
      if (flagsAround === clicked.adjacent) {
        let hitMine = false;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < cfg.rows &&
              nc >= 0 &&
              nc < cfg.cols &&
              !nextGrid[nr][nc].flagged &&
              !nextGrid[nr][nc].revealed
            ) {
              if (revealFlood(nextGrid, nr, nc)) {
                hitMine = true;
              }
            }
          }
        }
        if (hitMine) {
          revealAllMines(nextGrid);
          setGrid(nextGrid);
          setGameState('GAME_OVER');
          soundFx.gameOver();
          return;
        }
      } else {
        return;
      }
    } else {
      const hitMine = revealFlood(nextGrid, r, c);
      if (hitMine) {
        revealAllMines(nextGrid);
        setGrid(nextGrid);
        setGameState('GAME_OVER');
        soundFx.gameOver();
        return;
      }
    }

    if (checkVictory(nextGrid)) {
      setGrid(nextGrid);
      setGameState('VICTORY');
      soundFx.win();
      onRecordBestTime(difficulty, elapsedSec);
    } else {
      setGrid(nextGrid);
      soundFx.reveal();
    }
  };

  const toggleFlag = (r: number, c: number) => {
    if (gameState !== 'PLAYING' || !minesPlaced) return;
    const target = grid[r][c];
    if (target.revealed) return;

    const nextGrid = grid.map((row) => row.map((cell) => ({ ...cell })));
    nextGrid[r][c].flagged = !nextGrid[r][c].flagged;
    setGrid(nextGrid);
    soundFx.flag();
  };

  const flagCount = grid.reduce(
    (sum, row) => sum + row.filter((c) => c.flagged).length,
    0
  );
  const minesRemaining = cfg.mines - flagCount;

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#FF2E93]">
            Buscaminas Táctico
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>{cfg.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Mejor tiempo:{' '}
              {bestTimes[difficulty] !== null ? `${bestTimes[difficulty]}s` : '—'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#FF2E93] font-bold">
              Minas: {minesRemaining}
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#00FF66] font-bold">
              Tiempo: {elapsedSec}s
            </span>
          </div>

          {gameState !== 'TITLE_MENU' && (
            <>
              <button
                type="button"
                onClick={() => setFlagMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  flagMode
                    ? 'bg-[#FF2E93] border-[#ff70b6] text-white'
                    : 'bg-[#0D2113] border-[#16A34A] text-[#e2fbe8] hover:bg-[#14331d]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{flagMode ? 'Bandera: ON' : 'Bandera'}</span>
              </button>

              <button
                type="button"
                onClick={() => startBoard(difficulty)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#00FF66]" />
                <span>Reiniciar</span>
              </button>
            </>
          )}
        </div>
      </div>

      {gameState === 'TITLE_MENU' ? (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#e2fbe8]">
                Despeja cada casilla segura por deducción lógica
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Tu primer clic siempre abre una zona segura. Usa clic derecho o
                el botón Bandera para marcar minas y pulsa un número ya
                completado para abrir sus casillas vecinas.
              </p>
            </div>

            <div>
              <div className="text-xs font-medium text-[#80b991] mb-2">
                Tamaño del tablero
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
                    {CONFIG[diff].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => startBoard(difficulty)}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Empezar Partida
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
                src="/src/assets/images/cover_minesweeper_1796338989553.jpg"
                alt="Tablero táctico de Buscaminas"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-4 sm:p-6 flex flex-col items-center">
          {/* Difficulty Quick Switch */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="inline-flex p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
              {(['easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => startBoard(diff)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    difficulty === diff
                      ? 'bg-[#00FF66] text-[#031207]'
                      : 'text-[#80b991] hover:text-[#e2fbe8]'
                  }`}
                >
                  {diff === 'easy'
                    ? '9×9'
                    : diff === 'medium'
                    ? '12×12'
                    : '16×12'}
                </button>
              ))}
            </div>

            <span className="text-xs text-[#80b991]">
              Clic derecho para marcar bandera
            </span>
          </div>

          {/* Grid */}
          <div className="w-full overflow-x-auto flex justify-center">
            <div
              className="grid gap-1 bg-[#030704] p-2.5 rounded-xl border border-[#166534] select-none"
              style={{
                gridTemplateColumns: `repeat(${cfg.cols}, minmax(30px, 38px))`,
              }}
            >
              {grid.map((rowArr, r) =>
                rowArr.map((cell, c) => (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      toggleFlag(r, c);
                    }}
                    aria-label={`Fila ${r + 1}, columna ${c + 1}`}
                    className={`aspect-square w-full min-w-[30px] rounded-md font-mono text-sm font-bold flex items-center justify-center transition-colors cursor-pointer ${
                      cell.revealed
                        ? cell.isMine
                          ? 'bg-[#FF2E93] text-white border border-[#ff99ca]'
                          : 'bg-[#050C07] border border-[#10301B]'
                        : 'bg-[#0F2717] hover:bg-[#173c23] border border-[#1E5631]'
                    }`}
                  >
                    {cell.revealed ? (
                      cell.isMine ? (
                        <Bomb className="w-4 h-4" />
                      ) : cell.adjacent > 0 ? (
                        <span className={NUMBER_COLORS[cell.adjacent]}>
                          {cell.adjacent}
                        </span>
                      ) : null
                    ) : cell.flagged ? (
                      <Flag className="w-3.5 h-3.5 text-[#FF2E93]" />
                    ) : null}
                  </button>
                ))
              )}
            </div>
          </div>

          {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
            <div className="mt-6 w-full max-w-md bg-[#030704] border border-[#166534] rounded-xl p-5 text-center space-y-4">
              <div className="flex items-center justify-center gap-2 text-base font-display font-bold text-[#e2fbe8]">
                {gameState === 'VICTORY' ? (
                  <>
                    <Trophy className="w-5 h-5 text-[#00FF66]" />
                    <span>¡Campo despejado en {elapsedSec}s!</span>
                  </>
                ) : (
                  <>
                    <Bomb className="w-5 h-5 text-[#FF2E93]" />
                    <span>Mina detonada</span>
                  </>
                )}
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startBoard(difficulty)}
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
