import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Heart,
  Infinity as InfinityIcon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type GameState =
  | 'TITLE_MENU'
  | 'STORY_SCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'CHAPTER_CLEAR'
  | 'EPILOGUE'
  | 'BUSTED';

type PlayMode = 'story' | 'endless';
type ObstacleKind = 'barricade' | 'spikes' | 'drone' | 'laser';

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  passed: boolean;
}

interface Collectible {
  id: number;
  kind: 'shard' | 'boost';
  x: number;
  y: number;
  collected: boolean;
}

interface ChapterStory {
  number: number;
  title: string;
  location: string;
  targetMeters: number;
  baseSpeed: number;
  introQuote: string;
  narratorText: string;
  clearText: string;
}

const CHAPTERS: ChapterStory[] = [
  {
    number: 1,
    title: 'Capítulo 1: Distrito Neón',
    location: 'Callejón Norte · 01:14 AM',
    targetMeters: 480,
    baseSpeed: 5.5,
    introQuote:
      '«Si atrapan la mochila, borrarán todo lo que descubrimos sobre Nexus.»',
    narratorText:
      'Kael se ajusta su capucha verde neón bajo la lluvia. Acaba de copiar los archivos secretos de vigilancia, pero las sirenas de la Unidad Cero ya resuenan detrás de él. Salta las barricadas policiales y deslízate bajo los drones.',
    clearText:
      'Kael logra cruzar la compuerta de mantenimiento justo cuando dos patrullas bloquean la avenida principal. Aún escucha las radios policiales arriba, pero acaba de ganar ventaja hacia el subsuelo.',
  },
  {
    number: 2,
    title: 'Capítulo 2: Túneles del Metro',
    location: 'Línea Abandonada 4 · 01:42 AM',
    targetMeters: 680,
    baseSpeed: 6.4,
    introQuote:
      '«Las cámaras térmicas cubren los andenes... no puedo detenerme ni un segundo.»',
    narratorText:
      'En las vías oscuras del metro, la policía desplegó drones con reflectores y barreras láser bajas. Usa el doble salto y el deslizamiento rápido para mantener tu distancia frente a la patrulla.',
    clearText:
      'Con el último impulso, Kael alcanza el elevador de carga que sube directo hacia la azotea de la Torre Central. Solo queda un último tramo para transmitir los datos.',
  },
  {
    number: 3,
    title: 'Capítulo 3: Torre Central',
    location: 'Avenida y Azotea · 02:05 AM',
    targetMeters: 860,
    baseSpeed: 7.2,
    introQuote:
      '«Cien metros más hasta la antena de subida. Todo o nada.»',
    narratorText:
      'Toda la división policial persigue la señal de Kael hacia la azotea. Esquiva los cercos finales, recoge fragmentos para acelerar la carga y llega al punto de extracción.',
    clearText:
      'Desde lo alto de la Torre Central, Kael conecta el disco encriptado a la antena principal. En segundos, la verdad llega a toda la ciudad mientras él salta hacia el tejado vecino y desaparece en la noche.',
  },
];

interface HoodieEscapeGameProps {
  bestMeters: number;
  chaptersCleared: number;
  onUpdateProgress: (meters: number, clearedCount: number) => void;
  onBackToCatalog: () => void;
}

const CANVAS_W = 820;
const CANVAS_H = 380;
const GROUND_Y = 316;

