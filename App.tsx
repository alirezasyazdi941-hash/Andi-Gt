import { useEffect, useRef, useState } from 'react';
import { GameEngine, HudSnapshot } from './GameEngine';
import { GraphicsQuality } from './PostProcessing';
import { CityMapModal } from './CityMapModal';
import { GarageModal } from './GarageModal';
import { HUD } from './HUD';
import { SettingsMenu } from './SettingsMenu';
import { StartScreen } from './StartScreen';
import { TouchControls } from './TouchControls';
import { CAR_CATALOG, CarId, IRANIAN_CARS } from './VehicleCatalog';
type IranianCarId = CarId;
import { TimePreset } from './DayNightSystem';
import { WeatherMode } from './WeatherSystem';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [gameMode, setGameMode] = useState<'menu' | 'playing' | 'paused'>('menu');
  const [mapOpen, setMapOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const [quality, setQuality] = useState<GraphicsQuality>('HIGH');
  const [selectedCarId, setSelectedCarId] = useState<IranianCarId>('dena_plus');
  const [geometricMode, setGeometricMode] = useState(false);
  const [timePreset, setTimePreset] = useState<TimePreset>('sunset');
  const [autoCycle, setAutoCycle] = useState(false);
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [paintHex, setPaintHex] = useState(CAR_CATALOG.dena_plus.defaultPaintHex);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [steerSensitivity, setSteerSensitivity] = useState(1.0);
  const [cameraDistance, setCameraDistance] = useState(1.0);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine(mountEl, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
        setGeometricMode(snapshot.geometricMode);
      },
      onPauseRequested: () => {
        setMapOpen(false);
        setGarageOpen(false);
        setGameMode((prev) => {
          const next = prev === 'playing' ? 'paused' : 'playing';
          engine.setMode(next);
          return next;
        });
      },
      onWebGlContextLost: () => setContextLost(true),
    });

    engineRef.current = engine;
    setQuality(engine.getQuality());
    setReady(true);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePlay = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode('playing');
    setGameMode('playing');
  };

  const handleResume = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode('playing');
    setGameMode('playing');
  };

  const handlePause = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode('paused');
    setGameMode('paused');
  };

  const handleOpenMap = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode('paused');
    setMapOpen(true);
  };

  const handleCloseMap = () => {
    const engine = engineRef.current;
    setMapOpen(false);
    if (engine && gameMode === 'playing') {
      engine.setMode('playing');
    }
  };

  const handleOpenGarage = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode('paused');
    setGarageOpen(true);
  };

  const handleCloseGarage = () => {
    const engine = engineRef.current;
    setGarageOpen(false);
    if (engine && gameMode === 'playing') {
      engine.setMode('playing');
    }
  };

  const handleSelectCar = (id: IranianCarId) => {
    setSelectedCarId(id);
    setPaintHex(CAR_CATALOG[id].defaultPaintHex);
    engineRef.current?.selectCar(id);
  };

  const handleToggleGeometric = (enabled: boolean) => {
    setGeometricMode(enabled);
    engineRef.current?.setGeometricMode(enabled);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {!ready && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950 text-zinc-100">
          <div className="font-display text-2xl font-bold tracking-wider">
            ANDIMESHK: OPEN WORLD
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            در حال بازسازی خیابان‌ها، خانه‌ها و ناوگان خودروهای ایرانی...
          </p>
        </div>
      )}

      {contextLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950/95 p-6 text-center">
          <h2 className="font-display text-xl font-bold text-zinc-100">
            Graphics Context Interrupted
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            Your browser paused the 3D WebGL context. Reload the page to reinitialize the city renderer.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-zinc-950"
          >
            Reload Game
          </button>
        </div>
      )}

      {ready && gameMode === 'menu' && engineRef.current && (
        <StartScreen
          coverage={engineRef.current.coverageReport}
          quality={quality}
          selectedCarId={selectedCarId}
          geometricMode={geometricMode}
          onChangeQuality={(q) => {
            setQuality(q);
            engineRef.current?.setGraphicsQuality(q);
          }}
          onSelectCar={handleSelectCar}
          onToggleGeometric={handleToggleGeometric}
          onPlay={handlePlay}
        />
      )}

      {ready && gameMode === 'playing' && !mapOpen && !garageOpen && hud && engineRef.current && (
        <>
          <HUD
            hud={hud}
            roadNetwork={engineRef.current.roadNetwork}
            isTouchDevice={isTouchDevice}
            audioEnabled={audioEnabled}
            weather={weather}
            onCycleCamera={() => engineRef.current?.cycleCamera()}
            onResetVehicle={() => engineRef.current?.resetVehicleToNearestRoad()}
            onTogglePause={handlePause}
            onOpenMap={handleOpenMap}
            onOpenGarage={handleOpenGarage}
            onToggleAudio={() => {
              const next = !audioEnabled;
              setAudioEnabled(next);
              engineRef.current?.setAudioEnabled(next);
            }}
            onToggleHeadlights={() => {
              engineRef.current?.setHeadlights(!hud.headlightsOn);
            }}
            onToggleGeometric={() => handleToggleGeometric(!hud.geometricMode)}
            onQuickTime={(t) => {
              setTimePreset(t);
              engineRef.current?.setTimePreset(t);
            }}
            onQuickWeather={(w) => {
              setWeather(w);
              engineRef.current?.setWeatherMode(w);
            }}
          />
          {isTouchDevice && (
            <TouchControls
              onChange={(s) => engineRef.current?.updateTouchControls(s)}
            />
          )}
        </>
      )}

      {ready && mapOpen && hud && engineRef.current && (
        <CityMapModal
          roadNetwork={engineRef.current.roadNetwork}
          waypoints={engineRef.current.navigation.waypoints}
          hud={hud}
          onSelectDestination={(wp) =>
            engineRef.current?.setNavigationDestination(wp)
          }
          onTeleportTo={(wp) => {
            engineRef.current?.teleportToWaypoint(wp);
            setGameMode('playing');
            engineRef.current?.setMode('playing');
          }}
          onClose={handleCloseMap}
        />
      )}

      {ready && garageOpen && hud && engineRef.current && (
        <GarageModal
          selectedCarId={selectedCarId}
          paintHex={paintHex}
          geometricMode={geometricMode}
          activeChallengeId={hud.challenge.challenge?.id || null}
          onSelectCar={handleSelectCar}
          onChangePaint={(hex) => {
            setPaintHex(hex);
            engineRef.current?.setCarPaint(hex);
          }}
          onToggleGeometric={handleToggleGeometric}
          onRepairAndClear={() => engineRef.current?.repairAndClearWanted()}
          onStartChallenge={(c) => engineRef.current?.startChallenge(c)}
          onClose={handleCloseGarage}
        />
      )}

      {ready && gameMode === 'paused' && !mapOpen && !garageOpen && hud && engineRef.current && (
        <SettingsMenu
          quality={quality}
          timePreset={timePreset}
          autoCycle={autoCycle}
          weather={weather}
          paintHex={paintHex}
          audioEnabled={audioEnabled}
          steerSensitivity={steerSensitivity}
          cameraDistance={cameraDistance}
          capabilities={engineRef.current.capabilities}
          coverage={engineRef.current.coverageReport}
          hud={hud}
          onChangeQuality={(q) => {
            setQuality(q);
            engineRef.current?.setGraphicsQuality(q);
          }}
          onChangeTime={(t) => {
            setTimePreset(t);
            engineRef.current?.setTimePreset(t);
          }}
          onToggleAutoCycle={(v) => {
            setAutoCycle(v);
            engineRef.current?.setAutoTimeCycle(v);
          }}
          onChangeWeather={(w) => {
            setWeather(w);
            engineRef.current?.setWeatherMode(w);
          }}
          onChangePaint={(hex) => {
            setPaintHex(hex);
            engineRef.current?.setCarPaint(hex);
          }}
          onToggleAudio={(v) => {
            setAudioEnabled(v);
            engineRef.current?.setAudioEnabled(v);
          }}
          onChangeSensitivity={(v) => {
            setSteerSensitivity(v);
            engineRef.current?.setSteerSensitivity(v);
          }}
          onChangeCameraDistance={(v) => {
            setCameraDistance(v);
            engineRef.current?.setCameraDistanceScale(v);
          }}
          onResetVehicle={() => engineRef.current?.resetVehicleToNearestRoad()}
          onResume={handleResume}
        />
      )}
    </div>
  );
}
