import React, { memo, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Disc,
  GripVertical,
  HardDriveDownload,
  Keyboard,
  Layers,
  Search,
} from 'lucide-react';
import { getKeycodeDef, KEYCODES, MK75_KEY_BY_ID } from '../../data/mk75Layout';
import {
  KeycodeCategory,
  KeyConflict,
  LayerId,
  MacroDefinition,
  MK75Profile,
  SaveState,
} from '../../types/mk75';
import { RippleEvent } from '../../utils/rgbEngine';
import { KeyboardVisualizer } from '../KeyboardVisualizer';

interface KeymapTabProps {
  profile: MK75Profile;
  activeLayer: LayerId;
  selectedTarget: string | null;
  macros: MacroDefinition[];
  conflicts: KeyConflict[];
  showAllLayerBadges: boolean;
  isConnected: boolean;
  hasWritableInterface: boolean;
  saveState: SaveState;
  lastSaveError: string | null;
  pressedKeys: Set<string>;
  paintColor: string;
  knobAngle: number;
  reducedMotion: boolean;
  ripplesRef: React.MutableRefObject<RippleEvent[]>;
  keyLastPressRef: React.MutableRefObject<Record<string, number>>;
  onBackToDashboard: () => void;
  onChangeLayer: (layer: LayerId) => void;
  onSelectTarget: (targetId: string) => void;
  onBindKey: (keyId: string, keycodeId: string) => void;
  onDropKeycode: (targetId: string, keycodeId: string) => void;
  onPaintKey: (keyId: string, color: string) => void;
  onSpinKnob: (delta: number) => void;
  onToggleShowBadges: () => void;
  onRequestResetLayer: (layer: LayerId) => void;
  onSaveLayerToDevice: () => void;
  onSaveProfileToDevice: () => void;
  onOpenKnobTab: () => void;
}

const LAYERS: Array<{ id: LayerId; label: string }> = [
  { id: 'winBase', label: 'Win Base' },
  { id: 'winFn', label: 'Win Fn1' },
  { id: 'macBase', label: 'Mac Base' },
  { id: 'macFn', label: 'Mac Fn' },
];

const CATEGORIES: Array<{ id: KeycodeCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Keycodes' },
  { id: 'basic', label: 'Basic & Alpha' },
  { id: 'modifiers', label: 'Modifiers & Combos' },
  { id: 'media', label: 'Media & System' },
  { id: 'mk75', label: 'MK75 Shortcuts' },
  { id: 'layers', label: 'Layers & Macros' },
];

