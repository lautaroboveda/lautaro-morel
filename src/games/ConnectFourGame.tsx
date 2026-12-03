import React, { useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Trophy, Users } from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type Cell = 0 | 1 | 2;
type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type MatchMode = 'bot' | 'local';
type BotDifficulty = 'easy' | 'medium' | 'hard';

const ROWS = 6;
const COLS = 7;

interface ConnectFourGameProps {
  winsCount: number;
  onRecordWin: () => void;
  onBackToCatalog: () => void;
}

function createBoard(): Cell[][] {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0));
}

function getDropRow(board: Cell[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

function findWinningCells(
  board: Cell[][],
  player: Cell
): Array<[number, number]> | null {
  if (player === 0) return null;
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== player) continue;
      for (const [dr, dc] of directions) {
        const line: Array<[number, number]> = [[r, c]];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (
            nr >= 0 &&
            nr < ROWS &&
            nc >= 0 &&
            nc < COLS &&
            board[nr][nc] === player
          ) {
            line.push([nr, nc]);
          } else {
            break;
          }
        }
        if (line.length === 4) return line;
      }
    }
  }
  return null;
}

function isBoardFull(board: Cell[][]): boolean {
  return board[0].every((cell) => cell !== 0);
}

function evaluateWindow(window: Cell[], botPiece: Cell, humanPiece: Cell): number {
  let botCount = 0;
  let humanCount = 0;
  let emptyCount = 0;

  for (const c of window) {
    if (c === botPiece) botCount++;
    else if (c === humanPiece) humanCount++;
    else emptyCount++;
  }

  if (botCount === 4) return 1000;
  if (humanCount === 4) return -1000;
  if (botCount === 3 && emptyCount === 1) return 12;
  if (botCount === 2 && emptyCount === 2) return 3;
  if (humanCount === 3 && emptyCount === 1) return -16;
  return 0;
}

function scoreBoard(board: Cell[][], botPiece: Cell): number {
  const humanPiece: Cell = botPiece === 2 ? 1 : 2;
  let score = 0;

  // Center column preference
  const centerCol = Math.floor(COLS / 2);
  let centerCount = 0;
  for (let r = 0; r < ROWS; r++) {
    if (board[r][centerCol] === botPiece) centerCount++;
  }
  score += centerCount * 4;

  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]],
        botPiece,
        humanPiece
      );
    }
  }
  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      score += evaluateWindow(
        [board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]],
        botPiece,
        humanPiece
      );
    }
  }
  // Diagonals
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [
          board[r][c],
          board[r + 1][c + 1],
          board[r + 2][c + 2],
          board[r + 3][c + 3],
        ],
        botPiece,
        humanPiece
      );
    }
  }
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [
          board[r][c],
          board[r - 1][c + 1],
          board[r - 2][c + 2],
          board[r - 3][c + 3],
        ],
        botPiece,
        humanPiece
      );
    }
  }

  return score;
}

function getValidCols(board: Cell[][]): number[] {
  const order = [3, 2, 4, 1, 5, 0, 6];
  return order.filter((c) => board[0][c] === 0);
}

