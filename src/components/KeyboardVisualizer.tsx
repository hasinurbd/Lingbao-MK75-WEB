import React, { memo, useEffect, useRef, useState } from 'react';
import {
  getKeycodeDef,
  MK75_KEY_BY_ID,
  MK75_KEYS,
  MK75_TOTAL_HEIGHT_U,
  MK75_TOTAL_WIDTH_U,
} from '../data/mk75Layout';
import { KeyConflict, LayerId, MK75Profile, StudioTab } from '../types/mk75';
import {
  computeKeyRgb,
  computeSideStripGradient,
  RippleEvent,
} from '../utils/rgbEngine';

interface KeyboardVisualizerProps {
  profile: MK75Profile;
  activeLayer: LayerId;
  activeTab: StudioTab;
  isConnected: boolean;
  selectedTarget: string | null;
  pressedKeys: Set<string>;
  conflicts: KeyConflict[];
  paintColor: string;
  knobAngle: number;
  reducedMotion: boolean;
  showAllLayerBadges: boolean;
  ripplesRef: React.MutableRefObject<RippleEvent[]>;
  keyLastPressRef: React.MutableRefObject<Record<string, number>>;
  onSelectTarget: (targetId: string) => void;
  onDropKeycode: (targetId: string, keycodeId: string) => void;
  onPaintKey: (keyId: string, color: string) => void;
  onSpinKnob?: (delta: number) => void;
}

