import { Box, Play } from 'lucide-react';
import { DataCoverageReport } from './CityDataLoader';
import { GraphicsQuality } from './PostProcessing';
import { IRANIAN_CAR_LIST, IranianCarId } from './VehicleCatalog';

interface StartScreenProps {
  coverage: DataCoverageReport;
  quality: GraphicsQuality;
  selectedCarId: IranianCarId;
  geometricMode: boolean;
  onChangeQuality: (q: GraphicsQuality) => void;
  onSelectCar: (id: IranianCarId) => void;
  onToggleGeometric: (v: boolean) => void;
  onPlay: () => void;
}

export function StartScreen({
  coverage,
  quality,
  selectedCarId,
  geometricMode,
  onChangeQuality,
  onSelectCar,
  onToggleGeometric,
  onPlay,
}: StartScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-zinc-950/75 p-6 sm:p-10">
      {/* Top Minimal Brand Line */}
      <div className="flex items-center justify-between text-xs text-zinc-300">
        <span>32.4562° N · 48.3532° E — اندیمشک، خوزستان</span>
        <span className="font-mono-num text-zinc-400">
          {coverage.roadSegments} OSM Streets · {coverage.namedRoads} Named Roads
        </span>
      </div>

      {/* Center / Bottom-Left Primary Anchor */}
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-widest text-amber-400">
          REAL CITY. OPEN WORLD. IRANIAN FLEET.
        </p>
        <h1 className="font-display mt-2 text-4xl font-bold tracking-tight text-white sm:text-6xl">
          ANDIMESHK: OPEN WORLD
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-200 sm:text-base">
          شبیه‌ساز رانندگی جهان‌باز در خیابان‌های واقعی اندیمشک — از بلوار انقلاب و میدان امام خمینی تا کوی راه‌آهن و جاده سد دز با خودروهای ایرانی، ترافیک شهری، و تعقیب پلیسی.
        </p>

        {/* Iranian Vehicle Selector Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {IRANIAN_CAR_LIST.map((car) => (
            <button
              key={car.id}
              type="button"
              onClick={() => onSelectCar(car.id)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                selectedCarId === car.id
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                  : 'border-zinc-700/80 bg-zinc-950/80 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <div className="text-xs font-bold">{car.nameFa}</div>
              <div className="text-[10px] text-zinc-400">{car.nameEn}</div>
            </button>
          ))}
          <button
            type="button"
            onClick={() => onToggleGeometric(!geometricMode)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium ${
              geometricMode
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-zinc-700/80 bg-zinc-950/80 text-zinc-300 hover:border-zinc-500'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            حالت هندسی
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onPlay}
            className="flex items-center gap-2.5 rounded-lg bg-amber-500 px-7 py-3.5 text-sm font-bold tracking-wide text-zinc-950 shadow-lg transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Play className="h-4 w-4 fill-current" />
            شروع رانندگی · Drive Now
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-950/85 p-1">
            {(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChangeQuality(q)}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  quality === q
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quiet Controls & Data Footnote */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs text-zinc-400">
        <span>Desktop: WASD Drive, Shift Nitro, Space Drift, C Camera, G Geometric, L Lights, Esc Menu</span>
        <span>Data: OpenStreetMap (ODbL) + Open-Elevation SRTM DEM</span>
      </div>
    </div>
  );
}