const KeymapTabComponent: React.FC<KeymapTabProps> = ({
  profile,
  activeLayer,
  selectedTarget,
  macros,
  conflicts,
  showAllLayerBadges,
  isConnected,
  hasWritableInterface,
  saveState,
  lastSaveError,
  pressedKeys,
  paintColor,
  knobAngle,
  reducedMotion,
  ripplesRef,
  keyLastPressRef,
  onBackToDashboard,
  onChangeLayer,
  onSelectTarget,
  onBindKey,
  onDropKeycode,
  onPaintKey,
  onSpinKnob,
  onToggleShowBadges,
  onRequestResetLayer,
  onSaveLayerToDevice,
  onSaveProfileToDevice,
  onOpenKnobTab,
}) => {
  const [activeCategory, setActiveCategory] = useState<KeycodeCategory | 'all'>('basic');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedKey =
    selectedTarget && selectedTarget !== 'KNOB' ? MK75_KEY_BY_ID[selectedTarget] : null;
  const currentAssignedKeycodeId = selectedKey
    ? profile.layers[activeLayer][selectedKey.id]
    : undefined;

  const fnPartnerLayer: LayerId =
    activeLayer === 'macBase' || activeLayer === 'macFn' ? 'macFn' : 'winFn';
  const fnKeycodeId = selectedKey ? profile.layers[fnPartnerLayer][selectedKey.id] : undefined;
  const fnDef =
    fnKeycodeId && fnKeycodeId !== 'KC_TRNS' && fnKeycodeId !== 'KC_NO'
      ? getKeycodeDef(fnKeycodeId)
      : null;

  const filteredKeycodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KEYCODES.filter((kc) => {
      if (!q && activeCategory !== 'all' && kc.category !== activeCategory) return false;
      if (!q) return true;
      return (
        kc.label.toLowerCase().includes(q) ||
        kc.description.toLowerCase().includes(q) ||
        kc.id.toLowerCase().includes(q)
      );
    }).map((kc) => {
      if (kc.id.startsWith('MACRO_')) {
        const idx = parseInt(kc.id.replace('MACRO_', ''), 10);
        const macro = macros.find((m) => m.index === idx);
        if (macro && macro.name !== `Macro ${idx}`) {
          return {
            ...kc,
            description: `Macro ${idx}: ${macro.name} (${macro.steps.length} steps)`,
          };
        }
      }
      return kc;
    });
  }, [activeCategory, searchQuery, macros]);

  const handleAssignKeycode = (keycodeId: string) => {
    if (selectedKey) {
      onBindKey(selectedKey.id, keycodeId);
    }
  };

  return (
    <div className="space-y-5">
      {/* Secondary Tool Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Dashboard
          </button>
          <div>
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              Key Mappings · {profile.name}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Click any switch or drag a keycode onto the layout to remap Slot {profile.slotIndex + 1}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleShowBadges}
            aria-pressed={showAllLayerBadges}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
              showAllLayerBadges
                ? 'bg-[var(--accent-amber)]/15 border-[var(--accent-amber)]/40 text-[var(--accent-amber)]'
                : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Fn Overlay
          </button>

          <button
            type="button"
            onClick={onOpenKnobTab}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] whitespace-nowrap shrink-0"
          >
            <Disc className="w-3.5 h-3.5" />
            Rotary Knob
          </button>

          <button
            type="button"
            onClick={() => onRequestResetLayer(activeLayer)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
          >
            Reset Layer
          </button>

          <button
            type="button"
            disabled={!isConnected || !hasWritableInterface || saveState === 'saving'}
            onClick={onSaveLayerToDevice}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            Save Layer to Device
          </button>
        </div>
      </div>

      {/* Layer Switcher & Unsaved Change Detection Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Keyboard Layers"
          className="flex flex-wrap items-center gap-1 bg-[var(--bg-inset)] p-1 rounded-xl border border-[var(--border-subtle)]"
        >
          {LAYERS.map((layer) => {
            const active = activeLayer === layer.id;
            const isFn = layer.id === 'winFn' || layer.id === 'macFn';
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeLayer(layer.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? isFn
                      ? 'bg-amber-500/15 text-[var(--accent-amber)] border border-amber-500/40'
                      : 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {layer.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            title={lastSaveError ?? undefined}
            className={`font-medium ${
              saveState === 'failed'
                ? 'text-rose-600 dark:text-rose-400'
                : saveState === 'unsaved'
                  ? 'text-[var(--accent-amber)]'
                  : saveState === 'saving'
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--accent-emerald)]'
            }`}
          >
            {saveState === 'failed'
              ? 'Could Not Save'
              : saveState === 'unsaved'
                ? 'Unsaved Changes'
                : saveState === 'saving'
                  ? 'Saving'
                  : 'Saved To Device'}
          </span>
          {(saveState === 'unsaved' || saveState === 'failed') &&
            isConnected &&
            hasWritableInterface && (
              <button
                type="button"
                onClick={onSaveProfileToDevice}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  saveState === 'failed'
                    ? 'bg-rose-600 text-white'
                    : 'bg-[var(--accent-amber)] text-black'
                }`}
              >
                {saveState === 'failed' ? 'Retry Save' : 'Commit Now'}
              </button>
            )}
        </div>
      </div>

      {/* Interactive MK75 Keyboard Stage (Secondary Tool Only) */}
      <KeyboardVisualizer
        profile={profile}
        activeLayer={activeLayer}
        activeTab="keymap"
        isConnected={isConnected}
        selectedTarget={selectedTarget}
        pressedKeys={pressedKeys}
        conflicts={conflicts}
        paintColor={paintColor}
        knobAngle={knobAngle}
        reducedMotion={reducedMotion}
        showAllLayerBadges={showAllLayerBadges}
        ripplesRef={ripplesRef}
        keyLastPressRef={keyLastPressRef}
        onSelectTarget={(targetId) => {
          onSelectTarget(targetId);
          if (targetId === 'KNOB') onOpenKnobTab();
        }}
        onDropKeycode={onDropKeycode}
        onPaintKey={onPaintKey}
        onSpinKnob={onSpinKnob}
      />

      {/* Key Conflict Detection Banner */}
      {conflicts.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
            <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0" />
            <span>
              <strong className="font-semibold">{conflicts[0].title}:</strong> {conflicts[0].detail}
              {conflicts.length > 1 ? ` (+${conflicts.length - 1} more)` : ''}
            </span>
          </div>
          {conflicts[0].keyId && (
            <button
              type="button"
              onClick={() => {
                if (conflicts[0].layer) onChangeLayer(conflicts[0].layer);
                onSelectTarget(conflicts[0].keyId!);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500/20 text-[var(--accent-amber)] hover:bg-amber-500/30"
            >
              Inspect {conflicts[0].keyId.replace('K_', '')}
            </button>
          )}
        </div>
      )}

      {/* Split Inspector + Keycode Library */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4">
          {selectedKey ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Switch {selectedKey.id.replace('K_', '')}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono tabular-nums">
                    Row {selectedKey.row} · Col {selectedKey.col} · {selectedKey.widthU}u
                  </p>
                </div>
                <span className="text-xs font-mono text-[var(--accent-primary)] tabular-nums">
                  0x
                  {getKeycodeDef(currentAssignedKeycodeId)
                    .hidCode.toString(16)
                    .toUpperCase()
                    .padStart(4, '0')}
                </span>
              </div>

              <div className="rounded-xl bg-[var(--bg-inset)] border border-[var(--border-subtle)] p-4 flex items-center gap-4">
                <div
                  className="shrink-0 h-16 rounded-lg border border-[var(--accent-primary)] p-[3px]"
                  style={{
                    width: `${Math.min(116, Math.max(64, selectedKey.widthU * 48))}px`,
                    backgroundColor: 'var(--keycap-skirt)',
                    boxShadow: '0 4px 0 var(--keycap-shadow)',
                  }}
                >
                  <div
                    className="w-full h-full rounded-[5px] p-2 flex flex-col justify-between"
                    style={{
                      background:
                        'linear-gradient(180deg, var(--keycap-top-from) 0%, var(--keycap-top-to) 100%)',
                    }}
                  >
                    <span className="text-xs font-semibold text-[var(--accent-primary)] truncate">
                      {getKeycodeDef(currentAssignedKeycodeId).label}
                    </span>
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-[var(--text-muted)]">
                        {getKeycodeDef(currentAssignedKeycodeId).subLabel ?? ''}
                      </span>
                      {fnDef && activeLayer !== fnPartnerLayer && (
                        <span className="text-[var(--accent-amber)] truncate">{fnDef.label}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {getKeycodeDef(currentAssignedKeycodeId).description}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Code: {getKeycodeDef(currentAssignedKeycodeId).id}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Matrix: R{selectedKey.row}C{selectedKey.col}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onBindKey(selectedKey.id, 'KC_NO')}
                  className="flex-1 py-2 px-3 rounded-lg text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Disable (KC_NO)
                </button>
                <button
                  type="button"
                  onClick={() => onBindKey(selectedKey.id, 'KC_TRNS')}
                  className="flex-1 py-2 px-3 rounded-lg text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Transparent (▽)
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-8 px-4 space-y-2">
              <Keyboard className="w-8 h-8 text-[var(--text-muted)]" />
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Select a Switch to Remap
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Click any keycap on the layout above, or drag a keycode tile directly onto a switch.
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
            {isConnected
              ? 'Changes stage locally and sync with Auto-Save or Write Layer.'
              : 'Offline draft: edits save locally until you connect your MK75.'}
          </div>
        </div>

        {/* Right: Searchable & Draggable Keycode Library */}
        <div className="lg:col-span-8 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setSearchQuery('');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeCategory === cat.id && !searchQuery
                      ? 'bg-[var(--bg-panel-alt)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search keycode library"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search keycodes or hex..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-7 gap-2 max-h-[255px] overflow-y-auto pr-1 pb-1">
            {filteredKeycodes.map((kc) => {
              const isAssigned = currentAssignedKeycodeId === kc.id;
              const disabled = !selectedKey;
              return (
                <button
                  key={kc.id}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/mk75-keycode', kc.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  disabled={disabled}
                  onClick={() => handleAssignKeycode(kc.id)}
                  title={`${kc.description} (Drag onto key or click to bind)`}
                  style={{
                    boxShadow: isAssigned
                      ? '0 2px 0 var(--accent-primary)'
                      : '0 2px 0 var(--keycap-shadow)',
                  }}
                  className={`group h-11 px-2 rounded-lg border text-left flex flex-col justify-between py-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                    disabled
                      ? 'bg-[var(--bg-inset)] border-[var(--border-subtle)] text-[var(--text-muted)] cursor-grab'
                      : isAssigned
                        ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                        : 'bg-[var(--bg-panel-alt)] border-[var(--keycap-border)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="text-[11px] font-medium truncate leading-tight">
                      {kc.label}
                    </span>
                    <GripVertical className="w-2.5 h-2.5 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 shrink-0" />
                  </div>
                  <span className="text-[9px] font-mono text-[var(--text-muted)] tabular-nums truncate w-full leading-none">
                    0x{kc.hidCode.toString(16).toUpperCase().padStart(4, '0')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const KeymapTab = memo(KeymapTabComponent);
