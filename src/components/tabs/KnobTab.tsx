import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Disc,
  HardDriveDownload,
  MousePointerClick,
  RotateCcw,
  RotateCw,
  Search,
  Timer,
  Volume2,
  Zap,
} from 'lucide-react';
import { getKeycodeDef, KEYCODES } from '../../data/mk75Layout';
import { KnobBinding, LayerId, MacroDefinition, MK75Profile } from '../../types/mk75';

interface KnobTabProps {
  profile: MK75Profile;
  activeLayer: LayerId;
  macros: MacroDefinition[];
  isConnected: boolean;
  hasWritableInterface: boolean;
  knobAngle: number;
  onChangeLayer: (layer: LayerId) => void;
  onBindKnob: (slot: keyof KnobBinding, keycodeId: string) => void;
  onApplyPreset: (binding: KnobBinding) => void;
  onSaveKnobToDevice: () => void;
  onSpinKnobPreview: (delta: number) => void;
}

const LAYERS: Array<{ id: LayerId; label: string }> = [
  { id: 'winBase', label: 'Win Base' },
  { id: 'winFn', label: 'Win Fn1' },
  { id: 'macBase', label: 'Mac Base' },
  { id: 'macFn', label: 'Mac Fn' },
];

const KNOB_PRESETS: Array<{ name: string; desc: string; binding: KnobBinding }> = [
  {
    name: 'Volume Control',
    desc: 'Vol- / Vol+ / Mute / Next / Play',
    binding: {
      ccw: 'KC_VOLD',
      cw: 'KC_VOLU',
      press: 'KC_MUTE',
      doubleClick: 'KC_MNXT',
      longPress: 'KC_MPLY',
    },
  },
  {
    name: 'Media Transport',
    desc: 'Prev / Next / Play / Stop / Mute',
    binding: {
      ccw: 'KC_MPRV',
      cw: 'KC_MNXT',
      press: 'KC_MPLY',
      doubleClick: 'KC_MSTP',
      longPress: 'KC_MUTE',
    },
  },
  {
    name: 'RGB Backlight',
    desc: 'Bri- / Bri+ / Mode / Color / Side',
    binding: {
      ccw: 'MK_RGBD',
      cw: 'MK_RGBU',
      press: 'MK_RGBM',
      doubleClick: 'MK_RGBC',
      longPress: 'MK_SIDE',
    },
  },
  {
    name: 'Screen Brightness',
    desc: 'Scr- / Scr+ / Play / Next / Mute',
    binding: {
      ccw: 'KC_BRID',
      cw: 'KC_BRIU',
      press: 'KC_MPLY',
      doubleClick: 'KC_MNXT',
      longPress: 'KC_MUTE',
    },
  },
];

const MEDIA_ACTIONS = [
  'KC_VOLU',
  'KC_VOLD',
  'KC_MUTE',
  'KC_MPLY',
  'KC_MNXT',
  'KC_MPRV',
  'KC_MSTP',
  'KC_BRIU',
  'KC_BRID',
  'MK_RGBU',
  'MK_RGBD',
  'MK_RGBM',
];

const SLOT_METADATA: Array<{
  slot: keyof KnobBinding;
  title: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { slot: 'ccw', title: 'Rotate Left', hint: 'Counter-clockwise turn', icon: RotateCcw },
  { slot: 'cw', title: 'Rotate Right', hint: 'Clockwise turn', icon: RotateCw },
  { slot: 'press', title: 'Click', hint: 'Single encoder press', icon: ArrowDownToLine },
  { slot: 'doubleClick', title: 'Double Click', hint: 'Rapid double press', icon: MousePointerClick },
  { slot: 'longPress', title: 'Long Press', hint: 'Hold > 500ms', icon: Timer },
];

