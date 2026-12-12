import { useEffect, useRef } from 'react';
import { HudSnapshot } from './GameEngine';
import { RoadNetwork } from './RoadNetwork';

interface MinimapProps {
  roadNetwork: RoadNetwork;
  hud: HudSnapshot;
  onOpenMap: () => void;
}

/**
 * GTA-inspired rectangular landscape Radar Minimap with real OSM streets,
 * police cruiser blips, active A* route, and Health / Nitro bars underneath.
 */
export function Minimap({ roadNetwork, hud, onOpenMap }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 184;
    const h = 122;
    const cx = w / 2;
    const cy = h * 0.62;
    const viewRadiusM = 270;
    const scale = (h * 0.65) / viewRadiusM;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(hud.headingDeg * (Math.PI / 180));

    const segs = roadNetwork.querySegmentsInBounds(
      hud.worldX - viewRadiusM * 1.6,
      hud.worldX + viewRadiusM * 1.6,
      hud.worldZ - viewRadiusM * 1.6,
      hud.worldZ + viewRadiusM * 1.6
    );

    for (const s of segs) {
      if (s.tier === 'footway') continue;
      ctx.beginPath();
      ctx.moveTo((s.ax - hud.worldX) * scale, (s.az - hud.worldZ) * scale);
      ctx.lineTo((s.bx - hud.worldX) * scale, (s.bz - hud.worldZ) * scale);
      if (s.tier === 'trunk' || s.tier === 'primary') {
        ctx.strokeStyle = '#d99b38';
        ctx.lineWidth = 3.2;
      } else if (s.tier === 'secondary' || s.tier === 'tertiary') {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.0;
      } else {
        ctx.strokeStyle = '#2d3748';
        ctx.lineWidth = 1.1;
      }
      ctx.stroke();
    }

    if (hud.navigation.routePoints.length >= 2) {
      ctx.beginPath();
      hud.navigation.routePoints.forEach((pt, idx) => {
        const px = (pt.x - hud.worldX) * scale;
        const pz = (pt.z - hud.worldZ) * scale;
        if (idx === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      });
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    if (hud.navigation.target && !hud.navigation.arrived) {
      const tx = (hud.navigation.target.x - hud.worldX) * scale;
      const tz = (hud.navigation.target.z - hud.worldZ) * scale;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(tx, tz, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const tc of hud.trafficMarkers) {
      const tx = (tc.x - hud.worldX) * scale;
      const tz = (tc.z - hud.worldZ) * scale;
      if (tc.isPolice && hud.wantedLevel > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(tx - 2.5, tz - 2.5, 5, 5);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(tx, tz - 2.5, 2.5, 5);
      } else {
        ctx.fillStyle = tc.isPolice ? '#60a5fa' : '#94a3b8';
        ctx.fillRect(tx - 1.5, tz - 1.5, 3, 3);
      }
    }

    ctx.restore();

    // Player chevron
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.lineTo(cx, cy + 2.5);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath();
    ctx.fill();

    // North indicator
    const northAngle = (hud.headingDeg * Math.PI) / 180 - Math.PI / 2;
    const nx = cx + Math.cos(northAngle) * 52;
    const ny = cy + Math.sin(northAngle) * 44;
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, Math.max(10, Math.min(h - 10, ny)));
  }, [roadNetwork, hud]);

  return (
    <button
      type="button"
      onClick={onOpenMap}
      title="Open Andimeshk City Map"
      className="group block overflow-hidden rounded-lg border-2 border-zinc-800 bg-zinc-950/92 shadow-xl transition-colors hover:border-amber-500/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={184}
          height={122}
          className="block h-[96px] w-[144px] sm:h-[122px] sm:w-[184px]"
        />
        <span className="absolute right-1.5 top-1 text-[10px] font-semibold text-zinc-400 group-hover:text-amber-300">
          MAP
        </span>
      </div>
      {/* GTA Health & Nitro Bars */}
      <div className="grid grid-cols-2 gap-1 border-t border-zinc-800 bg-zinc-950 p-1.5">
        <div className="h-1.5 overflow-hidden rounded-sm bg-zinc-800" title="Vehicle Armor">
          <div
            className={`h-full ${hud.health < 35 ? 'bg-red-500' : 'bg-emerald-500'}`}
            style={{ width: `${hud.health}%` }}
          />
        </div>
        <div className="h-1.5 overflow-hidden rounded-sm bg-zinc-800" title="Nitro Boost (Shift)">
          <div
            className="h-full bg-sky-400"
            style={{ width: `${hud.nitroCharge}%` }}
          />
        </div>
      </div>
    </button>
  );
}
