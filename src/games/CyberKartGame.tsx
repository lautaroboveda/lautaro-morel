import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flag,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx';

type GameState = 'TITLE_MENU' | 'COUNTDOWN' | 'RACING' | 'FINISHED';
type ItemType = 'NITRO' | 'EMP' | 'ESCUDO' | null;

interface Kart {
  id: string;
  name: string;
  isPlayer: boolean;
  color: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  lap: number;
  waypointIdx: number;
  totalProgress: number;
  boostTicks: number;
  shieldTicks: number;
  stunTicks: number;
  laneOffset: number;
  basePace: number;
  finishedRank: number | null;
}

interface ItemBox {
  x: number;
  y: number;
  respawnTicks: number;
}

interface CyberKartGameProps {
  bestRaceSec: number | null;
  winsCount: number;
  onFinishRace: (rank: number, elapsedSec: number) => void;
  onBackToCatalog: () => void;
}

const CANVAS_W = 840;
const CANVAS_H = 520;
const TRACK_HALF_W = 48;
const TOTAL_LAPS = 3;

const CONTROL_POINTS: Array<[number, number]> = [
  [420, 445],
  [670, 440],
  [755, 355],
  [740, 185],
  [640, 95],
  [460, 95],
  [355, 175],
  [225, 95],
  [95, 165],
  [100, 355],
  [195, 445],
];

function buildSmoothTrack(
  pts: Array<[number, number]>,
  samplesPerSeg = 11
): Array<{ x: number; y: number }> {
  const result: Array<{ x: number; y: number }> = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      result.push({ x, y });
    }
  }
  return result;
}

const TRACK_PTS = buildSmoothTrack(CONTROL_POINTS);
const TRACK_LEN = TRACK_PTS.length;