const KeyboardVisualizerComponent: React.FC<KeyboardVisualizerProps> = ({
  profile,
  activeLayer,
  activeTab,
  isConnected,
  selectedTarget,
  pressedKeys,
  conflicts,
  paintColor,
  knobAngle,
  reducedMotion,
  showAllLayerBadges,
  ripplesRef,
  keyLastPressRef,
  onSelectTarget,
  onDropKeycode,
  onPaintKey,
  onSpinKnob,
}) => {
  const [isPaintingDrag, setIsPaintingDrag] = useState(false);
  const [hoveredKeyId, setHoveredKeyId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const keyGlowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const keyCapRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const keyLegendRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const leftStripRef = useRef<HTMLDivElement | null>(null);
  const rightStripRef = useRef<HTMLDivElement | null>(null);
  const knobBtnRef = useRef<HTMLButtonElement | null>(null);

  const isPaintMode = activeTab === 'lighting' && profile.rgb.mode === 'custom_per_key';
  const isLightingPreview = activeTab === 'lighting';

  useEffect(() => {
    const handleMouseUp = () => setIsPaintingDrag(false);
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  useEffect(() => {
    const el = knobBtnRef.current;
    if (!el || !onSpinKnob) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      onSpinKnob(e.deltaY > 0 ? 18 : -18);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onSpinKnob]);

  // Lighting parameter preview renderer (local preview of configured RGB parameters)
  useEffect(() => {
    let rafId = 0;
    const startMs = performance.now();

    const clearLightingStyles = () => {
      for (const key of MK75_KEYS) {
        const glowEl = keyGlowRefs.current[key.id];
        const capEl = keyCapRefs.current[key.id];
        const legendEl = keyLegendRefs.current[key.id];
        if (glowEl) glowEl.style.boxShadow = 'none';
        if (capEl) capEl.style.borderColor = '';
        if (legendEl) legendEl.style.textShadow = '';
      }
      if (leftStripRef.current) {
        leftStripRef.current.style.background = 'transparent';
        leftStripRef.current.style.opacity = '0.2';
      }
      if (rightStripRef.current) {
        rightStripRef.current.style.background = 'transparent';
        rightStripRef.current.style.opacity = '0.2';
      }
    };

    const applyLightingFrame = (timeSec: number, nowEpoch: number) => {
      if (ripplesRef.current.length > 0) {
        ripplesRef.current = ripplesRef.current.filter((r) => nowEpoch - r.startedAt < 1500);
      }

      for (const key of MK75_KEYS) {
        const glowEl = keyGlowRefs.current[key.id];
        const capEl = keyCapRefs.current[key.id];
        const legendEl = keyLegendRefs.current[key.id];
        if (!glowEl || !capEl) continue;

        const rgb = computeKeyRgb(
          key,
          profile.rgb,
          timeSec,
          ripplesRef.current,
          keyLastPressRef.current,
          nowEpoch
        );

        const maxChan = Math.max(rgb.r, rgb.g, rgb.b);
        const alpha = maxChan > 4 ? Math.min(0.62, 0.14 + (maxChan / 255) * 0.48) : 0;

        glowEl.style.boxShadow =
          alpha > 0
            ? `0 0 14px rgba(${rgb.r},${rgb.g},${rgb.b},${(alpha * 0.65).toFixed(3)}), inset 0 0 8px rgba(${rgb.r},${rgb.g},${rgb.b},${(alpha * 0.4).toFixed(3)})`
            : 'none';

        if (maxChan > 12) {
          capEl.style.borderColor = `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.85, 0.35 + (maxChan / 255) * 0.45).toFixed(2)})`;
          if (legendEl) {
            legendEl.style.textShadow = `0 0 8px rgba(${rgb.r},${rgb.g},${rgb.b},0.45)`;
          }
        } else {
          capEl.style.borderColor = '';
          if (legendEl) {
            legendEl.style.textShadow = '';
          }
        }
      }

      if (leftStripRef.current) {
        leftStripRef.current.style.background = computeSideStripGradient(profile.rgb, timeSec, 'left');
        leftStripRef.current.style.opacity =
          profile.rgb.sideStripEnabled && profile.rgb.sideStripMode !== 'off' ? '1' : '0.2';
      }
      if (rightStripRef.current) {
        rightStripRef.current.style.background = computeSideStripGradient(profile.rgb, timeSec, 'right');
        rightStripRef.current.style.opacity =
          profile.rgb.sideStripEnabled && profile.rgb.sideStripMode !== 'off' ? '1' : '0.2';
      }
    };

    if (!isLightingPreview && !isConnected) {
      clearLightingStyles();
      return;
    }

    if (reducedMotion) {
      applyLightingFrame(0, Date.now());
      return;
    }

    const frame = (nowPerf: number) => {
      applyLightingFrame((nowPerf - startMs) / 1000, Date.now());
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [profile.rgb, reducedMotion, ripplesRef, keyLastPressRef, isLightingPreview, isConnected]);

  const activeLayerMap = profile.layers[activeLayer];
  const fnPartnerLayer: LayerId =
    activeLayer === 'macBase' || activeLayer === 'macFn' ? 'macFn' : 'winFn';
  const fnLayerMap = profile.layers[fnPartnerLayer];

  const inspectId =
    hoveredKeyId ?? (selectedTarget && selectedTarget !== 'KNOB' ? selectedTarget : null);
  const inspectKey = inspectId ? MK75_KEY_BY_ID[inspectId] : null;
  const inspectDef = inspectKey ? getKeycodeDef(activeLayerMap[inspectKey.id]) : null;
  const capsPressed = pressedKeys.has('K_CAPS');

  const conflictKeyIds = new Set(
    conflicts.filter((c) => c.keyId).map((c) => c.keyId as string)
  );

  const handleKeyCapArrowNav = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = MK75_KEYS[(idx + 1) % MK75_KEYS.length];
      keyCapRefs.current[next.id]?.focus();
      onSelectTarget(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = MK75_KEYS[(idx - 1 + MK75_KEYS.length) % MK75_KEYS.length];
      keyCapRefs.current[prev.id]?.focus();
      onSelectTarget(prev.id);
    }
  };

  return (
    <section
      aria-label="Lingbao MK75 Interactive 75% Keyboard Layout"
      className="relative w-full select-none flex flex-col items-center"
    >
      {/* CNC Gasket Chassis Frame */}
      <div
        style={{ background: 'var(--bg-chassis)' }}
        className="relative w-full max-w-[1080px] rounded-2xl border border-[var(--border-strong)] p-3.5 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.38)]"
      >
        {/* 4 Corner CNC Screws */}
        <span aria-hidden="true" className="absolute top-2.5 left-2.5 w-2 h-2 rounded-full bg-[var(--bg-plate)] border border-[var(--border-strong)]" />
        <span aria-hidden="true" className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--bg-plate)] border border-[var(--border-strong)]" />
        <span aria-hidden="true" className="absolute bottom-2.5 left-2.5 w-2 h-2 rounded-full bg-[var(--bg-plate)] border border-[var(--border-strong)]" />
        <span aria-hidden="true" className="absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--bg-plate)] border border-[var(--border-strong)]" />

        {/* Left & Right Dual RGB Light Strips */}
        <div className="absolute left-1.5 top-9 bottom-9 w-[6px] rounded-full bg-[var(--bg-plate)] p-[1px] border border-[var(--border-subtle)]">
          <div
            ref={leftStripRef}
            aria-hidden="true"
            className="w-full h-full rounded-full transition-opacity duration-200"
          />
        </div>
        <div className="absolute right-1.5 top-9 bottom-9 w-[6px] rounded-full bg-[var(--bg-plate)] p-[1px] border border-[var(--border-subtle)]">
          <div
            ref={rightStripRef}
            aria-hidden="true"
            className="w-full h-full rounded-full transition-opacity duration-200"
          />
        </div>

        {/* Top Chassis Bezel Info */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 text-[11px] font-mono text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span className="text-[var(--text-primary)] font-semibold tracking-wider">
              LINGBAO MK75
            </span>
            <span aria-hidden="true">/</span>
            <span>
              LAYER{' '}
              <span className="text-[var(--accent-primary)] font-semibold">
                {activeLayer === 'winBase'
                  ? 'WIN BASE'
                  : activeLayer === 'winFn'
                    ? 'WIN FN1'
                    : activeLayer === 'macBase'
                      ? 'MAC BASE'
                      : 'MAC FN'}
              </span>
            </span>
            {inspectKey && inspectDef && (
              <>
                <span className="hidden md:inline" aria-hidden="true">/</span>
                <span className="hidden md:inline text-[var(--text-secondary)] tabular-nums">
                  {inspectKey.id.replace('K_', '')} →{' '}
                  <span className="text-[var(--accent-primary)]">{inspectDef.label}</span>{' '}
                  <span className="text-[var(--text-muted)]">
                    (0x{inspectDef.hidCode.toString(16).toUpperCase().padStart(4, '0')})
                  </span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-3 text-[10px]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    capsPressed
                      ? 'bg-[var(--accent-primary)]'
                      : 'bg-[var(--border-strong)]'
                  }`}
                />
                CAPS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    profile.performance.winKeyLock
                      ? 'bg-[var(--accent-amber)]'
                      : 'bg-[var(--border-strong)]'
                  }`}
                />
                WIN LK
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    profile.performance.nkro
                      ? 'bg-[var(--accent-emerald)]'
                      : 'bg-[var(--border-strong)]'
                  }`}
                />
                {profile.performance.nkro ? 'NKRO' : '6KRO'}
              </span>
            </div>

            {isPaintMode ? (
              <span className="text-[var(--accent-primary)] font-semibold">
                PER-KEY BRUSH ACTIVE
              </span>
            ) : isLightingPreview ? (
              <span className="text-[var(--text-muted)]">
                LIGHTING PARAMETER PREVIEW
              </span>
            ) : !isConnected ? (
              <span className="text-[var(--accent-amber)]">
                OFFLINE DRAFT
              </span>
            ) : null}
          </div>
        </div>

        {/* Switch Plate */}
        <div
          style={{ backgroundColor: 'var(--bg-plate)' }}
          className="relative w-full rounded-xl border border-[var(--border-subtle)] shadow-[inset_0_3px_14px_rgba(0,0,0,0.4)] p-2.5 sm:p-3.5 overflow-hidden"
        >
          <div
            className="relative w-full"
            style={{ aspectRatio: `${MK75_TOTAL_WIDTH_U} / ${MK75_TOTAL_HEIGHT_U}` }}
          >
            {MK75_KEYS.map((key, idx) => {
              const leftPct = (key.xU / MK75_TOTAL_WIDTH_U) * 100;
              const topPct = (key.yU / MK75_TOTAL_HEIGHT_U) * 100;
              const widthPct = (key.widthU / MK75_TOTAL_WIDTH_U) * 100;
              const heightPct = (1 / MK75_TOTAL_HEIGHT_U) * 100;

              const assignedId = activeLayerMap[key.id];
              const assignedDef = getKeycodeDef(assignedId);
              const fnId = fnLayerMap[key.id];
              const fnDef =
                showAllLayerBadges && fnId && fnId !== 'KC_TRNS' && fnId !== 'KC_NO'
                  ? getKeycodeDef(fnId)
                  : null;

              const isSelected = selectedTarget === key.id && !isPaintMode;
              const isPressed = pressedKeys.has(key.id);
              const isDragTarget = dragOverTarget === key.id;
              const hasConflict = conflictKeyIds.has(key.id);
              const isWinLocked =
                profile.performance.winKeyLock &&
                (assignedId === 'KC_LGUI' || key.id === 'K_LWIN');

              return (
                <div
                  key={key.id}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                  }}
                  className="absolute p-[2px] sm:p-[3px]"
                >
                  <div
                    ref={(el) => {
                      keyGlowRefs.current[key.id] = el;
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[2px] sm:inset-[3px] rounded-[7px]"
                  />

                  <button
                    ref={(el) => {
                      keyCapRefs.current[key.id] = el;
                    }}
                    type="button"
                    aria-label={`Switch ${key.id.replace('K_', '')}, assigned to ${assignedDef.description}`}
                    aria-pressed={isSelected || isPressed}
                    onKeyDown={(e) => handleKeyCapArrowNav(e, idx)}
                    onMouseDown={() => {
                      if (isPaintMode) {
                        setIsPaintingDrag(true);
                        onPaintKey(key.id, paintColor);
                      }
                    }}
                    onMouseEnter={() => {
                      setHoveredKeyId(key.id);
                      if (isPaintMode && isPaintingDrag) {
                        onPaintKey(key.id, paintColor);
                      }
                    }}
                    onMouseLeave={() => {
                      setHoveredKeyId((curr) => (curr === key.id ? null : curr));
                    }}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes('text/mk75-keycode')) {
                        e.preventDefault();
                        setDragOverTarget(key.id);
                      }
                    }}
                    onDragLeave={() => {
                      setDragOverTarget((curr) => (curr === key.id ? null : curr));
                    }}
                    onDrop={(e) => {
                      const droppedCode = e.dataTransfer.getData('text/mk75-keycode');
                      setDragOverTarget(null);
                      if (droppedCode) {
                        e.preventDefault();
                        onSelectTarget(key.id);
                        onDropKeycode(key.id, droppedCode);
                      }
                    }}
                    onClick={() => {
                      if (!isPaintMode) {
                        onSelectTarget(key.id);
                      }
                    }}
                    title={`${key.id.replace('K_', '')} → ${assignedDef.label} (${assignedDef.description})`}
                    style={{
                      backgroundColor: 'var(--keycap-skirt)',
                      boxShadow: isPressed
                        ? '0 0 12px rgba(0, 229, 255, 0.45)'
                        : isSelected || isDragTarget
                          ? '0 4px 12px rgba(0, 0, 0, 0.35)'
                          : '0 3px 0 var(--keycap-shadow)',
                    }}
                    className={`group relative w-full h-full rounded-[6px] sm:rounded-[7px] border text-left transition-transform duration-75 flex flex-col overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                      isPressed
                        ? 'translate-y-[2.5px] border-[var(--accent-primary)]'
                        : isDragTarget
                          ? 'scale-[1.04] border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]'
                          : isSelected
                            ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/50'
                            : 'border-[var(--keycap-border)]'
                    }`}
                  >
                    <div
                      className="w-full h-full rounded-[4px] sm:rounded-[5px] m-[1.5px] sm:m-[2px] p-1 sm:p-1.5 flex flex-col justify-between transition-colors"
                      style={{
                        width: 'calc(100% - 3px)',
                        height: 'calc(100% - 5px)',
                        background:
                          'linear-gradient(180deg, var(--keycap-top-from) 0%, var(--keycap-top-to) 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-0.5 w-full">
                        <span
                          ref={(el) => {
                            keyLegendRefs.current[key.id] = el;
                          }}
                          className={`font-medium leading-none tracking-tight truncate max-w-full ${
                            key.widthU >= 2
                              ? 'text-[10px] sm:text-[11px]'
                              : assignedDef.label.length > 5
                                ? 'text-[8px] sm:text-[9px]'
                                : 'text-[9px] sm:text-[11px]'
                          } ${
                            isPressed || isSelected
                              ? 'text-[var(--accent-primary)]'
                              : isWinLocked
                                ? 'text-rose-500 line-through'
                                : 'text-[var(--keycap-legend)]'
                          }`}
                        >
                          {assignedDef.label}
                        </span>

                        {hasConflict && (
                          <span
                            aria-label="Key conflict"
                            className="w-1.5 h-1.5 rounded-full bg-[var(--accent-amber)] shrink-0"
                          />
                        )}
                      </div>

                      <div className="flex items-end justify-between w-full">
                        {assignedDef.subLabel ? (
                          <span className="text-[7.5px] sm:text-[8.5px] font-mono text-[var(--text-muted)] leading-none">
                            {assignedDef.subLabel}
                          </span>
                        ) : (
                          <span />
                        )}

                        {fnDef && activeLayer !== fnPartnerLayer && (
                          <span className="text-[7px] sm:text-[8px] font-mono text-[var(--accent-amber)] leading-none truncate max-w-[75%]">
                            {fnDef.label}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}

            {/* Top-Right Metallic Knurled Rotary Encoder Knob */}
            <div
              style={{
                left: `${(15.25 / MK75_TOTAL_WIDTH_U) * 100}%`,
                top: '0%',
                width: `${(1 / MK75_TOTAL_WIDTH_U) * 100}%`,
                height: `${(1 / MK75_TOTAL_HEIGHT_U) * 100}%`,
              }}
              className="absolute p-[2px] sm:p-[3px]"
            >
              <button
                ref={knobBtnRef}
                type="button"
                aria-label="Rotary Encoder Knob. Click to open Knob settings."
                aria-pressed={activeTab === 'knob' || selectedTarget === 'KNOB'}
                onClick={() => onSelectTarget('KNOB')}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('text/mk75-keycode')) {
                    e.preventDefault();
                    setDragOverTarget('KNOB');
                  }
                }}
                onDragLeave={() => {
                  setDragOverTarget((curr) => (curr === 'KNOB' ? null : curr));
                }}
                onDrop={(e) => {
                  const droppedCode = e.dataTransfer.getData('text/mk75-keycode');
                  setDragOverTarget(null);
                  if (droppedCode) {
                    e.preventDefault();
                    onSelectTarget('KNOB');
                    onDropKeycode('KNOB', droppedCode);
                  }
                }}
                title="Rotary Encoder Knob — Click to open Knob settings"
                className={`relative w-full h-full rounded-full bg-[var(--keycap-skirt)] border flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  activeTab === 'knob' || selectedTarget === 'KNOB' || dragOverTarget === 'KNOB'
                    ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/55 shadow-[0_0_20px_rgba(0,229,255,0.45)]'
                    : 'border-[var(--keycap-border)] hover:border-[var(--text-muted)]'
                }`}
              >
                <div className="w-[86%] h-[86%] rounded-full knob-knurl p-[3px] shadow-[0_4px_10px_rgba(0,0,0,0.55)] flex items-center justify-center">
                  <div
                    style={{ transform: `rotate(${knobAngle}deg)` }}
                    className="w-full h-full rounded-full bg-gradient-to-br from-[#343C4F] via-[#1C212D] to-[#11141C] border border-[#455069] shadow-inner flex items-start justify-center pt-1 transition-transform duration-150"
                  >
                    <span
                      className={`w-1 h-2 rounded-full ${
                        activeTab === 'knob' || selectedTarget === 'KNOB'
                          ? 'bg-[var(--accent-primary)] shadow-[0_0_6px_var(--accent-primary)]'
                          : 'bg-[var(--accent-amber)]'
                      }`}
                    />
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const KeyboardVisualizer = memo(KeyboardVisualizerComponent);
