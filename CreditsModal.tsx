import { X } from 'lucide-react';

interface CreditsModalProps {
  onClose: () => void;
}

export function CreditsModal({ onClose }: CreditsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4" dir="rtl">
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3">
          <h2 className="font-display text-lg font-bold text-zinc-100">اعتبارها · Credits</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4 p-5 text-sm text-zinc-300">
          <div>
            <div className="text-xs font-semibold text-amber-400">پروژه / Project</div>
            <p className="mt-1">
              <strong>ANDIMESHK: OPEN WORLD</strong>
              <br />
              package: <span dir="ltr">yazdi-andimeshk-open-world</span>
              <br />
              Author: Alireza Pourhossein Yazdi (علیرضا پورحسین یزدی)
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-amber-400">داده نقشه</div>
            <p className="mt-1 leading-relaxed">
              © OpenStreetMap contributors — data available under the Open Database License
              (ODbL).{' '}
              <a
                className="text-sky-400 underline"
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                openstreetmap.org/copyright
              </a>
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Elevation: SRTM (US Government work / public domain). No Google Maps, Google Earth,
              or Google 3D Tiles data or imagery is used in this project.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-amber-400">دارایی‌های سه‌بعدی</div>
            <p className="mt-1 text-xs text-zinc-400">
              خودروها و عابرها فعلاً پارامتریک (کد اصلی پروژه) هستند. هر مدل خارجی فقط با لایسنس
              CC0 یا CC-BY در <span dir="ltr">ASSETS.json</span> ثبت می‌شود.
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-500">
            Registry file: ASSETS.json — keep in sync when adding textures, fonts,
            audio, or glTF.
          </div>
        </div>
      </div>
    </div>
  );
}
