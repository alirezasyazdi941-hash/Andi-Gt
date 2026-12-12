import {
  Box,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Lightbulb,
  Map as MapIcon,
  Pause,
  RotateCcw,
  Settings,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { HudSnapshot } from './GameEngine';
import { RoadNetwork } from './RoadNetwork';
import { TimePreset } from './DayNightSystem';
import { WeatherMode } from './WeatherSystem';
import { Minimap } from './Minimap';

interface HUDProps {
  hud: HudSnapshot;
  roadNetwork: RoadNetwork;
  isTouchDevice: boolean;
  audioEnabled: boolean;
  weather: WeatherMode;
  onCycleCamera: () => void;
  onResetVehicle: () => void;
  onTogglePause: () => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onToggleAudio: () => void;
  onToggleHeadlights: () => void;
  onToggleGeometric: () => void;
  onQuickTime: (t: TimePreset) => void;
  onQuickWeather: (w: WeatherMode) => void;
}

const COMPASS_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function HUD({
  hud,
  roadNetwork,
  isTouchDevice,
  audioEnabled,
  weather,
  onCycleCamera,
  onResetVehicle,
  onTogglePause,
  onOpenMap,
  onOpenGarage,
  onToggleAudio,
  onToggleHeadlights,
  onToggleGeometric,
  onQuickTime,
  onQuickWeather,
}: HUDProps) {
  const [dockExpanded, setDockExpanded] = useState(false);

  const compassText =
    COMPASS_LABELS[Math.round(hud.headingDeg / 45) % 8] || 'N';
  const gearLabel =
    hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : String(hud.gear);
  const rpmPct = Math.min(100, Math.max(8, (hud.rpm / 6800) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: District & Street Telemetry (Left) & GTA Wanted Stars + Quick Buttons (Right) */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto max-w-[58vw] rounded-lg border border-zinc-800/90 bg-zinc-950/90 px-3.5 py-2.5 shadow-lg">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono-num font-semibold text-zinc-100">
              {compassText} {hud.headingDeg}°
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-zinc-300">{hud.clockText}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-zinc-400">{hud.fps} FPS</span>
          </div>
          <div className="mt-0.5 truncate text-sm font-bold text-amber-300">
            {hud.currentRoadName}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
            <span className="truncate text-zinc-200">{hud.currentNeighborhood}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {hud.lat.toFixed(4)}°N {hud.lon.toFixed(4)}°E
            </span>
          </div>

          {hud.challenge.challenge && (
            <div className="mt-1.5 border-t border-zinc-800 pt-1.5 text-xs">
              <div className="flex items-center justify-between gap-3 font-mono-num">
                <span className="font-semibold text-emerald-300">
                  {hud.challenge.challenge.titleFa}
                </span>
                <span className="text-zinc-200">
                  {hud.challenge.completed
                    ? `Done in ${hud.challenge.bestTimeSec}s`
                    : `${hud.challenge.elapsedSec.toFixed(1)}s / ${hud.challenge.challenge.parTimeSec}s`}
                </span>
              </div>
            </div>
          )}

          {hud.navigation.target && !hud.challenge.challenge && (
            <div className="mt-1.5 border-t border-zinc-800 pt-1.5 text-xs text-amber-300">
              {hud.navigation.arrived ? (
                <span>Arrived at {hud.navigation.target.name}</span>
              ) : (
                <span className="font-mono-num">
                  GPS → {hud.navigation.target.name} ·{' '}
                  {hud.navigation.distanceRemainingMeters > 1000
                    ? `${(hud.navigation.distanceRemainingMeters / 1000).toFixed(2)} km`
                    : `${hud.navigation.distanceRemainingMeters} m`}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Wanted Level + Functional Action Row */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {hud.wantedLevel > 0 && (
            <div className="flex items-center gap-1 rounded-lg border border-red-900/80 bg-zinc-950/92 px-3 py-1.5 shadow-lg">
              {[1, 2, 3].map((lvl) => (
                <Star
                  key={lvl}
                  className={`h-4 w-4 ${
                    lvl <= hud.wantedLevel
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-zinc-700'
                  }`}
                />
              ))}
              <span className="ml-1.5 text-[11px] font-bold tracking-wider text-red-400">
                POLICE
              </span>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGarage}
              title="Iranian Car Garage & Missions"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 text-xs font-semibold text-amber-300 hover:border-amber-500/70 hover:text-amber-200"
            >
              <Car className="h-4 w-4" />
              <span className="hidden sm:inline">Garage</span>
            </button>
            <button
              type="button"
              onClick={onOpenMap}
              title="City Map & GPS"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/90 text-zinc-200 hover:border-amber-500/60 hover:text-white"
            >
              <MapIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/90 text-zinc-200 hover:border-amber-500/60 hover:text-white"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onResetVehicle}
              title="Reset Vehicle (R)"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/90 text-zinc-200 hover:border-amber-500/60 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              title="Menu & Settings (Esc)"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/90 text-zinc-200 hover:border-amber-500/60 hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: GTA Corner Radar (Bottom-Left), Collapsible Quick Dock (Center), Speedometer (Bottom-Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* GTA Bottom-Left Radar */}
        <div className={`pointer-events-auto ${isTouchDevice ? 'mb-24' : ''}`}>
          <Minimap roadNetwork={roadNetwork} hud={hud} onOpenMap={onOpenMap} />
          {!isTouchDevice && (
            <div className="mt-1.5 text-[10px] text-zinc-400">
              WASD Drive · Shift Nitro · Space Drift · C Cam ({hud.cameraMode}) · G Wireframe
            </div>
          )}
        </div>

        {/* Collapsible Environment & Engineering Quick Dock */}
        {!isTouchDevice && (
          <div className="pointer-events-auto flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockExpanded((v) => !v)}
              className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-zinc-800 bg-zinc-950/90 px-3 py-1 text-[11px] font-medium text-zinc-300 hover:text-white"
            >
              {dockExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              Quick Controls
            </button>
            {dockExpanded && (
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/92 px-3 py-2 shadow-xl">
                <button
                  type="button"
                  onClick={() => onQuickTime('morning')}
                  className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  Day
                </button>
                <button
                  type="button"
                  onClick={() => onQuickTime('sunset')}
                  className="rounded-md px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  Sunset
                </button>
                <button
                  type="button"
                  onClick={() => onQuickTime('night')}
                  className="rounded-md px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  Night
                </button>
                <span className="h-4 w-px bg-zinc-800" />
                <button
                  type="button"
                  onClick={() => onQuickWeather(weather === 'rain' ? 'clear' : 'rain')}
                  className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs ${
                    weather === 'rain'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <CloudRain className="h-3.5 w-3.5" />
                  {weather === 'rain' ? 'Rain' : 'Clear'}
                </button>
                <button
                  type="button"
                  onClick={onToggleHeadlights}
                  className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs ${
                    hud.headlightsOn
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Lights
                </button>
                <button
                  type="button"
                  onClick={onToggleGeometric}
                  className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs ${
                    hud.geometricMode
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" />
                  هندسی
                </button>
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  {audioEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> : <VolumeX className="h-3.5 w-3.5" />}
                  Audio
                </button>
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Menu
                </button>
              </div>
            )}
          </div>
        )}

        {/* Speedometer, Iranian Car Name & Gear Cluster */}
        <div
          className={`pointer-events-auto rounded-lg border border-zinc-800/90 bg-zinc-950/90 px-4 py-2.5 shadow-lg ${
            isTouchDevice ? 'mb-24 mr-1' : ''
          }`}
        >
          <div className="mb-1 text-right text-[11px] font-semibold text-zinc-300">
            {hud.carNameFa}
          </div>
          <div className="flex items-baseline justify-end gap-3">
            <div className="text-right">
              <div className="font-display font-mono-num text-3xl font-bold leading-none text-zinc-100 sm:text-4xl">
                {hud.speedKmh}
              </div>
              <div className="mt-0.5 text-[10px] font-medium tracking-wider text-zinc-400">
                KM/H · {hud.surfaceType === 'asphalt' ? 'ASPHALT' : 'DIRT'}
                {hud.isBoosting ? ' · NITRO' : ''}
              </div>
            </div>
            <div className="flex h-10 w-9 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 font-display font-mono-num text-lg font-bold text-amber-400">
              {gearLabel}
            </div>
          </div>
          <div className="mt-2 h-1.5 w-36 overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full transition-all duration-75 ${
                hud.isBoosting ? 'bg-sky-400' : rpmPct > 85 ? 'bg-red-500' : 'bg-amber-400'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