function nearestTrackPoint(
  x: number,
  y: number
): { idx: number; dist: number; point: { x: number; y: number } } {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < TRACK_LEN; i++) {
    const d = Math.hypot(TRACK_PTS[i].x - x, TRACK_PTS[i].y - y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return { idx: bestIdx, dist: bestDist, point: TRACK_PTS[bestIdx] };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function createInitialKarts(): Kart[] {
  const startAngle = Math.atan2(
    TRACK_PTS[2].y - TRACK_PTS[0].y,
    TRACK_PTS[2].x - TRACK_PTS[0].x
  );
  const start = TRACK_PTS[0];

  return [
    {
      id: 'player',
      name: 'Tú',
      isPlayer: true,
      color: '#00FF66',
      x: start.x - 16,
      y: start.y - 16,
      angle: startAngle,
      speed: 0,
      lap: 1,
      waypointIdx: 0,
      totalProgress: 0,
      boostTicks: 0,
      shieldTicks: 0,
      stunTicks: 0,
      laneOffset: 0,
      basePace: 1,
      finishedRank: null,
    },
    {
      id: 'bot1',
      name: 'Viper-X',
      isPlayer: false,
      color: '#FF2E93',
      x: start.x - 16,
      y: start.y + 16,
      angle: startAngle,
      speed: 0,
      lap: 1,
      waypointIdx: 0,
      totalProgress: 0,
      boostTicks: 0,
      shieldTicks: 0,
      stunTicks: 0,
      laneOffset: -16,
      basePace: 3.45,
      finishedRank: null,
    },
    {
      id: 'bot2',
      name: 'Neon-7',
      isPlayer: false,
      color: '#00F0FF',
      x: start.x - 42,
      y: start.y - 16,
      angle: startAngle,
      speed: 0,
      lap: 1,
      waypointIdx: 0,
      totalProgress: 0,
      boostTicks: 0,
      shieldTicks: 0,
      stunTicks: 0,
      laneOffset: 16,
      basePace: 3.25,
      finishedRank: null,
    },
    {
      id: 'bot3',
      name: 'Volt-99',
      isPlayer: false,
      color: '#FFD600',
      x: start.x - 42,
      y: start.y + 16,
      angle: startAngle,
      speed: 0,
      lap: 1,
      waypointIdx: 0,
      totalProgress: 0,
      boostTicks: 0,
      shieldTicks: 0,
      stunTicks: 0,
      laneOffset: 4,
      basePace: 3.08,
      finishedRank: null,
    },
  ];
}

function createItemBoxes(): ItemBox[] {
  const indices = [
    Math.floor(TRACK_LEN * 0.2),
    Math.floor(TRACK_LEN * 0.48),
    Math.floor(TRACK_LEN * 0.72),
    Math.floor(TRACK_LEN * 0.88),
  ];
  return indices.map((idx) => ({
    x: TRACK_PTS[idx].x,
    y: TRACK_PTS[idx].y,
    respawnTicks: 0,
  }));
}

const BOOST_INDICES = [
  Math.floor(TRACK_LEN * 0.12),
  Math.floor(TRACK_LEN * 0.62),
];

export const CyberKartGame: React.FC<CyberKartGameProps> = ({
  bestRaceSec,
  winsCount,
  onFinishRace,
  onBackToCatalog,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [countdownText, setCountdownText] = useState('3');
  const [hud, setHud] = useState<{
    rank: number;
    lap: number;
    speedKmh: number;
    item: ItemType;
    elapsedSec: number;
    finalRank: number;
  }>({
    rank: 1,
    lap: 1,
    speedKmh: 0,
    item: null,
    elapsedSec: 0,
    finalRank: 1,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<{
    state: GameState;
    karts: Kart[];
    boxes: ItemBox[];
    playerItem: ItemType;
    empPulse: { x: number; y: number; r: number } | null;
    startMs: number;
    finishedCount: number;
    keys: {
      up: boolean;
      down: boolean;
      left: boolean;
      right: boolean;
    };
  }>({
    state: 'TITLE_MENU',
    karts: createInitialKarts(),
    boxes: createItemBoxes(),
    playerItem: null,
    empPulse: null,
    startMs: 0,
    finishedCount: 0,
    keys: { up: false, down: false, left: false, right: false },
  });

  const countdownTimerRef = useRef<number | null>(null);

  const usePlayerItem = useCallback(() => {
    const s = simRef.current;
    if (s.state !== 'RACING' || !s.playerItem) return;
    const player = s.karts[0];
    const item = s.playerItem;
    s.playerItem = null;

    if (item === 'NITRO') {
      player.boostTicks = 95;
      soundFx.win();
    } else if (item === 'ESCUDO') {
      player.shieldTicks = 210;
      soundFx.merge(6);
    } else if (item === 'EMP') {
      s.empPulse = { x: player.x, y: player.y, r: 16 };
      soundFx.hit();
      for (const k of s.karts) {
        if (!k.isPlayer && Math.hypot(k.x - player.x, k.y - player.y) < 185) {
          k.stunTicks = 75;
          k.speed *= 0.45;
        }
      }
    }

    setHud((prev) => ({ ...prev, item: null }));
  }, []);

  const startRace = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }

    const s = simRef.current;
    s.karts = createInitialKarts();
    s.boxes = createItemBoxes();
    s.playerItem = null;
    s.empPulse = null;
    s.finishedCount = 0;
    s.state = 'COUNTDOWN';
    setGameState('COUNTDOWN');
    setCountdownText('3');
    setHud({
      rank: 1,
      lap: 1,
      speedKmh: 0,
      item: null,
      elapsedSec: 0,
      finalRank: 1,
    });
    soundFx.move();

    let count = 3;
    countdownTimerRef.current = window.setInterval(() => {
      count -= 1;
      if (count > 0) {
        setCountdownText(String(count));
        soundFx.move();
      } else if (count === 0) {
        setCountdownText('¡YA!');
        s.state = 'RACING';
        s.startMs = performance.now();
        setGameState('RACING');
        soundFx.win();
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
      }
    }, 700);
  }, []);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = simRef.current.keys;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (simRef.current.state === 'RACING') e.preventDefault();
        k.up = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (simRef.current.state === 'RACING') e.preventDefault();
        k.down = true;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (simRef.current.state === 'RACING') e.preventDefault();
        k.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (simRef.current.state === 'RACING') e.preventDefault();
        k.right = true;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (simRef.current.state === 'RACING') {
          e.preventDefault();
          usePlayerItem();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = simRef.current.keys;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') k.up = false;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') k.down = false;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') k.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') k.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [usePlayerItem]);

  useEffect(() => {
    let rafId = 0;
    let hudFrame = 0;

    const updateProgress = (kart: Kart) => {
      const { idx, dist, point } = nearestTrackPoint(kart.x, kart.y);
      const prevIdx = kart.waypointIdx;

      // Wrap detection for lap counting
      if (prevIdx > TRACK_LEN * 0.72 && idx < TRACK_LEN * 0.28) {
        kart.lap += 1;
        if (kart.isPlayer && kart.lap <= TOTAL_LAPS) {
          soundFx.merge(kart.lap + 2);
        }
      } else if (prevIdx < TRACK_LEN * 0.28 && idx > TRACK_LEN * 0.72) {
        kart.lap = Math.max(1, kart.lap - 1);
      }

      kart.waypointIdx = idx;
      kart.totalProgress = (kart.lap - 1) * TRACK_LEN + idx;

      // Soft outer boundary guard
      if (dist > TRACK_HALF_W + 34) {
        const pullAngle = Math.atan2(point.y - kart.y, point.x - kart.x);
        kart.x += Math.cos(pullAngle) * 2.5;
        kart.y += Math.sin(pullAngle) * 2.5;
        kart.speed *= 0.9;
      }

      return dist <= TRACK_HALF_W;
    };

    const step = () => {
      const s = simRef.current;

      if (s.state === 'RACING') {
        // Update boxes
        for (const box of s.boxes) {
          if (box.respawnTicks > 0) box.respawnTicks -= 1;
        }

        if (s.empPulse) {
          s.empPulse.r += 11;
          if (s.empPulse.r > 200) s.empPulse = null;
        }

        for (const kart of s.karts) {
          if (kart.boostTicks > 0) kart.boostTicks -= 1;
          if (kart.shieldTicks > 0) kart.shieldTicks -= 1;
          if (kart.stunTicks > 0) kart.stunTicks -= 1;

          const onRoad = updateProgress(kart);

          if (kart.isPlayer) {
            if (s.keys.up) kart.speed += 0.2;
            else if (s.keys.down) kart.speed -= 0.16;
            else kart.speed *= 0.965;

            const maxSpd =
              kart.boostTicks > 0
                ? 5.6
                : kart.shieldTicks > 0
                ? 4.4
                : onRoad
                ? 3.85
                : 2.1;

            kart.speed = Math.max(-1.4, Math.min(maxSpd, kart.speed));
            if (Math.abs(kart.speed) > 0.2) {
              const turnFactor = 0.056 * (kart.speed >= 0 ? 1 : -1);
              if (s.keys.left) kart.angle -= turnFactor;
              if (s.keys.right) kart.angle += turnFactor;
            }
          } else {
            // AI navigation
            const lookIdx = (kart.waypointIdx + 5) % TRACK_LEN;
            const nextIdx = (lookIdx + 1) % TRACK_LEN;
            const tangent = Math.atan2(
              TRACK_PTS[nextIdx].y - TRACK_PTS[lookIdx].y,
              TRACK_PTS[nextIdx].x - TRACK_PTS[lookIdx].x
            );
            const targetX =
              TRACK_PTS[lookIdx].x - Math.sin(tangent) * kart.laneOffset;
            const targetY =
              TRACK_PTS[lookIdx].y + Math.cos(tangent) * kart.laneOffset;

            const desiredAngle = Math.atan2(targetY - kart.y, targetX - kart.x);
            const diff = normalizeAngle(desiredAngle - kart.angle);
            kart.angle += Math.max(-0.075, Math.min(0.075, diff));

            const targetSpd =
              kart.stunTicks > 0
                ? 1.4
                : kart.boostTicks > 0
                ? 5.0
                : kart.basePace;
            kart.speed += (targetSpd - kart.speed) * 0.09;
          }

          kart.x += Math.cos(kart.angle) * kart.speed;
          kart.y += Math.sin(kart.angle) * kart.speed;
          kart.x = Math.max(18, Math.min(CANVAS_W - 18, kart.x));
          kart.y = Math.max(18, Math.min(CANVAS_H - 18, kart.y));

          // Check Boost Pads
          for (const bIdx of BOOST_INDICES) {
            const bp = TRACK_PTS[bIdx];
            if (Math.hypot(kart.x - bp.x, kart.y - bp.y) < 26) {
              if (kart.boostTicks < 20) {
                kart.boostTicks = 50;
                if (kart.isPlayer) soundFx.merge(7);
              }
            }
          }

          // Check Item Boxes (player)
          if (kart.isPlayer && !s.playerItem) {
            for (const box of s.boxes) {
              if (
                box.respawnTicks === 0 &&
                Math.hypot(kart.x - box.x, kart.y - box.y) < 24
              ) {
                box.respawnTicks = 240;
                const pool: Exclude<ItemType, null>[] = [
                  'NITRO',
                  'EMP',
                  'ESCUDO',
                ];
                s.playerItem = pool[Math.floor(Math.random() * pool.length)];
                soundFx.reveal();
                break;
              }
            }
          }

          // Finish detection
          if (kart.lap > TOTAL_LAPS && kart.finishedRank === null) {
            s.finishedCount += 1;
            kart.finishedRank = s.finishedCount;
            if (kart.isPlayer) {
              const elapsedSec = Number(
                ((performance.now() - s.startMs) / 1000).toFixed(1)
              );
              s.state = 'FINISHED';
              setGameState('FINISHED');
              setHud((prev) => ({
                ...prev,
                elapsedSec,
                finalRank: kart.finishedRank ?? 1,
                rank: kart.finishedRank ?? 1,
                lap: TOTAL_LAPS,
              }));
              if (kart.finishedRank === 1) {
                soundFx.win();
              } else {
                soundFx.move();
              }
              onFinishRace(kart.finishedRank ?? 1, elapsedSec);
            }
          }
        }

        // Kart-to-kart soft bump
        for (let i = 0; i < s.karts.length; i++) {
          for (let j = i + 1; j < s.karts.length; j++) {
            const a = s.karts[i];
            const b = s.karts[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d > 0 && d < 20) {
              const push = (20 - d) * 0.5;
              a.x -= (dx / d) * push;
              a.y -= (dy / d) * push;
              b.x += (dx / d) * push;
              b.y += (dy / d) * push;
              if (a.isPlayer && a.shieldTicks > 0) b.stunTicks = 35;
              if (b.isPlayer && b.shieldTicks > 0) a.stunTicks = 35;
            }
          }
        }

        // Update HUD every 5 frames
        hudFrame += 1;
        if (hudFrame % 5 === 0) {
          const sorted = [...s.karts].sort(
            (a, b) => b.totalProgress - a.totalProgress
          );
          const player = s.karts[0];
          const rank = sorted.findIndex((k) => k.isPlayer) + 1;
          setHud({
            rank,
            lap: Math.min(TOTAL_LAPS, player.lap),
            speedKmh: Math.round(Math.abs(player.speed) * 42),
            item: s.playerItem,
            elapsedSec: Number(
              ((performance.now() - s.startMs) / 1000).toFixed(1)
            ),
            finalRank: player.finishedRank ?? rank,
          });
        }
      }

      // Render Circuit
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#030704';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Cyber grid grass
          ctx.strokeStyle = 'rgba(0, 255, 102, 0.06)';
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

          // Track Outer Neon Curb
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          TRACK_PTS.forEach((p, idx) =>
            idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
          );
          ctx.closePath();
          ctx.strokeStyle = '#00FF66';
          ctx.lineWidth = TRACK_HALF_W * 2 + 6;
          ctx.stroke();

          // Dark Asphalt Surface
          ctx.strokeStyle = '#0D1710';
          ctx.lineWidth = TRACK_HALF_W * 2 - 2;
          ctx.stroke();

          // Center Dashed Line
          ctx.save();
          ctx.setLineDash([12, 16]);
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();

          // Start/Finish Checkered Strip
          const p0 = TRACK_PTS[0];
          const p1 = TRACK_PTS[1];
          const startAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          ctx.save();
          ctx.translate(p0.x, p0.y);
          ctx.rotate(startAng);
          for (let row = -4; row < 4; row++) {
            for (let col = 0; col < 2; col++) {
              ctx.fillStyle = (row + col) % 2 === 0 ? '#e2fbe8' : '#030704';
              ctx.fillRect(col * 6 - 6, row * 11, 6, 11);
            }
          }
          ctx.restore();

          // Boost Pads
          for (const bIdx of BOOST_INDICES) {
            const bp = TRACK_PTS[bIdx];
            const bn = TRACK_PTS[(bIdx + 1) % TRACK_LEN];
            const bAng = Math.atan2(bn.y - bp.y, bn.x - bp.x);
            ctx.save();
            ctx.translate(bp.x, bp.y);
            ctx.rotate(bAng);
            ctx.fillStyle = 'rgba(0, 255, 102, 0.32)';
            ctx.fillRect(-14, -18, 28, 36);
            ctx.strokeStyle = '#00FF66';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-4, -10);
            ctx.lineTo(6, 0);
            ctx.lineTo(-4, 10);
            ctx.stroke();
            ctx.restore();
          }

          // Mystery Item Cubes (?)
          for (const box of s.boxes) {
            if (box.respawnTicks > 0) continue;
            ctx.fillStyle = '#FFD600';
            ctx.strokeStyle = '#030704';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(box.x - 10, box.y - 10, 20, 20, 4);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#030704';
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', box.x, box.y + 1);
          }

          // EMP Pulse
          if (s.empPulse) {
            ctx.strokeStyle = '#00F0FF';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(s.empPulse.x, s.empPulse.y, s.empPulse.r, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Karts
          for (const kart of s.karts) {
            ctx.save();
            ctx.translate(kart.x, kart.y);
            ctx.rotate(kart.angle);

            if (kart.boostTicks > 0) {
              ctx.fillStyle = '#FFD600';
              ctx.beginPath();
              ctx.moveTo(-12, -5);
              ctx.lineTo(-22 - Math.random() * 6, 0);
              ctx.lineTo(-12, 5);
              ctx.closePath();
              ctx.fill();
            }

            if (kart.shieldTicks > 0) {
              ctx.strokeStyle = '#FFD600';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(0, 0, 17, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Kart body
            ctx.fillStyle = kart.stunTicks > 0 ? '#64748b' : kart.color;
            ctx.beginPath();
            ctx.roundRect(-12, -8, 24, 16, 4);
            ctx.fill();

            // Cockpit visor
            ctx.fillStyle = '#030704';
            ctx.fillRect(0, -5, 7, 10);

            ctx.restore();
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinishRace]);

  const setKey = (
    key: 'up' | 'down' | 'left' | 'right',
    pressed: boolean
  ) => {
    simRef.current.keys[key] = pressed;
  };

  return (
    <div className="max-w-[1000px] mx-auto space-y-6">
      {/* HUD */}
      <div className="bg-[#08120B] border border-[#166534] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#00F0FF]">
            Cyber Kart 2D
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#80b991]">
            <span>Circuito Neón · {TOTAL_LAPS} vueltas</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFD600]">
              Victorias: {winsCount}
              {bestRaceSec !== null ? ` · Mejor: ${bestRaceSec}s` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3.5 text-xs font-mono tabular-nums bg-[#030704] border border-[#166534] rounded-lg px-3.5 py-2">
            <span className="text-[#00FF66] font-bold">Pos: {hud.rank}/4</span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#00F0FF] font-bold">
              Vuelta: {hud.lap}/{TOTAL_LAPS}
            </span>
            <span className="text-[#166534]">/</span>
            <span className="text-[#FFD600] font-bold">{hud.speedKmh} km/h</span>
          </div>

          {gameState !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={startRace}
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
                Derrapa, recoge cajas misteriosas y cruza primero la meta
              </h2>
              <p className="text-sm text-[#a7e9ba] mt-2 leading-relaxed">
                Compite contra 3 karts rivales en un circuito neón de 3 vueltas.
                Pasa sobre las cajas <span className="text-[#FFD600] font-bold">?</span> para obtener Nitro,
                Pulso EMP o Escudo Láser y activa tu objeto con Espacio.
              </p>
            </div>

            <div className="text-xs text-[#80b991] space-y-1 font-mono">
              <div>Conducción: Flechas / WASD (o botones táctiles)</div>
              <div>Usar objeto especial: Barra espaciadora / Enter</div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startRace}
                className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg transition-colors cursor-pointer"
              >
                Iniciar Carrera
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
                src="/src/assets/images/cover_cyber_kart_1796340428439.jpg"
                alt="Cyber Kart 2D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#08120B] border border-[#166534] rounded-xl p-4 sm:p-5 flex flex-col items-center gap-4">
          {/* Active Item & Timer Strip */}
          <div className="w-full max-w-[840px] flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#030704] border border-[#166534] rounded-lg text-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-[#80b991]">Objeto activo:</span>
              {hud.item ? (
                <button
                  type="button"
                  onClick={usePlayerItem}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FFD600] text-[#031207] font-bold cursor-pointer"
                >
                  {hud.item === 'NITRO' ? (
                    <Zap className="w-3.5 h-3.5" />
                  ) : hud.item === 'ESCUDO' ? (
                    <Shield className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{hud.item} (Espacio)</span>
                </button>
              ) : (
                <span className="font-mono text-[#5b8669]">
                  Ninguno — Pasa sobre una caja ?
                </span>
              )}
            </div>

            <div className="font-mono tabular-nums text-[#00F0FF] flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5" />
              <span>Tiempo: {hud.elapsedSec.toFixed(1)}s</span>
            </div>
          </div>

          {/* Canvas */}
          <div className="relative w-full max-w-[840px] rounded-xl overflow-hidden border border-[#16A34A] bg-[#030704]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="w-full h-auto block"
            />

            {gameState === 'COUNTDOWN' && (
              <div className="absolute inset-0 bg-[#030704]/60 flex items-center justify-center pointer-events-none">
                <div className="font-hacker text-6xl sm:text-7xl text-[#00FF66] drop-shadow-[0_0_20px_rgba(0,255,102,0.75)]">
                  {countdownText}
                </div>
              </div>
            )}

            {gameState === 'FINISHED' && (
              <div className="absolute inset-0 bg-[#030704]/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
                <Trophy
                  className={`w-10 h-10 mb-3 ${
                    hud.finalRank === 1 ? 'text-[#FFD600]' : 'text-[#00F0FF]'
                  }`}
                />
                <h3 className="font-display text-2xl font-bold text-[#e2fbe8]">
                  {hud.finalRank === 1
                    ? '¡1° Lugar — Campeón del Circuito!'
                    : `Llegaste en ${hud.finalRank}° posición`}
                </h3>
                <p className="font-mono text-sm tabular-nums text-[#a7e9ba] mt-1.5 mb-6">
                  Tiempo oficial: {hud.elapsedSec}s
                  {bestRaceSec !== null ? ` · Récord: ${bestRaceSec}s` : ''}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={startRace}
                    className="px-6 py-2.5 text-sm font-bold bg-[#00FF66] hover:bg-[#3bff88] text-[#031207] rounded-lg cursor-pointer"
                  >
                    Correr de nuevo
                  </button>
                  <button
                    type="button"
                    onClick={onBackToCatalog}
                    className="px-4 py-2.5 text-sm font-medium bg-[#0D2113] hover:bg-[#14331d] text-[#e2fbe8] border border-[#16A34A] rounded-lg cursor-pointer"
                  >
                    Otros juegos
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Touch Controls for Mobile/Mouse */}
          <div className="w-full max-w-[840px] flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onMouseDown={() => setKey('left', true)}
                onMouseUp={() => setKey('left', false)}
                onMouseLeave={() => setKey('left', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setKey('left', true);
                }}
                onTouchEnd={() => setKey('left', false)}
                aria-label="Girar izquierda"
                className="w-12 h-11 rounded-lg bg-[#030704] border border-[#166534] active:bg-[#00FF66] active:text-[#031207] text-[#00FF66] flex items-center justify-center cursor-pointer select-none"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onMouseDown={() => setKey('right', true)}
                onMouseUp={() => setKey('right', false)}
                onMouseLeave={() => setKey('right', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setKey('right', true);
                }}
                onTouchEnd={() => setKey('right', false)}
                aria-label="Girar derecha"
                className="w-12 h-11 rounded-lg bg-[#030704] border border-[#166534] active:bg-[#00FF66] active:text-[#031207] text-[#00FF66] flex items-center justify-center cursor-pointer select-none"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {hud.item && (
                <button
                  type="button"
                  onClick={usePlayerItem}
                  className="px-4 h-11 rounded-lg bg-[#FFD600] text-[#031207] text-xs font-bold cursor-pointer"
                >
                  Usar {hud.item}
                </button>
              )}
              <button
                type="button"
                onMouseDown={() => setKey('down', true)}
                onMouseUp={() => setKey('down', false)}
                onMouseLeave={() => setKey('down', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setKey('down', true);
                }}
                onTouchEnd={() => setKey('down', false)}
                className="px-4 h-11 rounded-lg bg-[#030704] border border-[#166534] text-xs font-semibold text-[#FF2E93] cursor-pointer select-none"
              >
                Frenar
              </button>
              <button
                type="button"
                onMouseDown={() => setKey('up', true)}
                onMouseUp={() => setKey('up', false)}
                onMouseLeave={() => setKey('up', false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  setKey('up', true);
                }}
                onTouchEnd={() => setKey('up', false)}
                className="px-5 h-11 rounded-lg bg-[#00FF66] text-[#031207] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer select-none"
              >
                <ArrowUp className="w-4 h-4" />
                <span>Acelerar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
