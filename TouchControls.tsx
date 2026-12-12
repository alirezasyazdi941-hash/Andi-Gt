import { useCallback, useRef, useState } from 'react';
import { TouchControlState } from './VehicleController';

interface TouchControlsProps {
  onChange: (state: Partial<TouchControlState>) => void;
}

export function TouchControls({ onChange }: TouchControlsProps) {
  const [leftPressed, setLeftPressed] = useState(false);
  const [rightPressed, setRightPressed] = useState(false);
  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);
  const [handbrakePressed, setHandbrakePressed] = useState(false);
  const [boostPressed, setBoostPressed] = useState(false);

  const steerRef = useRef({ left: false, right: false });

  const syncSteer = useCallback(
    (left: boolean, right: boolean) => {
      steerRef.current = { left, right };
      setLeftPressed(left);
      setRightPressed(right);
      const val = (left ? 1 : 0) - (right ? 1 : 0);
      onChange({ steer: val });
    },
    [onChange]
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-6">
      {/* Left Cluster: Steering Pads */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Steer Left"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            syncSteer(true, steerRef.current.right);
          }}
          onPointerUp={() => syncSteer(false, steerRef.current.right)}
          onPointerCancel={() => syncSteer(false, steerRef.current.right)}
          className={`flex h-16 w-16 items-center justify-center rounded-xl border text-xl font-bold transition-transform active:scale-95 ${
            leftPressed
              ? 'border-amber-400 bg-amber-500/30 text-amber-200'
              : 'border-zinc-700 bg-zinc-950/88 text-zinc-100'
          }`}
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Steer Right"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            syncSteer(steerRef.current.left, true);
          }}
          onPointerUp={() => syncSteer(steerRef.current.left, false)}
          onPointerCancel={() => syncSteer(steerRef.current.left, false)}
          className={`flex h-16 w-16 items-center justify-center rounded-xl border text-xl font-bold transition-transform active:scale-95 ${
            rightPressed
              ? 'border-amber-400 bg-amber-500/30 text-amber-200'
              : 'border-zinc-700 bg-zinc-950/88 text-zinc-100'
          }`}
        >
          ▶
        </button>
      </div>

      {/* Right Cluster: Nitro, Handbrake, Brake/Reverse, Throttle */}
      <div className="pointer-events-auto flex items-end gap-2">
        <button
          type="button"
          aria-label="Nitro Boost"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBoostPressed(true);
            onChange({ boost: true });
          }}
          onPointerUp={() => {
            setBoostPressed(false);
            onChange({ boost: false });
          }}
          onPointerCancel={() => {
            setBoostPressed(false);
            onChange({ boost: false });
          }}
          className={`flex h-14 w-14 items-center justify-center rounded-xl border text-[11px] font-bold tracking-wide transition-transform active:scale-95 ${
            boostPressed
              ? 'border-sky-400 bg-sky-600/40 text-sky-100'
              : 'border-zinc-700 bg-zinc-950/88 text-sky-300'
          }`}
        >
          NOS
        </button>

        <button
          type="button"
          aria-label="Handbrake"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setHandbrakePressed(true);
            onChange({ handbrake: true });
          }}
          onPointerUp={() => {
            setHandbrakePressed(false);
            onChange({ handbrake: false });
          }}
          onPointerCancel={() => {
            setHandbrakePressed(false);
            onChange({ handbrake: false });
          }}
          className={`flex h-14 w-14 items-center justify-center rounded-xl border text-[11px] font-semibold tracking-wide transition-transform active:scale-95 ${
            handbrakePressed
              ? 'border-red-400 bg-red-600/40 text-red-100'
              : 'border-zinc-700 bg-zinc-950/88 text-zinc-200'
          }`}
        >
          DRIFT
        </button>

        <button
          type="button"
          aria-label="Brake and Reverse"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBrakePressed(true);
            onChange({ brake: 1 });
          }}
          onPointerUp={() => {
            setBrakePressed(false);
            onChange({ brake: 0 });
          }}
          onPointerCancel={() => {
            setBrakePressed(false);
            onChange({ brake: 0 });
          }}
          className={`flex h-16 w-16 items-center justify-center rounded-xl border text-xs font-semibold tracking-wide transition-transform active:scale-95 ${
            brakePressed
              ? 'border-red-400 bg-red-600/40 text-red-100'
              : 'border-zinc-700 bg-zinc-950/88 text-zinc-200'
          }`}
        >
          BRAKE
        </button>

        <button
          type="button"
          aria-label="Accelerate"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setGasPressed(true);
            onChange({ throttle: 1 });
          }}
          onPointerUp={() => {
            setGasPressed(false);
            onChange({ throttle: 0 });
          }}
          onPointerCancel={() => {
            setGasPressed(false);
            onChange({ throttle: 0 });
          }}
          className={`flex h-20 w-16 items-center justify-center rounded-xl border text-xs font-bold tracking-wide transition-transform active:scale-95 ${
            gasPressed
              ? 'border-emerald-400 bg-emerald-600/40 text-emerald-100'
              : 'border-zinc-700 bg-zinc-950/88 text-emerald-300'
          }`}
        >
          GAS
        </button>
      </div>
    </div>
  );
}
