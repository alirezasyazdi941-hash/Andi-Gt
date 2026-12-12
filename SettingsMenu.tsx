import { X } from 'lucide-react';
import { useState } from 'react';
import { HardwareCapabilities } from './Renderer';
import { HudSnapshot } from './GameEngine';
import { DataCoverageReport } from './CityDataLoader';
import { GraphicsQuality } from './PostProcessing';
import { CAR_PAINT_PRESETS } from './VehicleModel';
import { TimePreset } from './DayNightSystem';
import { WeatherMode } from './WeatherSystem';

interface SettingsMenuProps {
  quality: GraphicsQuality;
  timePreset: TimePreset;
  autoCycle: boolean;
  weather: WeatherMode;
  paintHex: number;
  audioEnabled: boolean;
  steerSensitivity: number;
  cameraDistance: number;
  capabilities: HardwareCapabilities;
  coverage: DataCoverageReport;
  hud: HudSnapshot;
  onChangeQuality: (q: GraphicsQuality) => void;
  onChangeTime: (t: TimePreset) => void;
  onToggleAutoCycle: (v: boolean) => void;
  onChangeWeather: (w: WeatherMode) => void;
  onChangePaint: (hex: number) => void;
  onToggleAudio: (v: boolean) => void;
  onChangeSensitivity: (v: number) => void;
  onChangeCameraDistance: (v: number) => void;
  onResetVehicle: () => void;
  onResume: () => void;
}

