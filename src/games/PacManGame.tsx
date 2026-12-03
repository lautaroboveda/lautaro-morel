import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Dir = { x: number; y: number };

interface Ghost {
  x: number;
  y: number;
  dir: Dir;
  color: string;
  homeX: number;
  homeY: number;
}

interface PacManGameProps {
  bestScore: number;
  onUpdateBestScore: (score: number) => void;
  onBackToCatalog: () => void;
}

const MAZE_TEMPLATE = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.###.#.###.####',
  '   #.#.......#.#   ',
  '####.#.## ##.#.####',
  '.......#   #.......',
  '####.#.#####.#.####',
  '   #.#.......#.#   ',
  '####.#.#####.#.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#.....P.....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '###################',
];

const ROWS = MAZE_TEMPLATE.length;
const COLS = MAZE_TEMPLATE[0].length;
const TILE = 28;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;

function parseMaze(): {
  grid: string[][];
  playerStart: { x: number; y: number };
  pelletsTotal: number;
} {
  let playerStart = { x: 9, y: 15 };
  let pelletsTotal = 0;
  const grid = MAZE_TEMPLATE.map((row, r) =>
    row.split('').map((ch, c) => {
      if (ch === 'P') {
        playerStart = { x: c, y: r };
        return ' ';
      }
      if (ch === '.' || ch === 'o') {
        pelletsTotal++;
      }
      return ch;
    })
  );
  return { grid, playerStart, pelletsTotal };
}

function createGhosts(): Ghost[] {
  return [
    { x: 9, y: 7, dir: { x: 1, y: 0 }, color: '#FF2E93', homeX: 9, homeY: 9 },
    { x: 8, y: 9, dir: { x: 0, y: -1 }, color: '#00F0FF', homeX: 8, homeY: 9 },
    { x: 9, y: 9, dir: { x: 0, y: -1 }, color: '#FFD600', homeX: 9, homeY: 9 },
    { x: 10, y: 9, dir: { x: 0, y: -1 }, color: '#FF6B00', homeX: 10, homeY: 9 },
  ];
}

