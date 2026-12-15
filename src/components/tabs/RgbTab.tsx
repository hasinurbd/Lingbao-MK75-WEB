import React, { memo, useEffect, useRef, useState } from 'react';
import { Eraser, HardDriveDownload, Keyboard, PaintBucket } from 'lucide-react';
import { LIGHTING_MODES, MK75_KEYS, RGB_SWATCHES } from '../../data/mk75Layout';
import {
  LayerId,
  MK75Profile,
  RgbConfig,
  RgbDirection,
  RgbModeId,
  SideStripMode,
} from '../../types/mk75';
import { hexToRgb, hsvToRgb, RippleEvent, rgbToHex, rgbToHsv } from '../../utils/rgbEngine';
import { KeyboardVisualizer } from '../KeyboardVisualizer';

interface RgbTabProps {
  profile: MK75Profile;
  activeLayer: LayerId;
  paintColor: string;
  isConnected: boolean;
  hasWritableInterface: boolean;
  pressedKeys: Set<string>;
  knobAngle: number;
  reducedMotion: boolean;
  ripplesRef: React.MutableRefObject<RippleEvent[]>;
  keyLastPressRef: React.MutableRefObject<Record<string, number>>;
  onChangePaintColor: (hex: string) => void;
  onUpdateRgb: (patch: Partial<RgbConfig>) => void;
  onPaintKey: (keyId: string, hex: string) => void;
  onFillPerKey: (hex: string) => void;
  onRequestClearPerKey: () => void;
  onSaveLightingToDevice: () => void;
}

const DIRECTIONS: Array<{ id: RgbDirection; label: string }> = [
  { id: 'ltr', label: 'Left → Right' },
  { id: 'rtl', label: 'Right → Left' },
  { id: 'ttb', label: 'Up → Down' },
  { id: 'outward', label: 'Outward' },
];

const SIDE_MODES: Array<{ id: SideStripMode; label: string }> = [
  { id: 'sync', label: 'Sync with Main' },
  { id: 'static', label: 'Static Accent' },
  { id: 'neon_flow', label: 'Neon Flow' },
  { id: 'off', label: 'Off' },
];

const MODE_PREVIEW_GRADIENT: Record<RgbModeId, string> = {
  static: 'linear-gradient(90deg, #00E5FF, #00E5FF)',
  rainbow_wave: 'linear-gradient(90deg, #EF4444, #FFB020, #10B981, #00E5FF, #8B5CF6)',
  breathing: 'linear-gradient(90deg, #0B1922, #00E5FF, #0B1922)',
  reactive_ripple: 'linear-gradient(90deg, #161A23, #00E5FF, #10B981, #161A23)',
  keypress_trail: 'linear-gradient(90deg, #161A23, #00E5FF, #161A23)',
  spectrum_cycle: 'linear-gradient(90deg, #EC4899, #8B5CF6, #3B82F6, #10B981)',
  raindrop: 'linear-gradient(90deg, #0E1726, #3B82F6, #00E5FF, #0E1726)',
  aurora: 'linear-gradient(90deg, #00E5FF, #10B981, #3B82F6)',
  vertical_scan: 'linear-gradient(90deg, #161A23 35%, #00E5FF 50%, #161A23 65%)',
  vortex: 'linear-gradient(90deg, #F97316, #EC4899, #00E5FF, #10B981)',
  sine_wave: 'linear-gradient(90deg, #10B981, #00E5FF, #10B981)',
  starlight: 'linear-gradient(90deg, #161A23, #E2E8F0, #161A23, #00E5FF, #161A23)',
  neon_dual: 'linear-gradient(90deg, #00E5FF, #10B981)',
  radar_sweep: 'linear-gradient(90deg, #161A23, #00E5FF)',
  plasma_drift: 'linear-gradient(90deg, #8B5CF6, #EC4899, #FFB020, #00E5FF)',
  typewriter_burst: 'linear-gradient(90deg, #161A23, #10B981, #00E5FF)',
  custom_per_key: 'linear-gradient(90deg, #FFB020 25%, #00E5FF 25% 75%, #10B981 75%)',
  off: 'linear-gradient(90deg, #334155, #334155)',
};

