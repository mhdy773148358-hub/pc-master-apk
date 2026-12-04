import React, { useEffect, useRef, useState } from 'react';
import { Mouse, Pointer } from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { AudioEngine } from '../../core/AudioEngine';
import {
  cancelVirtualPointerDrag,
  dispatchVirtualLeftDown,
  dispatchVirtualLeftRelease,
  dispatchVirtualMove,
  dispatchVirtualRightClick,
} from '../../core/VirtualPointerEngine';

export const VirtualTouchpad: React.FC = () => {
  const language = useSimulatorStore((s) => s.language);
  const externalMouseConnected = useSimulatorStore(
    (s) => s.hardware.externalMouseConnected,
  );
  const toggleExternalMouse = useSimulatorStore((s) => s.toggleExternalMouse);
  const moveVirtualCursor = useSimulatorStore((s) => s.moveVirtualCursor);
  const markRightClickOpened = useSimulatorStore((s) => s.markRightClickOpened);
  const inspectHardwarePart = useSimulatorStore((s) => s.inspectHardwarePart);

  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const movedDistRef = useRef(0);
  const leftDownAtRef = useRef(0);
  const leftActiveRef = useRef(false);
  const rightActiveRef = useRef(false);
  const [activeBtn, setActiveBtn] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    const releaseStuck = () => {
      lastPosRef.current = null;
      if (leftActiveRef.current) {
        leftActiveRef.current = false;
        dispatchVirtualLeftRelease(false);
      }
      rightActiveRef.current = false;
      setActiveBtn(null);
      cancelVirtualPointerDrag();
    };
    window.addEventListener('pointercancel', releaseStuck);
    window.addEventListener('blur', releaseStuck);
    return () => {
      window.removeEventListener('pointercancel', releaseStuck);
      window.removeEventListener('blur', releaseStuck);
    };
  }, []);

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    movedDistRef.current = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lastPosRef.current) return;
    const dxPx = e.clientX - lastPosRef.current.x;
    const dyPx = e.clientY - lastPosRef.current.y;
    movedDistRef.current += Math.hypot(dxPx, dyPx);
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    moveVirtualCursor(dxPx * 0.45, dyPx * 0.58);
    dispatchVirtualMove();
  };

  const handlePadPointerUp = () => {
    const dist = movedDistRef.current;
    lastPosRef.current = null;
    if (dist < 7) {
      AudioEngine.playMouseClick();
      dispatchVirtualLeftDown();
      dispatchVirtualLeftRelease(true);
    }
  };

  const handleLeftDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (leftActiveRef.current) return;
    leftActiveRef.current = true;
    setActiveBtn('left');
    AudioEngine.playMouseClick();
    leftDownAtRef.current = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dispatchVirtualLeftDown();
    inspectHardwarePart(externalMouseConnected ? 'external_mouse' : 'touchpad');
  };

  const handleLeftUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!leftActiveRef.current) return;
    leftActiveRef.current = false;
    setActiveBtn(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const heldMs = performance.now() - leftDownAtRef.current;
    dispatchVirtualLeftRelease(heldMs < 1200);
  };

  const handleRightDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    rightActiveRef.current = true;
    setActiveBtn('right');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleRightUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!rightActiveRef.current) return;
    rightActiveRef.current = false;
    setActiveBtn(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    AudioEngine.playMouseClick();
    markRightClickOpened();
    dispatchVirtualRightClick();
  };

  return (
    <div className="bg-[#111722] border border-slate-700/80 rounded-xl p-3 flex flex-col justify-between gap-2.5 select-none h-full">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
        <span className="flex items-center gap-1.5 font-semibold">
          {externalMouseConnected ? (
            <Mouse className="w-4 h-4 text-sky-400" />
          ) : (
            <Pointer className="w-4 h-4 text-sky-400" />
          )}
          <span>
            {externalMouseConnected
              ? language === 'ar'
                ? 'الفأرة الخارجية نشطة'
                : 'External Mouse Active'
              : language === 'ar'
              ? 'لوحة اللمس (Touchpad)'
              : 'Touchpad'}
          </span>
        </span>
        <button
          type="button"
          onClick={() => toggleExternalMouse()}
          className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
            externalMouseConnected
              ? 'bg-sky-600 text-white'
              : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
          }`}
        >
          {externalMouseConnected
            ? language === 'ar'
              ? 'فصل الفأرة'
              : 'Unplug Mouse'
            : language === 'ar'
            ? 'توصيل فأرة'
            : 'Connect Mouse'}
        </button>
      </div>

      {/* Enlarged Precision Touch Surface */}
      <div
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePadPointerMove}
        onPointerUp={handlePadPointerUp}
        onPointerCancel={() => {
          lastPosRef.current = null;
          cancelVirtualPointerDrag();
        }}
        className="h-36 sm:h-44 rounded-xl bg-slate-900/95 border-2 border-slate-600/80 hover:border-sky-400/70 transition-colors flex items-center justify-center text-xs text-slate-300 font-medium cursor-crosshair touch-none px-3 text-center"
      >
        {language === 'ar'
          ? 'اسحب هنا لتحريك المؤشر (انقر للنقر الأيسر)'
          : 'Drag here to move cursor (tap to click)'}
      </div>

      {/* Enlarged Responsive Left & Right Click Pad Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onPointerDown={handleLeftDown}
          onPointerUp={handleLeftUp}
          onPointerCancel={() => {
            if (leftActiveRef.current) {
              leftActiveRef.current = false;
              setActiveBtn(null);
              dispatchVirtualLeftRelease(false);
            }
          }}
          className={`py-3.5 rounded-lg border text-xs sm:text-sm font-bold transition-colors touch-none ${
            activeBtn === 'left'
              ? 'bg-sky-600 border-sky-400 text-white shadow-inner'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'
          }`}
        >
          {language === 'ar' ? 'نقر أيسر (L)' : 'Left Click (L)'}
        </button>
        <button
          type="button"
          onPointerDown={handleRightDown}
          onPointerUp={handleRightUp}
          onPointerCancel={() => {
            rightActiveRef.current = false;
            setActiveBtn(null);
          }}
          onContextMenu={(e) => e.preventDefault()}
          className={`py-3.5 rounded-lg border text-xs sm:text-sm font-bold transition-colors touch-none ${
            activeBtn === 'right'
              ? 'bg-sky-600 border-sky-400 text-white shadow-inner'
              : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'
          }`}
        >
          {language === 'ar' ? 'نقر أيمن (R)' : 'Right Click (R)'}
        </button>
      </div>
    </div>
  );
};