const KnobTabComponent: React.FC<KnobTabProps> = ({
  profile,
  activeLayer,
  macros,
  isConnected,
  hasWritableInterface,
  knobAngle,
  onChangeLayer,
  onBindKnob,
  onApplyPreset,
  onSaveKnobToDevice,
  onSpinKnobPreview,
}) => {
  const [activeSlot, setActiveSlot] = useState<keyof KnobBinding>('ccw');
  const [pickerTab, setPickerTab] = useState<'media' | 'macros' | 'custom'>('media');
  const [searchQuery, setSearchQuery] = useState('');
  const dialRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = dialRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      onSpinKnobPreview(e.deltaY > 0 ? 24 : -24);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onSpinKnobPreview]);

  const currentKnob = profile.knob[activeLayer];
  const activeAssignedId = currentKnob[activeSlot] ?? 'KC_NO';
  const activeAssignedDef = getKeycodeDef(activeAssignedId);
  const activeSlotMeta = SLOT_METADATA.find((s) => s.slot === activeSlot) ?? SLOT_METADATA[0];

  const customKeycodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KEYCODES.filter((kc) => {
      if (kc.id.startsWith('MACRO_')) return false;
      if (!q) return true;
      return (
        kc.label.toLowerCase().includes(q) ||
        kc.description.toLowerCase().includes(q) ||
        kc.id.toLowerCase().includes(q)
      );
    });
  }, [searchQuery]);

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Rotary Knob</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Configure Rotate Left, Rotate Right, Click, Double Click, and Long Press for {profile.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Knob Layer Selection"
            className="flex flex-wrap items-center gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-subtle)]"
          >
            {LAYERS.map((layer) => {
              const active = activeLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeLayer(layer.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {layer.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!isConnected || !hasWritableInterface}
            onClick={onSaveKnobToDevice}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 whitespace-nowrap"
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            Save Knob to Device
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Rotary Dial & 5 Encoder Actions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-5">
            {/* Tactile CNC Dial Centerpiece */}
            <div className="rounded-xl bg-[var(--bg-inset)] border border-[var(--border-subtle)] p-5 flex flex-col items-center gap-4">
              <div className="w-full flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)] font-medium">
                  Editing: <span className="text-[var(--text-primary)]">{activeSlotMeta.title}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlot('ccw');
                      onSpinKnobPreview(-30);
                    }}
                    aria-label="Preview rotate left"
                    className="p-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlot('cw');
                      onSpinKnobPreview(30);
                    }}
                    aria-label="Preview rotate right"
                    className="p-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-6 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSlot('ccw');
                    onSpinKnobPreview(-24);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-left transition-colors ${
                    activeSlot === 'ccw'
                      ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="text-[10px] text-[var(--text-muted)]">Left</div>
                  <div className="text-xs font-mono font-semibold">
                    {getKeycodeDef(currentKnob.ccw).label}
                  </div>
                </button>

                <div
                  ref={dialRef}
                  onClick={() =>
                    setActiveSlot((curr) =>
                      curr === 'press'
                        ? 'doubleClick'
                        : curr === 'doubleClick'
                          ? 'longPress'
                          : 'press'
                    )
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveSlot((curr) =>
                        curr === 'press'
                          ? 'doubleClick'
                          : curr === 'doubleClick'
                            ? 'longPress'
                            : 'press'
                      );
                    }
                  }}
                  aria-label="Interactive MK75 rotary encoder dial"
                  className="w-24 h-24 rounded-full knob-knurl p-1.5 border-2 border-[var(--border-strong)] shadow-[0_14px_30px_rgba(0,0,0,0.45)] cursor-pointer flex items-center justify-center shrink-0 hover:border-[var(--accent-primary)] transition-colors"
                >
                  <div
                    style={{ transform: `rotate(${knobAngle}deg)` }}
                    className="w-full h-full rounded-full bg-gradient-to-br from-[#343C4F] via-[#1C212D] to-[#11141C] border border-[#4A556E] flex items-start justify-center pt-2 transition-transform duration-150"
                  >
                    <span className="w-1.5 h-3.5 rounded-full bg-[var(--accent-primary)] shadow-[0_0_8px_var(--accent-primary)]" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSlot('cw');
                    onSpinKnobPreview(24);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-right transition-colors ${
                    activeSlot === 'cw'
                      ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="text-[10px] text-[var(--text-muted)]">Right</div>
                  <div className="text-xs font-mono font-semibold">
                    {getKeycodeDef(currentKnob.cw).label}
                  </div>
                </button>
              </div>
            </div>

            {/* 5 Encoder Action Slots */}
            <div className="space-y-2">
              {SLOT_METADATA.map((item) => {
                const Icon = item.icon;
                const bound = getKeycodeDef(currentKnob[item.slot]);
                const active = activeSlot === item.slot;
                return (
                  <button
                    key={item.slot}
                    type="button"
                    onClick={() => setActiveSlot(item.slot)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {item.hint}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                        {bound.label}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                        0x{bound.hidCode.toString(16).toUpperCase().padStart(4, '0')}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Presets */}
          <div className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-3">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              Quick Presets ({LAYERS.find((l) => l.id === activeLayer)?.label})
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {KNOB_PRESETS.map((preset) => {
                const isMatch =
                  currentKnob.cw === preset.binding.cw &&
                  currentKnob.ccw === preset.binding.ccw &&
                  currentKnob.press === preset.binding.press &&
                  currentKnob.doubleClick === preset.binding.doubleClick &&
                  currentKnob.longPress === preset.binding.longPress;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => onApplyPreset(preset.binding)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isMatch
                        ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {preset.name}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1 truncate">
                      {preset.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Action Assignment Picker */}
        <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setPickerTab('media')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    pickerTab === 'media'
                      ? 'bg-[var(--bg-panel)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Media & Volume
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('macros')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    pickerTab === 'macros'
                      ? 'bg-[var(--bg-panel)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Macro Trigger
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('custom')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    pickerTab === 'custom'
                      ? 'bg-[var(--bg-panel)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Disc className="w-3.5 h-3.5" />
                  Custom Keycode
                </button>
              </div>

              {pickerTab === 'custom' && (
                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="Search custom keycodes"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search keycodes..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              )}
            </div>

            {pickerTab === 'media' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {MEDIA_ACTIONS.map((codeId) => {
                  const kc = getKeycodeDef(codeId);
                  const selected = activeAssignedId === kc.id;
                  return (
                    <button
                      key={kc.id}
                      type="button"
                      onClick={() => onBindKnob(activeSlot, kc.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                          : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{kc.label}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {kc.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {pickerTab === 'macros' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {macros.map((m) => {
                  const selected = activeAssignedId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onBindKnob(activeSlot, m.id)}
                      className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                        selected
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          Macro {m.index}: {m.name}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                          {m.steps.length} events · {m.playbackMode}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--accent-primary)] shrink-0 ml-2">
                        {m.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {pickerTab === 'custom' && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-[380px] overflow-y-auto pr-1">
                {customKeycodes.map((kc) => {
                  const selected = activeAssignedId === kc.id;
                  return (
                    <button
                      key={kc.id}
                      type="button"
                      onClick={() => onBindKnob(activeSlot, kc.id)}
                      title={kc.description}
                      className={`h-12 px-2.5 rounded-lg border text-left flex flex-col justify-between py-1.5 transition-colors ${
                        selected
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                          : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60'
                      }`}
                    >
                      <span className="text-[11px] font-medium truncate w-full">{kc.label}</span>
                      <span className="text-[9px] font-mono text-[var(--text-muted)] tabular-nums">
                        0x{kc.hidCode.toString(16).toUpperCase().padStart(4, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Slot Summary & Clear Footer */}
          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-primary)]">{activeSlotMeta.title}:</span>{' '}
              {activeAssignedDef.description}{' '}
              <span className="font-mono text-[11px]">({activeAssignedDef.id})</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onBindKnob(activeSlot, 'KC_NO')}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Disable
              </button>
              <button
                type="button"
                onClick={() => onBindKnob(activeSlot, 'KC_TRNS')}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Transparent
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const KnobTab = memo(KnobTabComponent);
