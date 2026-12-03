import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
}

interface BreakoutGameProps {
  bestScore: number;
  onUpdateBestScore: (score: number) => void;
  onBackToCatalog: () => void;
}

const CANVAS_W = 720;
const CANVAS_H = 460;
const PADDLE_W = 108;
const PADDLE_H = 14;
const BALL_R = 8;

function buildLevelBricks(level: number): Brick[] {
  const cols = 9;
  const rows = Math.min(6, 4 + level - 1);
  const padX = 28;
  const gap = 8;
  const topOffset = 52;
  const brickW = (CANVAS_W - padX * 2 - gap * (cols - 1)) / cols;
  const brickH = 22;

  const palette = ['#00FF66', '#00F0FF', '#FFD600', '#FF2E93', '#A855F7', '#39FF14'];
  const bricks: Brick[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hp = r === 0 && level >= 2 ? 2 : 1;
      bricks.push({
        x: padX + c * (brickW + gap),
        y: topOffset + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp,
        maxHp: hp,
        color: palette[r % palette.length],
      });
    }
  }
  return bricks;
}

export const BreakoutGame: React.FC<BreakoutGameProps> = ({
  bestScore,
  onUpdateBestScore,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<{
    gameState: GameState;
    paddleX: number;
    ballX: number;
    ballY: number;
    vx: number;
    vy: number;
    bricks: Brick[];
    score: number;
    lives: number;
    level: number;
    combo: number;
    keys: { left: boolean; right: boolean };
  }>({
    gameState: 'TITLE_MENU',
    paddleX: (CANVAS_W - PADDLE_W) / 2,
    ballX: CANVAS_W / 2,
    ballY: CANVAS_H - 54,
    vx: 4.2,
    vy: -4.4,
    bricks: buildLevelBricks(1),
    score: 0,
    lives: 3,
    level: 1,
    combo: 0,
    keys: { left: false, right: false },
  });

  const resetBallOnPaddle = (lvl: number) => {
    const speedBoost = 1 + (lvl - 1) * 0.12;
    const s = stateRef.current;
    s.paddleX = (CANVAS_W - PADDLE_W) / 2;
    s.ballX = CANVAS_W / 2;
    s.ballY = CANVAS_H - 54;
    s.vx = (Math.random() > 0.5 ? 1 : -1) * 4.1 * speedBoost;
    s.vy = -4.5 * speedBoost;
    s.combo = 0;
  };

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.score = 0;
    s.lives = 3;
    s.level = 1;
    s.bricks = buildLevelBricks(1);
    resetBallOnPaddle(1);
    s.gameState = 'PLAYING';
    setScore(0);
    setLives(3);
    setLevel(1);
    setGameState('PLAYING');
    soundFx.move();
  }, []);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.gameState === 'PLAYING') {
      s.gameState = 'PAUSED';
      setGameState('PAUSED');
    } else if (s.gameState === 'PAUSED') {
      s.gameState = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        stateRef.current.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        stateRef.current.keys.right = true;
      } else if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        if (
          stateRef.current.gameState === 'PLAYING' ||
          stateRef.current.gameState === 'PAUSED'
        ) {
          e.preventDefault();
          togglePause();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        stateRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        stateRef.current.keys.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [togglePause]);

  useEffect(() => {
    let rafId = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;

      // Update physics if playing
      if (s.gameState === 'PLAYING') {
        if (s.keys.left) s.paddleX -= 7.5;
        if (s.keys.right) s.paddleX += 7.5;
        s.paddleX = Math.max(10, Math.min(CANVAS_W - PADDLE_W - 10, s.paddleX));

        s.ballX += s.vx;
        s.ballY += s.vy;

        // Walls
        if (s.ballX - BALL_R <= 0) {
          s.ballX = BALL_R;
          s.vx = Math.abs(s.vx);
          soundFx.paddle();
        } else if (s.ballX + BALL_R >= CANVAS_W) {
          s.ballX = CANVAS_W - BALL_R;
          s.vx = -Math.abs(s.vx);
          soundFx.paddle();
        }
        if (s.ballY - BALL_R <= 0) {
          s.ballY = BALL_R;
          s.vy = Math.abs(s.vy);
          soundFx.paddle();
        }

        // Paddle collision
        const paddleY = CANVAS_H - 34;
        if (
          s.vy > 0 &&
          s.ballY + BALL_R >= paddleY &&
          s.ballY - BALL_R <= paddleY + PADDLE_H &&
          s.ballX >= s.paddleX - 4 &&
          s.ballX <= s.paddleX + PADDLE_W + 4
        ) {
          const hitOffset =
            (s.ballX - (s.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
          const speed = Math.hypot(s.vx, s.vy);
          const angle = hitOffset * (Math.PI / 3);
          s.vx = speed * Math.sin(angle);
          s.vy = -Math.abs(speed * Math.cos(angle));
          s.ballY = paddleY - BALL_R;
          s.combo = 0;
          soundFx.paddle();
        }

        // Brick collisions
        for (let i = 0; i < s.bricks.length; i++) {
          const b = s.bricks[i];
          if (b.hp <= 0) continue;

          if (
            s.ballX + BALL_R > b.x &&
            s.ballX - BALL_R < b.x + b.w &&
            s.ballY + BALL_R > b.y &&
            s.ballY - BALL_R < b.y + b.h
          ) {
            const overlapLeft = s.ballX + BALL_R - b.x;
            const overlapRight = b.x + b.w - (s.ballX - BALL_R);
            const overlapTop = s.ballY + BALL_R - b.y;
            const overlapBottom = b.y + b.h - (s.ballY - BALL_R);
            const minOverlapX = Math.min(overlapLeft, overlapRight);
            const minOverlapY = Math.min(overlapTop, overlapBottom);

            if (minOverlapX < minOverlapY) {
              s.vx = -s.vx;
            } else {
              s.vy = -s.vy;
            }

            b.hp -= 1;
            s.combo += 1;
            const points = (b.hp === 0 ? 15 : 10) + Math.min(25, (s.combo - 1) * 5);
            s.score += points;
            setScore(s.score);
            onUpdateBestScore(s.score);
            soundFx.hit();
            break;
          }
        }

        // Check level clear
        const remaining = s.bricks.some((b) => b.hp > 0);
        if (!remaining) {
          if (s.level >= 3) {
            s.gameState = 'VICTORY';
            setGameState('VICTORY');
            soundFx.win();
          } else {
            s.level += 1;
            setLevel(s.level);
            s.bricks = buildLevelBricks(s.level);
            resetBallOnPaddle(s.level);
            soundFx.win();
          }
        }

        // Ball missed bottom
        if (s.ballY - BALL_R > CANVAS_H) {
          s.lives -= 1;
          setLives(s.lives);
          if (s.lives <= 0) {
            s.gameState = 'GAME_OVER';
            setGameState('GAME_OVER');
            soundFx.gameOver();
          } else {
            resetBallOnPaddle(s.level);
            soundFx.gameOver();
          }
        }
      }

      // Render Arena
      ctx.fillStyle = '#030704';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle green matrix grid
      ctx.strokeStyle = 'rgba(0, 255, 102, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < CANVAS_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      for (let gy = 40; gy < CANVAS_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      // Bricks
      for (const b of s.bricks) {
        if (b.hp <= 0) continue;
        ctx.fillStyle = b.color;
        ctx.globalAlpha = b.hp === 2 ? 1 : 0.92;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 4);
        ctx.fill();
        ctx.globalAlpha = 1;

        if (b.maxHp === 2 && b.hp === 2) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Paddle
      const paddleY = CANVAS_H - 34;
      ctx.fillStyle = '#00FF66';
      ctx.beginPath();
      ctx.roundRect(s.paddleX, paddleY, PADDLE_W, PADDLE_H, 7);
      ctx.fill();

      // Ball
      ctx.fillStyle = '#FFD600';
      ctx.beginPath();
      ctx.arc(s.ballX, s.ballY, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [onUpdateBestScore]);

  const handlePointerMove = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || stateRef.current.gameState !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const x = (clientX - rect.left) * scaleX;
    stateRef.current.paddleX = Math.max(
      10,
      Math.min(CANVAS_W - PADDLE_W - 10, x - PADDLE_W / 2)
    );
  };

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#00F0FF]">
            Rompebloques Arcade
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>Nivel {level} de 3</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Récord: {bestScore} pts
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#FFD600] font-bold">
              Puntos: {score}
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#00FF66] font-bold">
              Vidas: {lives}
            </span>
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
              onClick={startGame}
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
                Despeja los 3 niveles sin perder la esfera
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Controla la barra con el ratón, el dedo en pantallas táctiles o
                las flechas del teclado. Encadena rebotes seguidos para sumar
                bonificaciones de combo.
              </p>
            </div>

            <div className="text-xs text-[#80b991] space-y-1 font-mono">
              <div>Controles: Ratón / Táctil o teclas ← → / A D</div>
              <div>Pausa rápida: Barra espaciadora o tecla P</div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Iniciar Arcade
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
                src="/src/assets/images/cover_brick_breaker_1796338989276.jpg"
                alt="Arte arcade de Rompebloques"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative bg-[#08120B] border border-[#166534] rounded-xl p-4 sm:p-5 flex flex-col items-center">
          <div className="relative w-full max-w-[720px] rounded-lg overflow-hidden border border-[#16A34A] bg-[#030704]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onMouseMove={(e) => handlePointerMove(e.clientX)}
              onTouchMove={(e) => {
                if (e.touches[0]) {
                  handlePointerMove(e.touches[0].clientX);
                }
              }}
              className="w-full h-auto block touch-none cursor-crosshair"
            />

            {(gameState === 'PAUSED' ||
              gameState === 'GAME_OVER' ||
              gameState === 'VICTORY') && (
              <div className="absolute inset-0 bg-[#030704]/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
                {gameState === 'PAUSED' ? (
                  <>
                    <h3 className="font-display text-2xl font-bold text-[#00FF66] mb-2">
                      Juego en Pausa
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
                    <Trophy
                      className={`w-10 h-10 mb-3 ${
                        gameState === 'VICTORY'
                          ? 'text-[#00FF66]'
                          : 'text-[#FFD600]'
                      }`}
                    />
                    <h3 className="font-display text-2xl font-bold text-[#e2fbe8]">
                      {gameState === 'VICTORY'
                        ? '¡Todos los niveles superados!'
                        : 'Fin de la Partida'}
                    </h3>
                    <p className="font-mono text-sm tabular-nums text-[#a7e9ba] mt-1.5 mb-6">
                      Puntuación final: {score} pts · Récord: {bestScore} pts
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={startGame}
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
        </div>
      )}
    </div>
  );
};