export function SettingsMenu(props: SettingsMenuProps) {
  const [tab, setTab] = useState<'gameplay' | 'graphics' | 'geospatial'>('gameplay');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/90 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              Game Menu & Settings
            </h2>
            <p className="text-xs text-zinc-400">ANDIMESHK: OPEN WORLD</p>
          </div>
          <button
            type="button"
            onClick={props.onResume}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex gap-1 border-b border-zinc-800 bg-zinc-950/50 px-5 py-2">
          {(['gameplay', 'graphics', 'geospatial'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                tab === t
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              {t === 'gameplay' ? 'Vehicle & World' : t === 'graphics' ? 'Graphics & Performance' : 'Real Data & Roadmap'}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          {tab === 'gameplay' && (
            <>
              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">Time of Day</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['sunrise', 'morning', 'noon', 'sunset', 'night'] as TimePreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => props.onChangeTime(p)}
                      className={`rounded-lg border py-2 text-xs font-medium capitalize transition-colors ${
                        props.timePreset === p
                          ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <label className="mt-2.5 flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={props.autoCycle}
                    onChange={(e) => props.onToggleAutoCycle(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                  Dynamic Day / Night Progression
                </label>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">Khuzestan Weather</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['clear', 'cloudy', 'rain'] as WeatherMode[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => props.onChangeWeather(w)}
                      className={`rounded-lg border py-2 text-xs font-medium capitalize transition-colors ${
                        props.weather === w
                          ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      {w === 'rain' ? 'Rain (Wet Grip)' : w}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">Vehicle Paint Finish</div>
                <div className="flex flex-wrap gap-2">
                  {CAR_PAINT_PRESETS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => props.onChangePaint(c.hex)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                        props.paintHex === c.hex
                          ? 'border-amber-500 bg-zinc-800 text-white'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-300'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-sm border border-white/20"
                        style={{ backgroundColor: `#${c.hex.toString(16).padStart(6, '0')}` }}
                      />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex justify-between text-xs text-zinc-400">
                    <span>Steering Sensitivity</span>
                    <span className="font-mono-num">{props.steerSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.1}
                    value={props.steerSensitivity}
                    onChange={(e) => props.onChangeSensitivity(parseFloat(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-zinc-400">
                    <span>Chase Camera Distance</span>
                    <span className="font-mono-num">{props.cameraDistance.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.1}
                    value={props.cameraDistance}
                    onChange={(e) => props.onChangeCameraDistance(parseFloat(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={props.audioEnabled}
                    onChange={(e) => props.onToggleAudio(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                  Synthesized Engine & Tire Audio
                </label>
                <button
                  type="button"
                  onClick={() => {
                    props.onResetVehicle();
                    props.onResume();
                  }}
                  className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  Reset Vehicle to Nearest Road
                </button>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <>
              <div>
                <div className="mb-2 text-xs font-medium text-zinc-400">
                  Rendering Quality Profile
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => props.onChangeQuality(q)}
                      className={`rounded-lg border py-2.5 text-xs font-semibold transition-colors ${
                        props.quality === q
                          ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  HIGH & ULTRA enable UnrealBloom post-processing and higher shadow/streaming radii on hardware GPUs. Software WebGL automatically caps shadows & multi-pass bloom for stability.
                </p>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 text-xs">
                <div className="mb-2 font-semibold text-zinc-200">Hardware & Streaming Diagnostics</div>
                <div className="grid grid-cols-2 gap-y-1.5 text-zinc-400">
                  <span>Active Backend</span>
                  <span className="font-mono-num text-zinc-200">{props.capabilities.activeBackend}</span>
                  <span>WebGPU Available</span>
                  <span className="font-mono-num text-zinc-200">
                    {props.capabilities.webGpuSupported ? 'Yes (WebGL2 Active)' : 'No'}
                  </span>
                  <span>GPU / Renderer</span>
                  <span className="truncate font-mono-num text-zinc-200">{props.capabilities.rendererLabel}</span>
                  <span>Frame Rate</span>
                  <span className="font-mono-num text-zinc-200">{props.hud.fps} FPS</span>
                  <span>Render Scale</span>
                  <span className="font-mono-num text-zinc-200">
                    {Math.round(props.hud.resolutionScale * 100)}%
                  </span>
                  <span>Streamed Sectors</span>
                  <span className="font-mono-num text-zinc-200">
                    {props.hud.streaming.activeSectors} active / {props.hud.streaming.cachedSectors} cached
                  </span>
                </div>
              </div>
            </>
          )}

          {tab === 'geospatial' && (
            <div className="space-y-4 text-xs text-zinc-300">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5">
                <div className="mb-2 font-semibold text-zinc-100">
                  Real Geographic Coverage — {props.coverage.city}
                </div>
                <div className="grid grid-cols-2 gap-y-1.5 text-zinc-400">
                  <span>Map Data Source</span>
                  <span className="text-zinc-200">{props.coverage.source}</span>
                  <span>Real OSM Road Segments</span>
                  <span className="font-mono-num text-zinc-200">{props.coverage.roadSegments}</span>
                  <span>Named Iranian Streets</span>
                  <span className="font-mono-num text-zinc-200">{props.coverage.namedRoads}</span>
                  <span>Explicit OSM Buildings</span>
                  <span className="font-mono-num text-zinc-200">
                    {props.coverage.osmBuildings} (+ procedural block fill)
                  </span>
                  <span>Parks & Landuse Zones</span>
                  <span className="font-mono-num text-zinc-200">{props.coverage.parksAndZones}</span>
                  <span>Trans-Iranian Railway Ways</span>
                  <span className="font-mono-num text-zinc-200">{props.coverage.railways}</span>
                  <span>SRTM DEM Samples</span>
                  <span className="font-mono-num text-zinc-200">{props.coverage.demPoints}</span>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 leading-relaxed text-zinc-400">
                <div className="mb-1 font-semibold text-zinc-200">Data Honesty & Licensing</div>
                Street geometry, road classifications, railway lines, parks, and 116 mapped building footprints come from OpenStreetMap contributors (ODbL 1.0). Terrain elevation comes from Open-Elevation SRTM data. Because OSM building coverage in Andimeshk is incomplete, unmapped urban blocks are populated with deterministic Khuzestan architectural buildings aligned to real OSM street setbacks.
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-zinc-800 bg-zinc-950/60 px-5 py-3">
          <button
            type="button"
            onClick={props.onResume}
            className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Resume Driving
          </button>
        </div>
      </div>
    </div>
  );
}