export const PacManGame: React.FC<PacManGameProps> = ({
  bestScore,
  onUpdateBestScore,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const simRef = useRef<{
    grid: string[][];
    pelletsLeft: number;
    px: number;
    py: number;
    dir: Dir;
    nextDir: Dir;
    ghosts: Ghost[];
    frightenedTicks: number;
    ghostCombo: number;
    tickCount: number;
    score: number;
    lives: number;
    level: number;
  }>({
    grid: parseMaze().grid,
    pelletsLeft: parseMaze().pelletsTotal,
    px: 9,
    py: 15,
    dir: { x: 0, y: 0 },
    nextDir: { x: 0, y: 0 },
    ghosts: createGhosts(),
    frightenedTicks: 0,
    ghostCombo: 0,
    tickCount: 0,
    score: 0,
    lives: 3,
    level: 1,
  });

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = simRef.current;

    ctx.fillStyle = '#030704';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Draw maze & pellets
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = s.grid[r][c];
        const x = c * TILE;
        const y = r * TILE;

        if (ch === '#') {
          ctx.fillStyle = '#0B2413';
          ctx.strokeStyle = '#00FF66';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, TILE - 4, TILE - 4, 4);
          ctx.fill();
          ctx.stroke();
        } else if (ch === '.') {
          ctx.fillStyle = '#00F0FF';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'o') {
          const pulse = 5.5 + Math.sin(s.tickCount * 0.4) * 1.4;
          ctx.fillStyle = '#FFD600';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw Ghosts
    for (const g of s.ghosts) {
      const gx = g.x * TILE + TILE / 2;
      const gy = g.y * TILE + TILE / 2;
      const radius = TILE * 0.39;

      const frightened = s.frightenedTicks > 0;
      const flicker =
        frightened && s.frightenedTicks < 14 && s.frightenedTicks % 2 === 0;
      ctx.fillStyle = frightened ? (flicker ? '#e2fbe8' : '#2563eb') : g.color;

      ctx.beginPath();
      ctx.arc(gx, gy - 2, radius, Math.PI, 0);
      ctx.lineTo(gx + radius, gy + radius);
      ctx.lineTo(gx + radius * 0.33, gy + radius * 0.65);
      ctx.lineTo(gx, gy + radius);
      ctx.lineTo(gx - radius * 0.33, gy + radius * 0.65);
      ctx.lineTo(gx - radius, gy + radius);
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx - 4, gy - 3, 2.6, 0, Math.PI * 2);
      ctx.arc(gx + 4, gy - 3, 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#030704';
      ctx.beginPath();
      ctx.arc(gx - 4 + g.dir.x * 1.2, gy - 3 + g.dir.y * 1.2, 1.3, 0, Math.PI * 2);
      ctx.arc(gx + 4 + g.dir.x * 1.2, gy - 3 + g.dir.y * 1.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Player (Cyber-Pac)
    const cx = s.px * TILE + TILE / 2;
    const cy = s.py * TILE + TILE / 2;
    const pr = TILE * 0.4;
    let angle = 0;
    if (s.dir.x === -1) angle = Math.PI;
    else if (s.dir.y === -1) angle = -Math.PI / 2;
    else if (s.dir.y === 1) angle = Math.PI / 2;

    const mouthOpen =
      s.dir.x === 0 && s.dir.y === 0
        ? 0.28
        : 0.14 + Math.abs(Math.sin(s.tickCount * 0.6)) * 0.36;

    ctx.fillStyle = '#FFD600';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, pr, angle + mouthOpen, angle + Math.PI * 2 - mouthOpen);
    ctx.closePath();
    ctx.fill();
  }, []);

  const resetPositions = () => {
    const s = simRef.current;
    s.px = 9;
    s.py = 15;
    s.dir = { x: 0, y: 0 };
    s.nextDir = { x: 0, y: 0 };
    s.ghosts = createGhosts();
    s.frightenedTicks = 0;
  };

  const startNewGame = useCallback(() => {
    const parsed = parseMaze();
    simRef.current = {
      grid: parsed.grid,
      pelletsLeft: parsed.pelletsTotal,
      px: parsed.playerStart.x,
      py: parsed.playerStart.y,
      dir: { x: 0, y: 0 },
      nextDir: { x: 0, y: 0 },
      ghosts: createGhosts(),
      frightenedTicks: 0,
      ghostCombo: 0,
      tickCount: 0,
      score: 0,
      lives: 3,
      level: 1,
    };
    setScore(0);
    setLives(3);
    setLevel(1);
    setGameState('PLAYING');
    soundFx.move();
  }, []);

  const queueDir = useCallback((dx: number, dy: number) => {
    simRef.current.nextDir = { x: dx, y: dy };
  }, []);

  const togglePause = useCallback(() => {
    setGameState((prev) =>
      prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev
    );
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;

      if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (gameState !== 'PLAYING') return;

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        queueDir(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        queueDir(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        queueDir(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        queueDir(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, queueDir, togglePause]);

  useEffect(() => {
    drawFrame();
  }, [drawFrame, gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const canWalk = (grid: string[][], x: number, y: number) => {
      if (y === 9 && (x < 0 || x >= COLS)) return true; // tunnel wrap
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return false;
      return grid[y][x] !== '#';
    };

    const wrapX = (x: number) => (x + COLS) % COLS;

    const handleGhostCollision = (): boolean => {
      const s = simRef.current;
      for (const g of s.ghosts) {
        if (g.x === s.px && g.y === s.py) {
          if (s.frightenedTicks > 0) {
            s.ghostCombo += 1;
            const bonus = 200 * s.ghostCombo;
            s.score += bonus;
            setScore(s.score);
            onUpdateBestScore(s.score);
            g.x = g.homeX;
            g.y = g.homeY;
            soundFx.win();
          } else {
            s.lives -= 1;
            setLives(s.lives);
            soundFx.gameOver();
            if (s.lives <= 0) {
              setGameState('GAME_OVER');
              return true;
            }
            resetPositions();
            return true;
          }
        }
      }
      return false;
    };

    const tick = () => {
      const s = simRef.current;
      s.tickCount += 1;

      if (s.frightenedTicks > 0) {
        s.frightenedTicks -= 1;
      }

      // Move Player
      if (
        (s.nextDir.x !== 0 || s.nextDir.y !== 0) &&
        canWalk(s.grid, s.px + s.nextDir.x, s.py + s.nextDir.y)
      ) {
        s.dir = s.nextDir;
      }

      if (
        (s.dir.x !== 0 || s.dir.y !== 0) &&
        canWalk(s.grid, s.px + s.dir.x, s.py + s.dir.y)
      ) {
        s.px = wrapX(s.px + s.dir.x);
        s.py = s.py + s.dir.y;

        const cell = s.grid[s.py][s.px];
        if (cell === '.' || cell === 'o') {
          s.grid[s.py][s.px] = ' ';
          s.pelletsLeft -= 1;
          if (cell === 'o') {
            s.score += 50;
            s.frightenedTicks = 42;
            s.ghostCombo = 0;
            soundFx.merge(5);
          } else {
            s.score += 10;
            soundFx.reveal();
          }
          setScore(s.score);
          onUpdateBestScore(s.score);

          if (s.pelletsLeft <= 0) {
            s.level += 1;
            setLevel(s.level);
            const nextMaze = parseMaze();
            s.grid = nextMaze.grid;
            s.pelletsLeft = nextMaze.pelletsTotal;
            resetPositions();
            soundFx.win();
            drawFrame();
            return;
          }
        }
      }

      if (handleGhostCollision()) {
        drawFrame();
        return;
      }

      // Move Ghosts (skip every 2nd tick when frightened so player can catch them)
      const moveGhostsThisTick =
        s.frightenedTicks <= 0 || s.tickCount % 2 === 0;

      if (moveGhostsThisTick) {
        const dirs: Dir[] = [
          { x: 1, y: 0 },
          { x: -1, y: 0 },
          { x: 0, y: 1 },
          { x: 0, y: -1 },
        ];

        for (let i = 0; i < s.ghosts.length; i++) {
          const g = s.ghosts[i];
          const options = dirs.filter((d) =>
            canWalk(s.grid, g.x + d.x, g.y + d.y)
          );
          if (options.length === 0) continue;

          const nonReverse = options.filter(
            (d) => !(d.x === -g.dir.x && d.y === -g.dir.y)
          );
          const choices = nonReverse.length > 0 ? nonReverse : options;

          let chosen = choices[0];
          if (s.frightenedTicks > 0) {
            // Flee away from player
            chosen = choices.reduce((best, d) => {
              const distBest = Math.hypot(
                g.x + best.x - s.px,
                g.y + best.y - s.py
              );
              const distCand = Math.hypot(g.x + d.x - s.px, g.y + d.y - s.py);
              return distCand > distBest ? d : best;
            }, choices[0]);
          } else if (Math.random() < 0.72) {
            // Chase player with slight personality offset
            const targetX = s.px + (i === 1 ? s.dir.x * 3 : 0);
            const targetY = s.py + (i === 2 ? s.dir.y * 3 : 0);
            chosen = choices.reduce((best, d) => {
              const distBest = Math.hypot(
                g.x + best.x - targetX,
                g.y + best.y - targetY
              );
              const distCand = Math.hypot(
                g.x + d.x - targetX,
                g.y + d.y - targetY
              );
              return distCand < distBest ? d : best;
            }, choices[0]);
          } else {
            chosen = choices[Math.floor(Math.random() * choices.length)];
          }

          g.dir = chosen;
          g.x = wrapX(g.x + chosen.x);
          g.y = g.y + chosen.y;
        }
      }

      handleGhostCollision();
      drawFrame();
    };

    const tickMs = Math.max(105, 165 - (level - 1) * 12);
    const id = window.setInterval(tick, tickMs);
    return () => window.clearInterval(id);
  }, [drawFrame, gameState, level, onUpdateBestScore]);

  return (
    <div className="max-w-[920px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#FFD600]">
            Cyber-Pac
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>Nivel {level}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#00FF66]">
              Récord: {bestScore} pts
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#FFD600] font-bold">Puntos: {score}</span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#FF2E93] font-bold">Vidas: {lives}</span>
          </div>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {gameState === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5 text-[#00FF66]" />
                  <span>Reanudar</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#FFD600]" />
                  <span>Pausar</span>
                </>
              )}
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
                Devora cada nodo de energía del laberinto neón
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Esquiva a los 4 drones centinelas por los pasillos y túneles
                laterales. Come las esferas doradas de sobrecarga para volver
                vulnerables a los centinelas y sumar combos.
              </p>
            </div>

            <div className="text-xs text-[#80b991] space-y-1 font-mono">
              <div>Controles: Flechas / WASD / Deslizar / Cruceta táctil</div>
              <div>Pausa: Barra espaciadora o tecla P</div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startNewGame}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Entrar al Laberinto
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
                src="/src/assets/images/cover_cyber_pacman_1796340427793.jpg"
                alt="Cyber-Pac Laberinto Neón"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-4 sm:p-6 flex flex-col items-center">
          <div
            className="relative w-full max-w-[532px] aspect-square rounded-xl overflow-hidden border border-[#16A34A] bg-[#030704] touch-none"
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
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
              if (Math.abs(dx) > Math.abs(dy)) {
                queueDir(dx > 0 ? 1 : -1, 0);
              } else {
                queueDir(0, dy > 0 ? 1 : -1);
              }
            }}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="w-full h-full block"
            />

            {(gameState === 'PAUSED' || gameState === 'GAME_OVER') && (
              <div className="absolute inset-0 bg-[#030704]/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
                {gameState === 'PAUSED' ? (
                  <>
                    <h3 className="font-display text-2xl font-bold text-[#00FF66] mb-2">
                      Juego en Pausa
                    </h3>
                    <button
                      type="button"
                      onClick={togglePause}
                      className="mt-3 px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                    >
                      Reanudar
                    </button>
                  </>
                ) : (
                  <>
                    <Trophy className="w-10 h-10 mb-3 text-[#FFD600]" />
                    <h3 className="font-display text-2xl font-bold text-[#e2fbe8]">
                      Fin de la Partida
                    </h3>
                    <p className="font-mono text-sm tabular-nums text-[#a7e9ba] mt-1.5 mb-6">
                      Puntuación final: {score} pts · Récord: {bestScore} pts
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={startNewGame}
                        className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                      >
                        Jugar de nuevo
                      </button>
                      <button
                        type="button"
                        onClick={onBackToCatalog}
                        className="px-4 py-2.5 text-sm font-medium bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
                      >
                        Otros juegos
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Tactile D-Pad */}
          <div className="mt-5 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => queueDir(0, -1)}
              aria-label="Subir"
              className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => queueDir(-1, 0)}
                aria-label="Izquierda"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => queueDir(0, 1)}
                aria-label="Bajar"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => queueDir(1, 0)}
                aria-label="Derecha"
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
