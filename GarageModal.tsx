import { useMemo, useState } from 'react';
import { Box, Flag, Wrench, X } from 'lucide-react';
import { ANDIMESHK_CHALLENGES, StreetChallenge } from './MissionSystem';
import {
  CAR_LIST,
  CarId,
  CarOrigin,
  CarSpec,
  getCarsByOrigin,
} from './VehicleCatalog';
import { CAR_PAINT_PRESETS } from './VehicleModel';

interface GarageModalProps {
  selectedCarId: CarId;
  paintHex: number;
  geometricMode: boolean;
  activeChallengeId: string | null;
  onSelectCar: (id: CarId) => void;
  onChangePaint: (hex: number) => void;
  onToggleGeometric: (v: boolean) => void;
  onRepairAndClear: () => void;
  onStartChallenge: (c: StreetChallenge | null) => void;
  onClose: () => void;
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 border-b border-zinc-800/80 py-1 text-[11px]">
      <span className="text-zinc-500">{label}</span>
      <span className="font-mono-num text-zinc-200">{value}</span>
    </div>
  );
}

export function GarageModal({
  selectedCarId,
  paintHex,
  geometricMode,
  activeChallengeId,
  onSelectCar,
  onChangePaint,
  onToggleGeometric,
  onRepairAndClear,
  onStartChallenge,
  onClose,
}: GarageModalProps) {
  const [originFilter, setOriginFilter] = useState<CarOrigin | 'all'>('all');

  const filteredCars = useMemo(() => {
    if (originFilter === 'all') return CAR_LIST;
    return getCarsByOrigin(originFilter);
  }, [originFilter]);

  const selected: CarSpec =
    CAR_LIST.find((c) => c.id === selectedCarId) ?? CAR_LIST[0];

  const paints =
    selected.availablePaints.length > 0
      ? selected.availablePaints
      : CAR_PAINT_PRESETS.map((p) => p.hex);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/90 p-4" dir="rtl">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-100">
              گاراژ خودرو · Vehicle Garage
            </h2>
            <p className="text-xs text-zinc-400">
              ۱۲ خودرو · فیلتر ایرانی/خارجی · جدول مشخصات · رنگ · مدل ساده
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

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[1.1fr_1fr]">
          {/* LEFT: list + filters */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-semibold tracking-wider text-amber-400">
                کاتالوگ خودرو
              </h3>
              <div className="mr-auto flex gap-1">
                {(['all', 'IR', 'foreign'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOriginFilter(f)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      originFilter === f
                        ? 'bg-amber-500 text-zinc-950'
                        : 'border border-zinc-700 text-zinc-400 hover:bg-zinc-800'
                    }`}
                  >
                    {f === 'all' ? 'همه' : f === 'IR' ? 'ایرانی' : 'خارجی'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid max-h-[42vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredCars.map((car) => {
                const active = car.id === selectedCarId;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectCar(car.id)}
                    className={`rounded-xl border p-3 text-right transition ${
                      active
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-zinc-100">{car.nameFa}</div>
                        <div className="text-[11px] text-zinc-400">{car.nameEn}</div>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          car.origin === 'IR'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {car.origin === 'IR' ? 'IR' : 'INT'}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] text-zinc-500">{car.tagline}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-zinc-400">
                      <span>{car.engine.powerHp} hp</span>
                      <span>·</span>
                      <span>{car.engine.peakTorqueNm} N·m</span>
                      <span>·</span>
                      <span>{car.massKg} kg</span>
                      {car.bodyStyle.simpleModel && (
                        <>
                          <span>·</span>
                          <span className="text-amber-400/90">مدل ساده</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleGeometric(!geometricMode)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  geometricMode
                    ? 'bg-amber-500 text-zinc-950'
                    : 'border border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                {geometricMode ? 'Wireframe ON' : 'مدل هندسی'}
              </button>
              <button
                type="button"
                onClick={onRepairAndClear}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
              >
                <Wrench className="h-3.5 w-3.5" />
                تعمیر
              </button>
            </div>

            <div>
              <div className="mb-2 text-[11px] font-semibold text-zinc-500">رنگ بدنه</div>
              <div className="flex flex-wrap gap-2">
                {paints.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangePaint(hex)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      paintHex === hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                    }`}
                    style={{ backgroundColor: `#${hex.toString(16).padStart(6, '0')}` }}
                    title={`#${hex.toString(16).padStart(6, '0')}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: specs + missions */}
          <div className="space-y-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-100">
                  {selected.nameFa}
                  <span className="mr-2 text-xs font-normal text-zinc-500">
                    {selected.nameEn}
                  </span>
                </h3>
                {selected.specApproximate && (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">
                    برخی ارقام تقریبی
                  </span>
                )}
              </div>
              <p className="mb-3 text-[11px] text-zinc-500">{selected.tagline}</p>

              <div className="grid grid-cols-2 gap-x-4">
                <SpecRow label="جرم" value={`${selected.massKg} kg`} />
                <SpecRow
                  label="ابعاد (م)"
                  value={`${selected.lengthM.toFixed(2)}×${selected.widthM.toFixed(2)}×${selected.heightM.toFixed(2)}`}
                />
                <SpecRow label="فاصله محور" value={`${selected.wheelbaseM.toFixed(3)} m`} />
                <SpecRow
                  label="ردپا جلو/عقب"
                  value={`${selected.trackFrontM.toFixed(3)} / ${selected.trackRearM.toFixed(3)} m`}
                />
                <SpecRow
                  label="موتور"
                  value={`${selected.engine.displacementCc} cc · ${selected.engine.cylinders} cyl · ${selected.engine.induction}`}
                />
                <SpecRow
                  label="توان / گشتاور"
                  value={`${selected.engine.powerHp} hp / ${selected.engine.peakTorqueNm} N·m`}
                />
                <SpecRow
                  label="گیربکس"
                  value={`${selected.gearbox.gears}-speed ${selected.gearbox.type}`}
                />
                <SpecRow label="محرک" value={selected.drive} />
                <SpecRow label="حداکثر سرعت" value={`${selected.topSpeedKmh} km/h`} />
                <SpecRow label="۰–۱۰۰" value={`${selected.accel0to100S.toFixed(1)} s`} />
                <SpecRow label="چسبندگی" value={selected.maxGrip.toFixed(2)} />
                <SpecRow
                  label="ارتفاع از زمین"
                  value={`${(selected.suspension.rideHeightM * 1000).toFixed(0)} mm`}
                />
                <SpecRow label="باک" value={`${selected.fuelTankL} L`} />
                <SpecRow label="دسته" value={selected.category} />
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-zinc-600" dir="ltr">
                Source: {selected.specSource}
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-amber-400">
                ماموریت‌های اندیمشک
              </h3>
              <div className="space-y-2.5">
                {ANDIMESHK_CHALLENGES.map((ch) => {
                  const isRunning = activeChallengeId === ch.id;
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-xl border p-3.5 ${
                        isRunning
                          ? 'border-amber-500 bg-amber-500/12'
                          : 'border-zinc-800 bg-zinc-950/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-zinc-100">{ch.titleFa}</div>
                          <div className="text-xs text-zinc-400">{ch.titleEn}</div>
                        </div>
                        <span className="font-mono-num text-xs text-zinc-400">
                          Par {ch.parTimeSec}s
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                        {ch.description}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onStartChallenge(isRunning ? null : ch);
                            onClose();
                          }}
                          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                            isRunning
                              ? 'border border-zinc-700 bg-zinc-900 text-zinc-200'
                              : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                          }`}
                        >
                          <Flag className="h-3.5 w-3.5" />
                          {isRunning ? 'لغو' : 'شروع ماموریت'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-zinc-800 bg-zinc-950/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-6 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
          >
            بازگشت به خیابان
          </button>
        </div>
      </div>
    </div>
  );
}