function minimax(
  board: Cell[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean
): { col: number; score: number } {
  const validCols = getValidCols(board);
  const botWin = findWinningCells(board, 2);
  const humanWin = findWinningCells(board, 1);

  if (botWin) return { col: -1, score: 100000 + depth };
  if (humanWin) return { col: -1, score: -100000 - depth };
  if (validCols.length === 0) return { col: -1, score: 0 };
  if (depth === 0) return { col: -1, score: scoreBoard(board, 2) };

  if (maximizing) {
    let bestScore = -Infinity;
    let bestCol = validCols[0];
    for (const col of validCols) {
      const row = getDropRow(board, col);
      board[row][col] = 2;
      const result = minimax(board, depth - 1, alpha, beta, false);
      board[row][col] = 0;
      if (result.score > bestScore) {
        bestScore = result.score;
        bestCol = col;
      }
      alpha = Math.max(alpha, bestScore);
      if (alpha >= beta) break;
    }
    return { col: bestCol, score: bestScore };
  } else {
    let bestScore = Infinity;
    let bestCol = validCols[0];
    for (const col of validCols) {
      const row = getDropRow(board, col);
      board[row][col] = 1;
      const result = minimax(board, depth - 1, alpha, beta, true);
      board[row][col] = 0;
      if (result.score < bestScore) {
        bestScore = result.score;
        bestCol = col;
      }
      beta = Math.min(beta, bestScore);
      if (alpha >= beta) break;
    }
    return { col: bestCol, score: bestScore };
  }
}

function chooseBotColumn(board: Cell[][], difficulty: BotDifficulty): number {
  const validCols = getValidCols(board);
  if (validCols.length === 0) return -1;

  if (difficulty === 'easy') {
    if (Math.random() < 0.55) {
      return validCols[Math.floor(Math.random() * validCols.length)];
    }
    const clone = board.map((r) => [...r]);
    return minimax(clone, 2, -Infinity, Infinity, true).col;
  }

  const depth = difficulty === 'medium' ? 3 : 5;
  const clone = board.map((r) => [...r]);
  return minimax(clone, depth, -Infinity, Infinity, true).col;
}

export const ConnectFourGame: React.FC<ConnectFourGameProps> = ({
  winsCount,
  onRecordWin,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<MatchMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');

  const [board, setBoard] = useState<Cell[][]>(() => createBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [winner, setWinner] = useState<0 | 1 | 2 | 'draw'>(0);
  const [winningLine, setWinningLine] = useState<Array<[number, number]>>([]);
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [sessionScore, setSessionScore] = useState({ p1: 0, p2: 0 });
  const [lastDrop, setLastDrop] = useState<[number, number] | null>(null);

  const botTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
      }
    };
  }, []);

  const startNewRound = () => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    setBoard(createBoard());
    setTurn(1);
    setWinner(0);
    setWinningLine([]);
    setBotThinking(false);
    setLastDrop(null);
    setGameState('PLAYING');
  };

  const applyMove = (
    currentBoard: Cell[][],
    col: number,
    player: 1 | 2
  ): {
    nextBoard: Cell[][];
    row: number;
    won: Array<[number, number]> | null;
    draw: boolean;
  } | null => {
    const row = getDropRow(currentBoard, col);
    if (row === -1) return null;

    const nextBoard = currentBoard.map((r) => [...r]);
    nextBoard[row][col] = player;

    const won = findWinningCells(nextBoard, player);
    const draw = !won && isBoardFull(nextBoard);
    return { nextBoard, row, won, draw };
  };

  const handleColumnClick = (col: number) => {
    if (gameState !== 'PLAYING' || botThinking || winner !== 0) return;
    if (mode === 'bot' && turn !== 1) return;

    const outcome = applyMove(board, col, turn);
    if (!outcome) return;

    soundFx.drop();
    setBoard(outcome.nextBoard);
    setLastDrop([outcome.row, col]);

    if (outcome.won) {
      setWinner(turn);
      setWinningLine(outcome.won);
      setGameState('GAME_OVER');
      setSessionScore((prev) => ({
        p1: turn === 1 ? prev.p1 + 1 : prev.p1,
        p2: turn === 2 ? prev.p2 + 1 : prev.p2,
      }));
      if (turn === 1) {
        soundFx.win();
        onRecordWin();
      } else {
        soundFx.gameOver();
      }
      return;
    }

    if (outcome.draw) {
      setWinner('draw');
      setGameState('GAME_OVER');
      return;
    }

    const nextPlayer: 1 | 2 = turn === 1 ? 2 : 1;
    setTurn(nextPlayer);

    if (mode === 'bot' && nextPlayer === 2) {
      setBotThinking(true);
      botTimerRef.current = window.setTimeout(() => {
        const botCol = chooseBotColumn(outcome.nextBoard, difficulty);
        const botOutcome = applyMove(outcome.nextBoard, botCol, 2);
        setBotThinking(false);
        if (!botOutcome) return;

        soundFx.drop();
        setBoard(botOutcome.nextBoard);
        setLastDrop([botOutcome.row, botCol]);

        if (botOutcome.won) {
          setWinner(2);
          setWinningLine(botOutcome.won);
          setGameState('GAME_OVER');
          setSessionScore((prev) => ({ ...prev, p2: prev.p2 + 1 }));
          soundFx.gameOver();
        } else if (botOutcome.draw) {
          setWinner('draw');
          setGameState('GAME_OVER');
        } else {
          setTurn(1);
        }
      }, 520);
    }
  };

  const isWinningCell = (r: number, c: number) =>
    winningLine.some(([wr, wc]) => wr === r && wc === c);

  const p2Label = mode === 'bot' ? 'Bot IA' : 'Jugador 2';

  return (
    <div className="max-w-[1000px] mx-auto space-y-6">
      {/* HUD Header */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#00FF66]">
            Conecta 4 Táctico
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>{mode === 'bot' ? `vs IA (${difficulty})` : 'Duelo local 2P'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Victorias totales: {winsCount}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#00FF66] font-bold">
              Tú: {sessionScore.p1}
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#FF2E93] font-bold">
              {p2Label}: {sessionScore.p2}
            </span>
          </div>

          {gameState !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={startNewRound}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                Alinea cuatro fichas antes que tu rival
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Elige una columna para dejar caer tu ficha verde neón. Conecta
                cuatro en horizontal, vertical o diagonal para ganar la partida.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium text-[#80b991] mb-2">
                  Modo de juego
                </div>
                <div className="inline-flex p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
                  <button
                    type="button"
                    onClick={() => setMode('bot')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'bot'
                        ? 'bg-[#00FF66] text-[#031207]'
                        : 'text-[#a7e9ba] hover:text-white'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Contra Bot IA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('local')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'local'
                        ? 'bg-[#00FF66] text-[#031207]'
                        : 'text-[#a7e9ba] hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>2 Jugadores Local</span>
                  </button>
                </div>
              </div>

              {mode === 'bot' && (
                <div>
                  <div className="text-xs font-medium text-[#80b991] mb-2">
                    Nivel del Bot
                  </div>
                  <div className="inline-flex p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
                    {(
                      [
                        { id: 'easy', label: 'Fácil' },
                        { id: 'medium', label: 'Normal' },
                        { id: 'hard', label: 'Difícil' },
                      ] as const
                    ).map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setDifficulty(lvl.id)}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          difficulty === lvl.id
                            ? 'bg-[#00F0FF] text-[#031207]'
                            : 'text-[#80b991] hover:text-[#e2fbe8]'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startNewRound}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                src="/src/assets/images/cover_connect_four_1796338988635.jpg"
                alt="Tablero táctico de Conecta 4"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-5 sm:p-8 flex flex-col items-center">
          {/* Turn / Result Banner */}
          <div className="w-full max-w-[520px] mb-5 flex items-center justify-between gap-4 px-4 py-2.5 bg-[#030704] border border-[#166534] rounded-lg">
            {winner === 0 ? (
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <span
                  className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                    turn === 1 ? 'bg-[#00FF66]' : 'bg-[#FF2E93]'
                  }`}
                />
                <span className="text-[#e2fbe8]">
                  {botThinking
                    ? 'Bot IA está pensando...'
                    : turn === 1
                    ? 'Turno: Jugador 1 (Verde Neón)'
                    : `Turno: ${p2Label} (Magenta)`}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-sm font-bold text-[#e2fbe8]">
                <Trophy className="w-4 h-4 text-[#FFD600] shrink-0" />
                <span>
                  {winner === 'draw'
                    ? 'Empate — Tablero completo'
                    : winner === 1
                    ? '¡Victoria de Jugador 1!'
                    : `¡Victoria de ${p2Label}!`}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="text-xs text-[#00F0FF] hover:text-[#00FF66] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cambiar modo
            </button>
          </div>

          {/* 7x6 Interactive Board */}
          <div
            className="w-full max-w-[520px] bg-[#061109] border border-[#16A34A] rounded-2xl p-3 sm:p-4 select-none"
            onMouseLeave={() => setHoveredCol(null)}
          >
            {/* Column Hover Indicator */}
            <div className="grid grid-cols-7 gap-2 sm:gap-2.5 mb-2 h-5">
              {Array.from({ length: COLS }).map((_, c) => {
                const canDrop =
                  gameState === 'PLAYING' &&
                  !botThinking &&
                  board[0][c] === 0 &&
                  hoveredCol === c;
                return (
                  <div key={c} className="flex items-center justify-center">
                    {canDrop && (
                      <div
                        className={`w-3.5 h-3.5 rounded-full transition-opacity ${
                          turn === 1 ? 'bg-[#00FF66]' : 'bg-[#FF2E93]'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
              {board.map((rowArr, r) =>
                rowArr.map((cell, c) => {
                  const winCell = isWinningCell(r, c);
                  const isLast =
                    lastDrop && lastDrop[0] === r && lastDrop[1] === c;
                  const colFull = board[0][c] !== 0;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={
                        gameState !== 'PLAYING' || botThinking || colFull
                      }
                      onMouseEnter={() => setHoveredCol(c)}
                      onClick={() => handleColumnClick(c)}
                      aria-label={`Columna ${c + 1}, fila ${r + 1}`}
                      className={`aspect-square w-full min-h-[40px] rounded-full border transition-transform duration-150 flex items-center justify-center cursor-pointer disabled:cursor-default ${
                        cell === 0
                          ? hoveredCol === c && !colFull && gameState === 'PLAYING'
                            ? 'bg-[#0F2916] border-[#00FF66]'
                            : 'bg-[#030704] border-[#14532D]'
                          : cell === 1
                          ? 'bg-[#00FF66] border-[#a7ffc9] shadow-[0_0_12px_rgba(0,255,102,0.5)]'
                          : 'bg-[#FF2E93] border-[#ff99ca] shadow-[0_0_12px_rgba(255,46,147,0.5)]'
                      } ${
                        winCell
                          ? 'ring-3 ring-[#FFD600] scale-105'
                          : isLast
                          ? 'ring-2 ring-white/80'
                          : ''
                      }`}
                    />
                  );
                })
              )}
            </div>
          </div>

          {gameState === 'GAME_OVER' && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startNewRound}
                className="px-5 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Jugar de nuevo
              </button>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="px-4 py-2.5 text-sm font-medium bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors cursor-pointer"
              >
                Otros juegos
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