export const HoodieEscapeGame: React.FC<HoodieEscapeGameProps> = ({
  bestMeters,
  chaptersCleared,
  onUpdateProgress,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<PlayMode>('story');
  const [chapterIndex, setChapterIndex] = useState(0);
  const [hud, setHud] = useState({
    meters: 0,
    shards: 0,
    hearts: 3,
    policeGap: 100,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<{
    state: GameState;
    mode: PlayMode;
    chapterIdx: number;
    playerY: number;
    vy: number;
    jumpsUsed: number;
    slideTicks: number;
    invulnTicks: number;
    boostTicks: number;
    hearts: number;
    policeGap: number; // 0 = caught, 100 = safe lead
    meters: number;
    shards: number;
    speed: number;
    frame: number;
    nextId: number;
    spawnCooldown: number;
    obstacles: Obstacle[];
    collectibles: Collectible[];
    rain: Array<{ x: number; y: number; len: number }>;
  }>({
    state: 'TITLE_MENU',
    mode: 'story',
    chapterIdx: 0,
    playerY: GROUND_Y,
    vy: 0,
    jumpsUsed: 0,
    slideTicks: 0,
    invulnTicks: 0,
    boostTicks: 0,
    hearts: 3,
    policeGap: 100,
    meters: 0,
    shards: 0,
    speed: 5.5,
    frame: 0,
    nextId: 1,
    spawnCooldown: 45,
    obstacles: [],
    collectibles: [],
    rain: Array.from({ length: 42 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      len: 10 + Math.random() * 14,
    })),
  });

  const startRun = useCallback((targetMode: PlayMode, targetChapterIdx: number) => {
    const ch = CHAPTERS[targetChapterIdx] ?? CHAPTERS[0];
    const s = simRef.current;
    s.mode = targetMode;
    s.chapterIdx = targetChapterIdx;
    s.playerY = GROUND_Y;
    s.vy = 0;
    s.jumpsUsed = 0;
    s.slideTicks = 0;
    s.invulnTicks = 0;
    s.boostTicks = 0;
    s.hearts = 3;
    s.policeGap = 92;
    s.meters = 0;
    s.shards = 0;
    s.speed = targetMode === 'story' ? ch.baseSpeed : 5.8;
    s.frame = 0;
    s.spawnCooldown = 48;
    s.obstacles = [];
    s.collectibles = [];
    s.state = 'PLAYING';

    setMode(targetMode);
    setChapterIndex(targetChapterIdx);
    setHud({ meters: 0, shards: 0, hearts: 3, policeGap: 92 });
    setGameState('PLAYING');
    soundFx.move();
  }, []);

  const openStoryChapter = (idx: number) => {
    setMode('story');
    setChapterIndex(idx);
    simRef.current.mode = 'story';
    simRef.current.chapterIdx = idx;
    simRef.current.state = 'STORY_SCENE';
    setGameState('STORY_SCENE');
  };

  const triggerJump = useCallback(() => {
    const s = simRef.current;
    if (s.state !== 'PLAYING') return;
    if (s.jumpsUsed < 2) {
      s.vy = s.jumpsUsed === 0 ? -12.6 : -11.0;
      s.jumpsUsed += 1;
      s.slideTicks = 0;
      soundFx.move();
    }
  }, []);

  const triggerSlide = useCallback(() => {
    const s = simRef.current;
    if (s.state !== 'PLAYING') return;
    if (s.playerY >= GROUND_Y - 2) {
      s.slideTicks = 30;
      soundFx.paddle();
    } else if (s.vy < 8) {
      // Fast drop in mid-air
      s.vy = 10;
      s.slideTicks = 22;
    }
  }, []);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      const next =
        prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev;
      simRef.current.state = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        simRef.current.state !== 'PLAYING' &&
        simRef.current.state !== 'PAUSED'
      ) {
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePause();
        return;
      }

      if (simRef.current.state !== 'PLAYING') return;

      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerJump();
      } else if (
        e.key === 'ArrowDown' ||
        e.key === 's' ||
        e.key === 'S' ||
        e.key === 'Shift'
      ) {
        e.preventDefault();
        triggerSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePause, triggerJump, triggerSlide]);

  useEffect(() => {
    let rafId = 0;

    const step = () => {
      const s = simRef.current;

      if (s.state === 'PLAYING') {
        s.frame += 1;
        const ch = CHAPTERS[s.chapterIdx] ?? CHAPTERS[0];

        if (s.invulnTicks > 0) s.invulnTicks -= 1;
        if (s.boostTicks > 0) s.boostTicks -= 1;
        if (s.slideTicks > 0) s.slideTicks -= 1;

        // Speed progression
        const targetSpeed =
          (s.mode === 'story'
            ? ch.baseSpeed
            : 5.8 + Math.min(3.8, s.meters / 360)) +
          (s.boostTicks > 0 ? 2.4 : 0);
        s.speed += (targetSpeed - s.speed) * 0.08;

        // Distance & passive police recovery when running cleanly
        s.meters += s.speed * 0.14;
        if (s.boostTicks > 0) {
          s.policeGap = Math.min(100, s.policeGap + 0.35);
        } else {
          s.policeGap = Math.min(100, s.policeGap + 0.025);
        }

        // Player jump physics
        s.playerY += s.vy;
        s.vy += 0.68;
        if (s.playerY >= GROUND_Y) {
          s.playerY = GROUND_Y;
          s.vy = 0;
          s.jumpsUsed = 0;
        }

        // Spawn obstacles & data shards
        s.spawnCooldown -= 1;
        if (s.spawnCooldown <= 0) {
          const id = s.nextId++;
          const roll = Math.random();
          let kind: ObstacleKind = 'barricade';
          if (s.chapterIdx === 0 && s.mode === 'story') {
            kind = roll < 0.48 ? 'barricade' : roll < 0.78 ? 'spikes' : 'drone';
          } else {
            kind =
              roll < 0.32
                ? 'barricade'
                : roll < 0.56
                ? 'spikes'
                : roll < 0.8
                ? 'drone'
                : 'laser';
          }

          if (kind === 'barricade') {
            s.obstacles.push({
              id,
              kind,
              x: CANVAS_W + 30,
              y: GROUND_Y - 40,
              w: 32,
              h: 40,
              passed: false,
            });
          } else if (kind === 'spikes') {
            s.obstacles.push({
              id,
              kind,
              x: CANVAS_W + 30,
              y: GROUND_Y - 18,
              w: 48,
              h: 18,
              passed: false,
            });
          } else if (kind === 'drone') {
            s.obstacles.push({
              id,
              kind,
              x: CANVAS_W + 30,
              y: GROUND_Y - 78,
              w: 42,
              h: 26,
              passed: false,
            });
          } else {
            s.obstacles.push({
              id,
              kind: 'laser',
              x: CANVAS_W + 30,
              y: GROUND_Y - 88,
              w: 24,
              h: 52,
              passed: false,
            });
          }

          // Spawn data shard or boost pad nearby
          if (Math.random() < 0.75) {
            const isBoost = Math.random() < 0.16;
            s.collectibles.push({
              id: s.nextId++,
              kind: isBoost ? 'boost' : 'shard',
              x: CANVAS_W + 125 + Math.random() * 55,
              y: isBoost
                ? GROUND_Y - 12
                : Math.random() < 0.5
                ? GROUND_Y - 32
                : GROUND_Y - 92,
              collected: false,
            });
          }

          const minGap = Math.max(44, 86 - s.speed * 4);
          s.spawnCooldown = minGap + Math.random() * 34;
        }

        // Player hitbox
        const isSliding = s.slideTicks > 0 && s.playerY >= GROUND_Y - 2;
        const playerW = isSliding ? 42 : 28;
        const playerH = isSliding ? 26 : 52;
        const playerX = 165;
        const playerTop = s.playerY - playerH;

        // Move & collide obstacles
        for (const obs of s.obstacles) {
          obs.x -= s.speed;

          if (
            s.invulnTicks === 0 &&
            playerX + playerW - 6 > obs.x + 4 &&
            playerX + 6 < obs.x + obs.w - 4 &&
            playerTop + playerH - 4 > obs.y + 4 &&
            playerTop + 4 < obs.y + obs.h - 4
          ) {
            s.hearts -= 1;
            s.invulnTicks = 55;
            s.policeGap = Math.max(0, s.policeGap - 34);
            s.speed = Math.max(3.6, s.speed * 0.65);
            soundFx.hit();

            if (s.hearts <= 0 || s.policeGap <= 4) {
              s.state = 'BUSTED';
              setGameState('BUSTED');
              soundFx.gameOver();
              onUpdateProgress(Math.floor(s.meters), chaptersCleared);
              break;
            }
          }
        }
        s.obstacles = s.obstacles.filter((o) => o.x + o.w > -40);

        // Collectibles
        for (const col of s.collectibles) {
          col.x -= s.speed;
          if (
            !col.collected &&
            Math.abs(playerX + playerW / 2 - col.x) < 26 &&
            Math.abs(playerTop + playerH / 2 - col.y) < 28
          ) {
            col.collected = true;
            if (col.kind === 'boost') {
              s.boostTicks = 75;
              soundFx.win();
            } else {
              s.shards += 1;
              soundFx.reveal();
            }
          }
        }
        s.collectibles = s.collectibles.filter(
          (c) => !c.collected && c.x > -30
        );

        // Story Chapter Complete check
        if (s.mode === 'story' && s.meters >= ch.targetMeters) {
          const clearedNow = Math.max(chaptersCleared, s.chapterIdx + 1);
          onUpdateProgress(Math.floor(s.meters), clearedNow);
          if (s.chapterIdx >= CHAPTERS.length - 1) {
            s.state = 'EPILOGUE';
            setGameState('EPILOGUE');
          } else {
            s.state = 'CHAPTER_CLEAR';
            setGameState('CHAPTER_CLEAR');
          }
          soundFx.win();
        }

        if (s.mode === 'endless') {
          onUpdateProgress(Math.floor(s.meters), chaptersCleared);
        }

        if (s.frame % 4 === 0) {
          setHud({
            meters: Math.floor(s.meters),
            shards: s.shards,
            hearts: s.hearts,
            policeGap: Math.round(s.policeGap),
          });
        }
      }

      // Render Scene
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const chIdx = s.chapterIdx;

          // Sky / Tunnel backdrop
          ctx.fillStyle = chIdx === 1 && s.mode === 'story' ? '#040907' : '#030704';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Parallax City Skyline
          const scrollOffset = (s.meters * 3) % 160;
          for (let i = -1; i < 7; i++) {
            const bx = i * 160 - scrollOffset;
            const bh = 110 + ((i * 37) % 80);
            ctx.fillStyle = '#07140C';
            ctx.fillRect(bx, GROUND_Y - bh, 128, bh);

            ctx.fillStyle =
              i % 2 === 0
                ? 'rgba(0, 255, 102, 0.16)'
                : 'rgba(0, 240, 255, 0.14)';
            for (let wy = GROUND_Y - bh + 14; wy < GROUND_Y - 24; wy += 22) {
              ctx.fillRect(bx + 16, wy, 18, 8);
              ctx.fillRect(bx + 54, wy, 18, 8);
              ctx.fillRect(bx + 92, wy, 18, 8);
            }
          }

          // Rain streaks
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.18)';
          ctx.lineWidth = 1;
          for (const drop of s.rain) {
            drop.x -= 2.5;
            drop.y += 9;
            if (drop.y > GROUND_Y) {
              drop.y = -10;
              drop.x = Math.random() * CANVAS_W;
            }
            if (drop.x < 0) drop.x = CANVAS_W;
            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x - 3, drop.y + drop.len);
            ctx.stroke();
          }

          // Wet Asphalt Street
          ctx.fillStyle = '#0B1810';
          ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
          ctx.strokeStyle = '#00FF66';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, GROUND_Y);
          ctx.lineTo(CANVAS_W, GROUND_Y);
          ctx.stroke();

          // Dashed road markings
          const roadScroll = (s.meters * 12) % 80;
          ctx.fillStyle = 'rgba(0, 255, 102, 0.25)';
          for (let rx = -roadScroll; rx < CANVAS_W; rx += 80) {
            ctx.fillRect(rx, GROUND_Y + 26, 38, 4);
          }

          // Pursuing Police Patrol Car on the left (closer as policeGap drops!)
          const policeX = 115 - s.policeGap * 0.95;
          const sirenFlash = Math.floor(s.frame / 8) % 2 === 0;

          // Siren glow aura
          ctx.fillStyle = sirenFlash
            ? 'rgba(255, 46, 147, 0.16)'
            : 'rgba(0, 240, 255, 0.16)';
          ctx.beginPath();
          ctx.arc(policeX + 38, GROUND_Y - 26, 56, 0, Math.PI * 2);
          ctx.fill();

          // Police Car Body
          ctx.fillStyle = '#111827';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(policeX, GROUND_Y - 30, 74, 24, 5);
          ctx.fill();
          ctx.stroke();

          // White Police Door Stripe
          ctx.fillStyle = '#e2fbe8';
          ctx.fillRect(policeX + 24, GROUND_Y - 28, 26, 18);

          // Siren Bar
          ctx.fillStyle = sirenFlash ? '#FF2E93' : '#00F0FF';
          ctx.fillRect(policeX + 28, GROUND_Y - 36, 18, 6);

          // Police Wheels
          ctx.fillStyle = '#030704';
          ctx.beginPath();
          ctx.arc(policeX + 16, GROUND_Y - 5, 7, 0, Math.PI * 2);
          ctx.arc(policeX + 58, GROUND_Y - 5, 7, 0, Math.PI * 2);
          ctx.fill();

          // Collectibles
          for (const col of s.collectibles) {
            if (col.kind === 'boost') {
              ctx.fillStyle = '#FFD600';
              ctx.beginPath();
              ctx.roundRect(col.x - 14, col.y - 6, 28, 12, 4);
              ctx.fill();
            } else {
              ctx.fillStyle = '#00F0FF';
              ctx.save();
              ctx.translate(col.x, col.y);
              ctx.rotate(Math.PI / 4);
              ctx.fillRect(-7, -7, 14, 14);
              ctx.restore();
            }
          }

          // Obstacles
          for (const obs of s.obstacles) {
            if (obs.kind === 'barricade') {
              ctx.fillStyle = '#1E293B';
              ctx.strokeStyle = '#FFD600';
              ctx.lineWidth = 2;
              ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
              ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
              ctx.fillStyle = '#FFD600';
              ctx.fillRect(obs.x + 2, obs.y + 8, obs.w - 4, 6);
            } else if (obs.kind === 'spikes') {
              ctx.fillStyle = '#FF2E93';
              for (let sx = 0; sx < obs.w; sx += 12) {
                ctx.beginPath();
                ctx.moveTo(obs.x + sx, GROUND_Y);
                ctx.lineTo(obs.x + sx + 6, obs.y);
                ctx.lineTo(obs.x + sx + 12, GROUND_Y);
                ctx.closePath();
                ctx.fill();
              }
            } else if (obs.kind === 'drone') {
              ctx.fillStyle = '#0f172a';
              ctx.strokeStyle = '#FF2E93';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
              ctx.fill();
              ctx.stroke();

              // Scanner eye
              ctx.fillStyle = '#FF2E93';
              ctx.beginPath();
              ctx.arc(obs.x + 12, obs.y + 13, 4, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = 'rgba(255, 46, 147, 0.28)';
              ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
              ctx.strokeStyle = '#FF2E93';
              ctx.lineWidth = 2;
              ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
            }
          }

          // Draw Protagonist: Kael (Hooded Boy)
          const isSliding = s.slideTicks > 0 && s.playerY >= GROUND_Y - 2;
          const blinkHide =
            s.invulnTicks > 0 && Math.floor(s.invulnTicks / 4) % 2 === 0;

          if (!blinkHide) {
            const px = 165;
            const py = s.playerY;

            ctx.save();
            if (isSliding) {
              // Sliding low pose
              ctx.fillStyle = '#0F2E1A';
              ctx.strokeStyle = '#00FF66';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(px, py - 24, 40, 20, 7);
              ctx.fill();
              ctx.stroke();

              // Hooded head forward
              ctx.fillStyle = '#143D22';
              ctx.beginPath();
              ctx.arc(px + 34, py - 18, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              const legSwing = Math.sin(s.frame * 0.45) * 8;

              // Backpack
              ctx.fillStyle = '#064e3b';
              ctx.fillRect(px - 4, py - 38, 10, 20);

              // Legs
              ctx.strokeStyle = '#94a3b8';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(px + 12, py - 18);
              ctx.lineTo(px + 12 + legSwing, py - 2);
              ctx.moveTo(px + 16, py - 18);
              ctx.lineTo(px + 16 - legSwing, py - 2);
              ctx.stroke();

              // Neon green sneakers
              ctx.fillStyle = '#00FF66';
              ctx.fillRect(px + 9 + legSwing, py - 4, 9, 4);
              ctx.fillRect(px + 13 - legSwing, py - 4, 9, 4);

              // Hoodie Torso
              ctx.fillStyle = '#0D2B17';
              ctx.strokeStyle = '#00FF66';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(px + 4, py - 40, 20, 24, 5);
              ctx.fill();
              ctx.stroke();

              // Hood & Face
              ctx.fillStyle = '#143D22';
              ctx.beginPath();
              ctx.arc(px + 15, py - 46, 11, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Glowing Eyes / Visor slit
              ctx.fillStyle = '#00FF66';
              ctx.fillRect(px + 17, py - 48, 7, 3);
            }
            ctx.restore();
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [chaptersCleared, onUpdateProgress]);

  const currentChapter = CHAPTERS[chapterIndex] ?? CHAPTERS[0];
  const progressPct =
    mode === 'story'
      ? Math.min(100, Math.round((hud.meters / currentChapter.targetMeters) * 100))
      : 100;

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#00FF66]">
            Sombra Urbana: Escape
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>
              {mode === 'story'
                ? currentChapter.title
                : 'Modo Infinito · Persecución'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Mejor distancia: {bestMeters}m
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="inline-flex items-center gap-1 text-[#FF2E93] font-bold">
              <Heart className="w-3.5 h-3.5 fill-current" />
              {hud.hearts}/3
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#00F0FF] font-bold">
              Datos: {hud.shards}
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#00FF66] font-bold">{hud.meters}m</span>
          </div>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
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
        </div>
      </div>

      {gameState === 'TITLE_MENU' ? (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <div>
              <p className="text-xs font-mono text-[#00F0FF] mb-1">
                Historia original creada para Laugames
              </p>
              <h2 className="font-display text-2xl font-bold text-[#e2fbe8]">
                Escapa de la policía por la ciudad nocturna
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Controla a <span className="text-[#00FF66] font-semibold">Kael</span>,
                un joven hacker con capucha que lleva la información secreta de
                la ciudad. Salta barricadas (doble salto incluido) y deslízate
                bajo drones policiales a lo largo de 3 capítulos narrativos o en
                el modo infinito.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[#80b991]">
                Capítulos de la historia ({chaptersCleared}/3 completados)
              </div>
              <div className="flex flex-wrap gap-2">
                {CHAPTERS.map((ch, idx) => (
                  <button
                    key={ch.number}
                    type="button"
                    onClick={() => openStoryChapter(idx)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00FF66] text-[#e2fbe8] transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#00FF66]" />
                    <span>Cap. {ch.number}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openStoryChapter(0)}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Jugar Historia
              </button>
              <button
                type="button"
                onClick={() => startRun('endless', 0)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#0D2113] hover:bg-[#14331d] text-[#00F0FF] border border-[#16A34A] rounded-lg transition-colors cursor-pointer"
              >
                <InfinityIcon className="w-4 h-4" />
                <span>Modo Infinito</span>
              </button>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="px-3 py-2.5 text-sm font-medium text-[#a7e9ba] hover:text-[#00FF66] transition-colors cursor-pointer"
              >
                Volver
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="aspect-4/3 rounded-xl overflow-hidden border border-[#166534] bg-[#030704]">
              <img
                src="/src/assets/images/cover_hoodie_escape_1796340429634.jpg"
                alt="Chico con capucha escapando de la policía"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : gameState === 'STORY_SCENE' ? (
        <div className="bg-[#08120B] border border-[#00FF66]/60 rounded-xl p-6 sm:p-10 max-w-2xl mx-auto space-y-6">
          <div>
            <div className="text-xs font-mono text-[#00F0FF]">
              {currentChapter.location}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#00FF66] mt-1">
              {currentChapter.title}
            </h2>
          </div>

          <p className="text-base italic text-[#FFD600] font-medium">
            {currentChapter.introQuote}
          </p>

          <p className="text-sm sm:text-base text-[#e2fbe8] leading-relaxed">
            {currentChapter.narratorText}
          </p>

          <div className="p-4 rounded-lg bg-[#030704] border border-[#166534] text-xs text-[#98cfa8] space-y-1 font-mono">
            <div>Meta del capítulo: recorrer {currentChapter.targetMeters} metros</div>
            <div>Saltar (x2): Espacio / ↑ / W · Deslizarse: ↓ / S / Shift</div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => startRun('story', chapterIndex)}
              className="px-6 py-3 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
            >
              Comenzar Escape
            </button>
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className="px-4 py-3 text-sm font-medium text-[#a7e9ba] hover:text-white cursor-pointer"
            >
              Elegir otro capítulo
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-4 sm:p-5 flex flex-col items-center gap-4">
          {/* Distance & Police Radar Bar */}
          <div className="w-full max-w-[820px] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[#80b991]">
                {mode === 'story' ? 'Progreso de fuga' : 'Distancia recorrida'}
              </span>
              {mode === 'story' ? (
                <div className="flex items-center gap-2 flex-1 max-w-[190px]">
                  <div className="h-2 flex-1 bg-[#0B1C10] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#00FF66]"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-[#00FF66] font-bold">
                    {progressPct}%
                  </span>
                </div>
              ) : (
                <span className="font-mono tabular-nums text-[#00FF66] font-bold">
                  {hud.meters}m
                </span>
              )}
            </div>

            <div className="bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[#80b991]">Ventaja sobre patrulla</span>
              <div className="flex items-center gap-2 flex-1 max-w-[190px]">
                <div className="h-2 flex-1 bg-[#0B1C10] rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      hud.policeGap > 45 ? 'bg-[#00F0FF]' : 'bg-[#FF2E93]'
                    }`}
                    style={{ width: `${hud.policeGap}%` }}
                  />
                </div>
                <span className="font-mono tabular-nums text-[#e2fbe8] font-bold">
                  {hud.policeGap}%
                </span>
              </div>
            </div>
          </div>

          {/* Canvas */}
          <div className="relative w-full max-w-[820px] rounded-xl overflow-hidden border border-[#16A34A] bg-[#030704]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onClick={triggerJump}
              className="w-full h-auto block cursor-pointer touch-none"
            />

            {(gameState === 'PAUSED' ||
              gameState === 'BUSTED' ||
              gameState === 'CHAPTER_CLEAR' ||
              gameState === 'EPILOGUE') && (
              <div className="absolute inset-0 bg-[#030704]/88 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
                {gameState === 'PAUSED' ? (
                  <>
                    <h3 className="font-display text-2xl font-bold text-[#00FF66] mb-3">
                      Persecución Pausada
                    </h3>
                    <button
                      type="button"
                      onClick={togglePause}
                      className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                    >
                      Reanudar
                    </button>
                  </>
                ) : gameState === 'BUSTED' ? (
                  <>
                    <ShieldAlert className="w-10 h-10 mb-3 text-[#FF2E93]" />
                    <h3 className="font-display text-2xl font-bold text-[#FF2E93]">
                      ¡Atrapado por la Patrulla!
                    </h3>
                    <p className="font-mono text-sm tabular-nums text-[#a7e9ba] mt-1.5 mb-6">
                      Distancia alcanzada: {hud.meters}m · Datos: {hud.shards}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => startRun(mode, chapterIndex)}
                        className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Reintentar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGameState('TITLE_MENU')}
                        className="px-4 py-2.5 text-sm font-medium bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
                      >
                        Menú Historia
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {gameState === 'EPILOGUE' ? (
                      <Trophy className="w-10 h-10 mb-3 text-[#FFD600]" />
                    ) : (
                      <Sparkles className="w-10 h-10 mb-3 text-[#00FF66]" />
                    )}
                    <h3 className="font-display text-2xl font-bold text-[#00FF66]">
                      {gameState === 'EPILOGUE'
                        ? '¡Fuga Completada — Final de la Historia!'
                        : `¡${currentChapter.title} Superado!`}
                    </h3>
                    <p className="text-sm text-[#e2fbe8] max-w-lg mt-2 mb-6 leading-relaxed">
                      {currentChapter.clearText}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {gameState === 'CHAPTER_CLEAR' ? (
                        <button
                          type="button"
                          onClick={() => openStoryChapter(chapterIndex + 1)}
                          className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                        >
                          Siguiente Capítulo
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startRun('endless', 0)}
                          className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                        >
                          Probar Modo Infinito
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onBackToCatalog}
                        className="px-4 py-2.5 text-sm font-medium bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
                      >
                        Volver al catálogo
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Mobile / Tactile Action Buttons */}
          <div className="w-full max-w-[820px] flex items-center justify-between gap-3">
            <span className="text-xs text-[#80b991] hidden sm:inline font-mono">
              Espacio / ↑ : Saltar (doble salto) · ↓ / Shift : Deslizarse
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={triggerSlide}
                className="px-4 h-11 rounded-lg bg-[#030704] border border-[#166534] hover:border-[#00F0FF] text-[#00F0FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
                <span>Deslizarse</span>
              </button>
              <button
                type="button"
                onClick={triggerJump}
                className="px-5 h-11 rounded-lg bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
                <span>Saltar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
