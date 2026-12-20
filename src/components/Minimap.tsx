import React, { useEffect, useRef } from 'react';
import { MinimapEntity, MinimapRect } from '../game/types';

interface MinimapProps {
  rects: MinimapRect[];
  entities: MinimapEntity[];
  playerX: number;
  playerZ: number;
  playerYaw: number;
  mapHalfSize: number;
}

const SIZE = 166;
const HALF = SIZE / 2;

export const Minimap: React.FC<MinimapProps> = ({
  rects,
  entities,
  playerX,
  playerZ,
  playerYaw,
  mapHalfSize,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render static radar grid & map geometry once into an offscreen canvas for zero per-frame overhead
  useEffect(() => {
    const bg = document.createElement('canvas');
    bg.width = SIZE;
    bg.height = SIZE;
    const ctx = bg.getContext('2d');
    if (!ctx) return;

    const scale = (HALF - 10) / mapHalfSize;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, SIZE, SIZE, 10);
    ctx.clip();
    ctx.fillStyle = 'rgba(11, 16, 24, 0.88)';
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 1;
    for (const r of [26, 52, 74]) {
      ctx.beginPath();
      ctx.arc(HALF, HALF, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(HALF, 0);
    ctx.lineTo(HALF, SIZE);
    ctx.moveTo(0, HALF);
    ctx.lineTo(SIZE, HALF);
    ctx.stroke();

    for (const rect of rects) {
      const px = HALF + (rect.x - rect.w / 2) * scale;
      const py = HALF + (rect.z - rect.d / 2) * scale;
      const rw = rect.w * scale;
      const rd = rect.d * scale;
      if (rect.kind === 'road') {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.38)';
      } else if (rect.kind === 'building') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.44)';
      } else if (rect.kind === 'container') {
        ctx.fillStyle = 'rgba(120, 113, 108, 0.54)';
      } else if (rect.kind === 'tower') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.42)';
      } else if (rect.kind === 'vehicle') {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.68)';
      } else if (rect.kind === 'range') {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
      } else {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.32)';
      }
      ctx.fillRect(px, py, rw, rd);
    }
    ctx.restore();
    bgCanvasRef.current = bg;
  }, [rects, mapHalfSize]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const bg = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = (HALF - 10) / mapHalfSize;
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (bg) ctx.drawImage(bg, 0, 0);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, SIZE, SIZE, 10);
    ctx.clip();

    const toPx = (wx: number, wz: number) => ({
      x: HALF + wx * scale,
      y: HALF + wz * scale,
    });

    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      if (!ent.alive) continue;
      const p = toPx(ent.x, ent.z);
      if (ent.team === 'barrel') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      } else if (ent.team === 'ally') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.team === 'target') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.team === 'enemy') {
        const dist = Math.hypot(ent.x - playerX, ent.z - playerZ);
        if (dist < 42 || ent.firing) {
          ctx.fillStyle = ent.firing ? '#ff3b30' : 'rgba(239, 68, 68, 0.85)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, ent.firing ? 4.2 : 3.2, 0, Math.PI * 2);
          ctx.fill();
          if (ent.firing) {
            ctx.strokeStyle = 'rgba(255, 59, 48, 0.55)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6.8, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }

    const pp = toPx(playerX, playerZ);
    const dirAngle = Math.atan2(-Math.cos(playerYaw), -Math.sin(playerYaw));
    ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
    ctx.beginPath();
    ctx.moveTo(pp.x, pp.y);
    ctx.arc(pp.x, pp.y, 28, dirAngle - 0.52, dirAngle + 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(dirAngle + Math.PI / 2);
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }, [entities, playerX, playerZ, playerYaw, mapHalfSize]);

  return (
    <div className="minimap-wrap">
      <div className="minimap-label">OUTPOST KESTREL</div>
      <canvas ref={canvasRef} width={SIZE} height={SIZE} className="minimap-canvas" />
      <div className="minimap-compass">N</div>
    </div>
  );
};
