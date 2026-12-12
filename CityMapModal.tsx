import { Navigation, MapPin, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { HudSnapshot } from './GameEngine';
import { CityWaypoint } from './NavigationSystem';
import { RoadNetwork } from './RoadNetwork';

interface CityMapModalProps {
  roadNetwork: RoadNetwork;
  waypoints: CityWaypoint[];
  hud: HudSnapshot;
  onSelectDestination: (wp: CityWaypoint | null) => void;
  onTeleportTo: (wp: CityWaypoint) => void;
  onClose: () => void;
}

export function CityMapModal({
  roadNetwork,
  waypoints,
  hud,
  onSelectDestination,
  onTeleportTo,
  onClose,
}: CityMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selected, setSelected] = useState<CityWaypoint | null>(
    hud.navigation.target || waypoints[0] || null
  );
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return waypoints;
    return waypoints.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.en.toLowerCase().includes(q) ||
        w.kind.toLowerCase().includes(q)
    );
  }, [waypoints, search]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0c1016';
    ctx.fillRect(0, 0, w, h);

    // Full Andimeshk bounding box in world meters (~ -2600..+2400 X, -2400..+2400 Z)
    const span = 5200;
    const scale = Math.min(w, h) / span;
    const toScreen = (wx: number, wz: number) => ({
      sx: w * 0.5 + wx * scale,
      sy: h * 0.5 + wz * scale,
    });

    // Draw all 1,620 real OSM segments
    for (const s of roadNetwork.segments) {
      if (s.tier === 'footway') continue;
      const a = toScreen(s.ax, s.az);
      const b = toScreen(s.bx, s.bz);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      if (s.tier === 'trunk' || s.tier === 'primary') {
        ctx.strokeStyle = '#d99b38';
        ctx.lineWidth = 2.2;
      } else if (s.tier === 'secondary' || s.tier === 'tertiary') {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.3;
      } else {
        ctx.strokeStyle = '#26303d';
        ctx.lineWidth = 0.7;
      }
      ctx.stroke();
    }

    // Active route
    if (hud.navigation.routePoints.length >= 2) {
      ctx.beginPath();
      hud.navigation.routePoints.forEach((pt, idx) => {
        const p = toScreen(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Waypoints
    for (const wp of waypoints) {
      const p = toScreen(wp.x, wp.z);
      const isSel = selected?.id === wp.id;
      ctx.fillStyle = isSel ? '#f59e0b' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, isSel ? 5.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player marker
    const pl = toScreen(hud.worldX, hud.worldZ);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(pl.sx, pl.sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [roadNetwork, waypoints, hud, selected]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/90 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Andimeshk Real City Map
            </h2>
            <p className="text-xs text-zinc-400">
              OpenStreetMap Road Network · Select a real landmark to navigate or relocate
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-3">
          <div className="relative flex items-center justify-center bg-[#0c1016] p-3 md:col-span-2">
            <canvas
              ref={canvasRef}
              width={640}
              height={540}
              className="max-h-[64vh] w-full rounded-lg border border-zinc-800 object-contain"
            />
          </div>

          <div className="flex min-h-0 flex-col border-t border-zinc-800 md:border-l md:border-t-0">
            <div className="border-b border-zinc-800 p-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search landmarks or neighborhoods..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="min-h-0 flex-1 divide-y divide-zinc-800/70 overflow-y-auto">
              {filtered.map((wp) => {
                const isActive = selected?.id === wp.id;
                const distM = Math.round(
                  Math.hypot(wp.x - hud.worldX, wp.z - hud.worldZ)
                );
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setSelected(wp)}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left transition-colors ${
                      isActive ? 'bg-amber-500/15' : 'hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-sm font-medium text-zinc-100">
                        {wp.name}
                      </div>
                      <div className="truncate text-xs text-zinc-400">
                        {wp.en} · {wp.kind.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs text-zinc-400">
                      {distM > 1000 ? `${(distM / 1000).toFixed(1)} km` : `${distM} m`}
                    </span>
                  </button>
                );
              })}
            </div>

            {selected && (
              <div className="border-t border-zinc-800 bg-zinc-950/70 p-3.5">
                <div className="mb-2.5">
                  <div className="text-sm font-semibold text-zinc-100">{selected.name}</div>
                  <div className="font-mono-num text-xs text-zinc-400">
                    {selected.lat.toFixed(5)}° N, {selected.lon.toFixed(5)}° E
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDestination(selected);
                      onClose();
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Navigate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTeleportTo(selected);
                      onClose();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Drive Here
                  </button>
                </div>
                {hud.navigation.target && (
                  <button
                    type="button"
                    onClick={() => onSelectDestination(null)}
                    className="mt-2 w-full rounded-lg border border-zinc-800 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Clear Active Route
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
