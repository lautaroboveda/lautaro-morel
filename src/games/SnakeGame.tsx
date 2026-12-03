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
type SpeedTier = 'normal' | 'turbo' | 'overclock';
type WallMode = 'solid' | 'portal';
type Point = { x: number; y: number };

interface SnakeGameProps {
  bestScore: number;
  onUpdateBestScore: (score: number) => void;
  onBackToCatalog: () => void;
}

const GRID = 20;
const CELL = 24;
const CANVAS_SIZE = GRID * CELL;

const SPEED_MS: Record<SpeedTier, number> = {
  normal: 130,
  turbo: 95,
  overclock: 68,
};

function spawnPoint(occupied: Point[]): Point {
  const free: Point[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!occupied.some((p) => p.x === x && p.y === y)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export const SnakeGame: React.FC<SnakeGameProps> = ({
  bestScore,
  onUpdateBestScore,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [speedTier, setSpeedTier] = useState<SpeedTier>('normal');
  const [wallMode, setWallMode] = useState<WallMode>('solid');
  const [score, setScore] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const simRef = useRef<{
    snake: Point[];
    dir: Point;
    nextDir: Point;
    food: Point;
    bonus: (Point & { ttl: number }) | null;
    score: number;
    foodsEaten: number;
  }>({
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 15, y: 10 },
    bonus: null,
    score: 0,
    foodsEaten: 0,
  });

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = simRef.current;

    ctx.fillStyle = '#030704';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Subtle green matrix lines
    ctx.strokeStyle = 'rgba(0, 255, 102, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
      const pos = i * CELL;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, CANVAS_SIZE);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(CANVAS_SIZE, pos);
      ctx.stroke();
    }

    // Food node (Cyber Cyan)
    ctx.fillStyle = '#00F0FF';
    ctx.beginPath();
    ctx.roundRect(
      s.food.x * CELL + 4,
      s.food.y * CELL + 4,
      CELL - 8,
      CELL - 8,
      4
    );
    ctx.fill();

    // Bonus packet (Laser Amber)
    if (s.bonus) {
      ctx.fillStyle = '#FFD600';
      ctx.beginPath();
      ctx.arc(
        s.bonus.x * CELL + CELL / 2,
        s.bonus.y * CELL + CELL / 2,
        CELL / 2 - 4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Snake segments
    for (let i = s.snake.length - 1; i >= 0; i--) {
      const seg = s.snake[i];
      const isHead = i === 0;
      ctx.fillStyle = isHead ? '#00FF66' : i % 2 === 0 ? '#16A34A' : '#22C55E';
      ctx.beginPath();
      ctx.roundRect(
        seg.x * CELL + 2,
        seg.y * CELL + 2,
        CELL - 4,
        CELL - 4,
        isHead ? 6 : 4
      );
      ctx.fill();
    }
  }, []);

  const startNewGame = useCallback(() => {
    const initialSnake: Point[] = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    simRef.current = {
      snake: initialSnake,
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: spawnPoint(initialSnake),
      bonus: null,
      score: 0,
      foodsEaten: 0,
    };
    setScore(0);
    setGameState('PLAYING');
    soundFx.move();
  }, []);

  const queueDirection = useCallback((dx: number, dy: number) => {
    const cur = simRef.current.dir;
    if (cur.x + dx === 0 && cur.y + dy === 0) return;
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
        queueDirection(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        queueDirection(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        queueDirection(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        queueDirection(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, queueDirection, togglePause]);

  useEffect(() => {
    drawFrame();
  }, [drawFrame, gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const tick = () => {
      const s = simRef.current;
      s.dir = s.nextDir;

      let nx = s.snake[0].x + s.dir.x;
      let ny = s.snake[0].y + s.dir.y;

      if (wallMode === 'portal') {
        nx = (nx + GRID) % GRID;
        ny = (ny + GRID) % GRID;
      } else if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) {
        setGameState('GAME_OVER');
        soundFx.gameOver();
        return;
      }

      const willEatFood = nx === s.food.x && ny === s.food.y;
      const bodyToCheck = willEatFood
        ? s.snake
        : s.snake.slice(0, s.snake.length - 1);

      if (bodyToCheck.some((p) => p.x === nx && p.y === ny)) {
        setGameState('GAME_OVER');
        soundFx.gameOver();
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...s.snake];
      if (!willEatFood) {
        nextSnake.pop();
      } else {
        s.foodsEaten += 1;
        s.score += speedTier === 'overclock' ? 15 : speedTier === 'turbo' ? 12 : 10;
        s.food = spawnPoint(nextSnake);
        soundFx.merge(Math.min(10, s.foodsEaten));

        if (s.foodsEaten % 5 === 0 && !s.bonus) {
          const bonusSpot = spawnPoint([...nextSnake, s.food]);
          s.bonus = { ...bonusSpot, ttl: 42 };
        }
      }

      if (s.bonus) {
        if (nx === s.bonus.x && ny === s.bonus.y) {
          s.score += 35;
          s.bonus = null;
          soundFx.win();
        } else {
          s.bonus.ttl -= 1;
          if (s.bonus.ttl <= 0) {
            s.bonus = null;
          }
        }
      }

      s.snake = nextSnake;
      setScore(s.score);
      onUpdateBestScore(s.score);
      drawFrame();
    };

    const intervalId = window.setInterval(tick, SPEED_MS[speedTier]);
    return () => window.clearInterval(intervalId);
  }, [drawFrame, gameState, onUpdateBestScore, speedTier, wallMode]);

  return (
    <div className="max-w-[920px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#00FF66]">
            Snake Cyber-Grid
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>
              {speedTier === 'normal'
                ? 'Velocidad estándar'
                : speedTier === 'turbo'
                ? 'Modo Turbo'
                : 'Modo Overclock'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{wallMode === 'solid' ? 'Muros sólidos' : 'Portal infinito'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Récord: {bestScore} pts
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#00FF66] font-bold">Puntos: {score}</span>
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
                Captura nodos de datos en la red neón
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Recolecta los nodos cian y paquetes dorados de bonificación sin
                chocar contra tu propio cuerpo. Controla la dirección con WASD,
                las flechas o deslizando el dedo.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium text-[#80b991] mb-2">
                  Velocidad del sistema
                </div>
                <div className="inline-flex p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
                  {(
                    [
                      { id: 'normal', label: 'Estándar' },
                      { id: 'turbo', label: 'Turbo' },
                      { id: 'overclock', label: 'Overclock' },
                    ] as const
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSpeedTier(sp.id)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        speedTier === sp.id
                          ? 'bg-[#00FF66] text-[#031207]'
                          : 'text-[#a7e9ba] hover:text-white'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#80b991] mb-2">
                  Bordes de la matriz
                </div>
                <div className="inline-flex p-1 bg-[#030704] border border-[#166534] rounded-lg gap-1">
                  <button
                    type="button"
                    onClick={() => setWallMode('solid')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      wallMode === 'solid'
                        ? 'bg-[#00F0FF] text-[#031207]'
                        : 'text-[#80b991] hover:text-white'
                    }`}
                  >
                    Muros sólidos
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallMode('portal')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      wallMode === 'portal'
                        ? 'bg-[#00F0FF] text-[#031207]'
                        : 'text-[#80b991] hover:text-white'
                    }`}
                  >
                    Portal infinito
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startNewGame}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Iniciar Serpiente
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
                src="/src/assets/images/cover_snake_cyber_1796340114171.jpg"
                alt="Snake Cyber-Grid"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-4 sm:p-6 flex flex-col items-center">
          <div
            className="relative w-full max-w-[480px] aspect-square rounded-xl overflow-hidden border border-[#16A34A] bg-[#030704] touch-none"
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
                queueDirection(dx > 0 ? 1 : -1, 0);
              } else {
                queueDirection(0, dy > 0 ? 1 : -1);
              }
            }}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              className="w-full h-full block"
            />

            {(gameState === 'PAUSED' || gameState === 'GAME_OVER') && (
              <div className="absolute inset-0 bg-[#030704]/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
                {gameState === 'PAUSED' ? (
                  <>
                    <h3 className="font-display text-2xl font-bold text-[#00FF66] mb-2">
                      Sistema Pausado
                    </h3>
                    <p className="text-sm text-[#a7e9ba] mb-5">
                      Pulsa reanudar o la barra espaciadora para continuar.
                    </p>
                    <button
                      type="button"
                      onClick={togglePause}
                      className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                    >
                      Reanudar
                    </button>
                  </>
                ) : (
                  <>
                    <Trophy className="w-10 h-10 mb-3 text-[#FFD600]" />
                    <h3 className="font-display text-2xl font-bold text-[#e2fbe8]">
                      Conexión Interrumpida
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
              onClick={() => queueDirection(0, -1)}
              aria-label="Subir"
              className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => queueDirection(-1, 0)}
                aria-label="Izquierda"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection(0, 1)}
                aria-label="Bajar"
                className="w-11 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] hover:bg-[#0D2113] text-[#00FF66] flex items-center justify-center cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection(1, 0)}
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