const RgbTabComponent: React.FC<RgbTabProps> = ({
  profile,
  activeLayer,
  paintColor,
  isConnected,
  hasWritableInterface,
  pressedKeys,
  knobAngle,
  reducedMotion,
  ripplesRef,
  keyLastPressRef,
  onChangePaintColor,
  onUpdateRgb,
  onPaintKey,
  onFillPerKey,
  onRequestClearPerKey,
  onSaveLightingToDevice,
}) => {
  const { rgb } = profile;
  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [draggingWheel, setDraggingWheel] = useState(false);
  const [showPerKeyPainter, setShowPerKeyPainter] = useState(false);
  const [editingTarget, setEditingTarget] = useState<'primary' | 'secondary' | 'paint' | 'side'>(
    rgb.mode === 'custom_per_key' ? 'paint' : 'primary'
  );

  const activeColor =
    editingTarget === 'paint'
      ? paintColor
      : editingTarget === 'secondary'
        ? rgb.secondaryColor
        : editingTarget === 'side'
          ? rgb.sideStripColor
          : rgb.primaryColor;

  const [hexDraft, setHexDraft] = useState(activeColor);

  useEffect(() => {
    setHexDraft(activeColor);
  }, [activeColor]);

  const prevModeRef = useRef<RgbModeId>(rgb.mode);

  useEffect(() => {
    if (prevModeRef.current === rgb.mode) return;
    prevModeRef.current = rgb.mode;
    if (rgb.mode === 'custom_per_key') {
      setEditingTarget('paint');
    } else {
      setShowPerKeyPainter(false);
      setEditingTarget((curr) => (curr === 'paint' ? 'primary' : curr));
    }
  }, [rgb.mode]);

  const applyColor = (hex: string) => {
    const normalized = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (editingTarget === 'paint') onChangePaintColor(normalized);
    else if (editingTarget === 'secondary') onUpdateRgb({ secondaryColor: normalized });
    else if (editingTarget === 'side') onUpdateRgb({ sideStripColor: normalized });
    else onUpdateRgb({ primaryColor: normalized });
  };

  useEffect(() => {
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const radius = size / 2;
    const img = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.hypot(dx, dy);
        const idx = (y * size + x) * 4;
        if (dist <= radius) {
          const sat = dist / radius;
          const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
          const col = hsvToRgb(deg, sat, 1);
          img.data[idx] = col.r;
          img.data[idx + 1] = col.g;
          img.data[idx + 2] = col.b;
          img.data[idx + 3] = 255;
        } else {
          img.data[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }, []);

  const pickFromWheel = (clientX: number, clientY: number) => {
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const radius = rect.width / 2;
    const dx = clientX - rect.left - radius;
    const dy = clientY - rect.top - radius;
    const dist = Math.min(radius, Math.hypot(dx, dy));
    const sat = dist / radius;
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const col = hsvToRgb(deg, sat, 1);
    applyColor(rgbToHex(col));
  };

  const hsv = rgbToHsv(hexToRgb(activeColor));
  const indicatorAngleRad = (hsv.h * Math.PI) / 180;
  const indicatorRadiusPct = hsv.s * 48;
  const indicatorLeftPct = 50 + Math.cos(indicatorAngleRad) * indicatorRadiusPct;
  const indicatorTopPct = 50 + Math.sin(indicatorAngleRad) * indicatorRadiusPct;
  const activeModeMeta = LIGHTING_MODES.find((m) => m.id === rgb.mode);

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Lighting</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Configure MK75 firmware lighting modes, colors, brightness, speed, direction, and side light strips for {profile.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rgb.mode === 'custom_per_key' && (
            <button
              type="button"
              onClick={() => setShowPerKeyPainter((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border whitespace-nowrap ${
                showPerKeyPainter
                  ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              {showPerKeyPainter ? 'Hide Per-Key Painter' : 'Open Per-Key Painter'}
            </button>
          )}
          <button
            type="button"
            disabled={!isConnected || !hasWritableInterface}
            onClick={onSaveLightingToDevice}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 whitespace-nowrap"
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            Sync Lighting to Device
          </button>
        </div>
      </div>

      {/* Main 3-Column Lighting Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Firmware Lighting Effects */}
        <div className="lg:col-span-5 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Firmware Lighting Effects</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">{activeModeMeta?.description}</p>
            </div>
            <span className="text-xs font-mono text-[var(--accent-primary)] tabular-nums">
              0x{(activeModeMeta?.hwId ?? 0).toString(16).toUpperCase().padStart(2, '0')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
            {LIGHTING_MODES.map((mode) => {
              const active = rgb.mode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateRgb({ mode: mode.id as RgbModeId })}
                  className={`px-3 py-2.5 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                    active
                      ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="text-xs font-medium truncate w-full">{mode.name}</span>
                  <span
                    aria-hidden="true"
                    className="h-1 w-full rounded-full opacity-90"
                    style={{ background: MODE_PREVIEW_GRADIENT[mode.id] }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: HSV Color Wheel + Hex + Swatches */}
        <div className="lg:col-span-4 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-subtle)]">
              {rgb.mode === 'custom_per_key' && (
                <button
                  type="button"
                  onClick={() => setEditingTarget('paint')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                    editingTarget === 'paint'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Brush
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingTarget('primary')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                  editingTarget === 'primary'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Primary
              </button>
              <button
                type="button"
                onClick={() => setEditingTarget('secondary')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                  editingTarget === 'secondary'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Secondary
              </button>
              <button
                type="button"
                onClick={() => setEditingTarget('side')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                  editingTarget === 'side'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Side Strip
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="p-1.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-subtle)] shrink-0">
              <div
                className="relative w-32 h-32 rounded-full cursor-crosshair select-none"
                onMouseDown={(e) => {
                  setDraggingWheel(true);
                  pickFromWheel(e.clientX, e.clientY);
                }}
                onMouseMove={(e) => {
                  if (draggingWheel) pickFromWheel(e.clientX, e.clientY);
                }}
                onMouseUp={() => setDraggingWheel(false)}
                onMouseLeave={() => setDraggingWheel(false)}
              >
                <canvas ref={wheelCanvasRef} width={140} height={140} className="w-full h-full rounded-full" />
                <div
                  style={{
                    left: `${indicatorLeftPct}%`,
                    top: `${indicatorTopPct}%`,
                    backgroundColor: activeColor,
                  }}
                  className="pointer-events-none absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_8px_rgba(0,0,0,0.9)]"
                />
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              <div>
                <label htmlFor="rgb-hex-input" className="block text-[11px] text-[var(--text-muted)] mb-1">
                  Hex Color
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-md border border-[var(--border-strong)] shrink-0"
                    style={{ backgroundColor: activeColor }}
                  />
                  <input
                    id="rgb-hex-input"
                    type="text"
                    value={hexDraft}
                    onChange={(e) => {
                      const v = e.target.value;
                      setHexDraft(v);
                      if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
                        applyColor(v);
                      }
                    }}
                    maxLength={7}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {RGB_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => applyColor(swatch)}
                    aria-label={`Select color ${swatch}`}
                    style={{ backgroundColor: swatch }}
                    className={`h-5 rounded border transition-transform hover:scale-105 ${
                      activeColor.toUpperCase() === swatch
                        ? 'border-[var(--text-primary)] ring-1 ring-[var(--accent-primary)]'
                        : 'border-black/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {rgb.mode === 'custom_per_key' && (
            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                {Object.keys(rgb.perKeyColors).length} / {MK75_KEYS.length} keys painted
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onFillPerKey(paintColor)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  <PaintBucket className="w-3 h-3" />
                  Fill All
                </button>
                <button
                  type="button"
                  onClick={onRequestClearPerKey}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-rose-600 dark:hover:text-rose-400"
                >
                  <Eraser className="w-3 h-3" />
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Sliders, Direction & Dual Side Strips */}
        <div className="lg:col-span-3 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Brightness</span>
              <span className="font-mono text-[var(--accent-primary)] tabular-nums">{rgb.brightness}%</span>
            </div>
            <input
              type="range"
              aria-label="Backlight brightness"
              min={0}
              max={100}
              value={rgb.brightness}
              onChange={(e) => onUpdateRgb({ brightness: Number(e.target.value) })}
              className="hw-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Animation Speed</span>
              <span className="font-mono text-[var(--accent-primary)] tabular-nums">{rgb.speed} / 5</span>
            </div>
            <input
              type="range"
              aria-label="Animation speed"
              min={1}
              max={5}
              step={1}
              value={rgb.speed}
              onChange={(e) => onUpdateRgb({ speed: Number(e.target.value) })}
              className="hw-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono text-[var(--text-muted)] px-0.5 tabular-nums">
              <span>1</span>
              <span>2</span>
              <span>3</span>
              <span>4</span>
              <span>5</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs text-[var(--text-secondary)]">Direction</div>
            <div className="grid grid-cols-2 gap-1.5">
              {DIRECTIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onUpdateRgb({ direction: d.id })}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                    rgb.direction === d.id
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-primary)]">Dual Side Light Strips</span>
              <button
                type="button"
                onClick={() => onUpdateRgb({ sideStripEnabled: !rgb.sideStripEnabled })}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                  rgb.sideStripEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-[var(--accent-emerald)]'
                    : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                {rgb.sideStripEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SIDE_MODES.map((sm) => (
                <button
                  key={sm.id}
                  type="button"
                  disabled={!rgb.sideStripEnabled && sm.id !== 'off'}
                  onClick={() =>
                    onUpdateRgb({
                      sideStripMode: sm.id,
                      sideStripEnabled: sm.id !== 'off',
                    })
                  }
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                    rgb.sideStripMode === sm.id && rgb.sideStripEnabled
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40'
                  }`}
                >
                  {sm.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Optional On-Demand Per-Key Painter Drawer (Never shown by default) */}
      {rgb.mode === 'custom_per_key' && showPerKeyPainter && (
        <div className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Per-Key Color Matrix</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Click or drag across switches using the active brush color ({paintColor}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPerKeyPainter(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Close Painter
            </button>
          </div>

          <KeyboardVisualizer
            profile={profile}
            activeLayer={activeLayer}
            activeTab="lighting"
            isConnected={isConnected}
            selectedTarget={null}
            pressedKeys={pressedKeys}
            conflicts={[]}
            paintColor={paintColor}
            knobAngle={knobAngle}
            reducedMotion={reducedMotion}
            showAllLayerBadges={false}
            ripplesRef={ripplesRef}
            keyLastPressRef={keyLastPressRef}
            onSelectTarget={() => {}}
            onDropKeycode={() => {}}
            onPaintKey={onPaintKey}
          />
        </div>
      )}
    </div>
  );
};

export const RgbTab = memo(RgbTabComponent);
