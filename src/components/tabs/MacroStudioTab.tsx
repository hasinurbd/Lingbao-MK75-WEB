import React, { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Copy,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { getKeycodeDef, KEYCODES, MK75_KEY_BY_BROWSER_CODE } from '../../data/mk75Layout';
import { MacroDefinition, MacroPlaybackMode, MacroStep } from '../../types/mk75';

interface MacroStudioTabProps {
  macros: MacroDefinition[];
  isConnected: boolean;
  hasWritableInterface: boolean;
  onUpdateMacro: (macro: MacroDefinition) => void;
  onRecordStep: (macroId: string, step: MacroStep) => void;
  onUploadMacro: (macro: MacroDefinition) => void;
  onRequestClearMacro: (macro: MacroDefinition) => void;
}

const EXTRA_BROWSER_KEY_MAP: Record<string, string> = {
  NumpadEnter: 'KC_ENT',
  PrintScreen: 'KC_PSCR',
  Pause: 'KC_PAUS',
  Insert: 'KC_INS',
  MetaRight: 'KC_RCMD',
};

const MacroStudioTabComponent: React.FC<MacroStudioTabProps> = ({
  macros,
  isConnected,
  hasWritableInterface,
  onUpdateMacro,
  onRecordStep,
  onUploadMacro,
  onRequestClearMacro,
}) => {
  const [selectedId, setSelectedId] = useState<string>(macros[0]?.id ?? 'MACRO_1');
  const [isRecording, setIsRecording] = useState(false);
  const lastEventTimeRef = useRef<number | null>(null);

  const activeMacro = macros.find((m) => m.id === selectedId) ?? macros[0];
  const activeMacroId = activeMacro?.id;

  useEffect(() => {
    if (!isRecording || !activeMacroId) return;

    const mapBrowserCodeToKeycodeId = (code: string): string => {
      const mkKey = MK75_KEY_BY_BROWSER_CODE[code];
      if (mkKey) return mkKey.defaultWinBase;
      if (EXTRA_BROWSER_KEY_MAP[code]) return EXTRA_BROWSER_KEY_MAP[code];
      return 'KC_SPC';
    };

    const handleKey = (action: 'down' | 'up') => (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      ev.preventDefault();
      ev.stopPropagation();

      const now = performance.now();
      const delay = lastEventTimeRef.current
        ? Math.min(5000, Math.max(5, Math.round(now - lastEventTimeRef.current)))
        : 20;
      lastEventTimeRef.current = now;

      const keycodeId = mapBrowserCodeToKeycodeId(ev.code);
      const newStep: MacroStep = {
        id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        keycodeId,
        action,
        delayMs: delay,
      };

      onRecordStep(activeMacroId, newStep);
    };

    const onDown = handleKey('down');
    const onUp = handleKey('up');

    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
    };
  }, [isRecording, activeMacroId, onRecordStep]);

  const toggleRecord = () => {
    if (!isRecording) {
      lastEventTimeRef.current = null;
      setIsRecording(true);
    } else {
      setIsRecording(false);
    }
  };

  const handleDuplicate = () => {
    if (!activeMacro) return;
    const emptyTarget = macros.find((m) => m.id !== activeMacro.id && m.steps.length === 0);
    const target = emptyTarget ?? macros.find((m) => m.id !== activeMacro.id);
    if (!target) return;
    onUpdateMacro({
      ...target,
      name: `${activeMacro.name.slice(0, 28)} Copy`,
      playbackMode: activeMacro.playbackMode,
      steps: activeMacro.steps.map((s) => ({
        ...s,
        id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      })),
    });
    setSelectedId(target.id);
  };

  const addCustomStep = () => {
    if (!activeMacro) return;
    onUpdateMacro({
      ...activeMacro,
      steps: [
        ...activeMacro.steps,
        {
          id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          keycodeId: 'KC_A',
          action: 'down',
          delayMs: 30,
        },
      ],
    });
  };

  const updateStep = (stepId: string, patch: Partial<MacroStep>) => {
    if (!activeMacro) return;
    onUpdateMacro({
      ...activeMacro,
      steps: activeMacro.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
    });
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    if (!activeMacro) return;
    const target = index + delta;
    if (target < 0 || target >= activeMacro.steps.length) return;
    const copy = [...activeMacro.steps];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onUpdateMacro({ ...activeMacro, steps: copy });
  };

  const deleteStep = (stepId: string) => {
    if (!activeMacro) return;
    onUpdateMacro({
      ...activeMacro,
      steps: activeMacro.steps.filter((s) => s.id !== stepId),
    });
  };

  const totalDurationMs = activeMacro?.steps.reduce((acc, s) => acc + s.delayMs, 0) ?? 0;
  const selectableKeycodes = KEYCODES.filter((k) => k.category === 'basic' || k.category === 'modifiers');

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Macro Studio</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Record and edit up to 8 onboard macro sequences (14 events per hardware packet).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Macro Slots (1–8)</h3>
          <button
            type="button"
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Copy className="w-3 h-3" />
            Duplicate
          </button>
        </div>

        <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
          {macros.map((m) => {
            const active = m.id === activeMacro?.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setIsRecording(false);
                  setSelectedId(m.id);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)]/12 border-[var(--accent-primary)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{m.name}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Macro {m.index} · {m.playbackMode}
                  </div>
                </div>
                <span className="text-xs font-mono text-[var(--accent-primary)] tabular-nums shrink-0 ml-2">
                  {m.steps.length} events
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeMacro && (
        <div className="lg:col-span-8 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <input
                type="text"
                aria-label="Macro name"
                maxLength={36}
                value={activeMacro.name}
                onChange={(e) => onUpdateMacro({ ...activeMacro, name: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] w-44"
              />
              <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                {totalDurationMs} ms
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={toggleRecord}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  isRecording
                    ? 'bg-rose-500/20 border-rose-500 text-rose-600 dark:text-rose-400'
                    : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Circle className="w-3 h-3 fill-rose-500 text-rose-500" />
                    Record
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={addCustomStep}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Step
              </button>

              <button
                type="button"
                disabled={activeMacro.steps.length === 0}
                onClick={() => onRequestClearMacro(activeMacro)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>

              <button
                type="button"
                disabled={!isConnected || !hasWritableInterface || activeMacro.steps.length === 0}
                onClick={() => onUploadMacro(activeMacro)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Write Macro to Device
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[var(--text-muted)] mr-1">Playback:</span>
              {(
                [
                  { id: 'once', label: 'Play Once' },
                  { id: 'hold', label: 'Repeat While Held' },
                  { id: 'toggle', label: 'Toggle On/Off' },
                ] as Array<{ id: MacroPlaybackMode; label: string }>
              ).map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => onUpdateMacro({ ...activeMacro, playbackMode: pm.id })}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    activeMacro.playbackMode === pm.id
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>

            {isRecording ? (
              <span className="text-xs font-mono text-rose-600 dark:text-rose-400">
                Recording keystrokes... Click Stop when finished.
              </span>
            ) : activeMacro.steps.length > 14 ? (
              <span className="text-xs font-mono text-[var(--accent-amber)]">
                First 14 of {activeMacro.steps.length} events fit in one MK75 hardware slot packet.
              </span>
            ) : null}
          </div>

          {activeMacro.steps.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] py-8 px-4 text-center space-y-2">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                No macro events recorded yet
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Click Record and type on your keyboard, or click Add Step to build a sequence manually. Note: MK75 macro slot memory supports up to 14 events per upload packet.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[215px] overflow-y-auto pr-1">
              {activeMacro.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)]"
                >
                  <span className="text-[11px] font-mono text-[var(--text-muted)] w-6 tabular-nums">
                    #{idx + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      updateStep(step.id, { action: step.action === 'down' ? 'up' : 'down' })
                    }
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border w-14 text-center ${
                      step.action === 'down'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-[var(--accent-emerald)]'
                        : 'bg-amber-500/15 border-amber-500/40 text-[var(--accent-amber)]'
                    }`}
                  >
                    {step.action === 'down' ? 'DOWN' : 'UP'}
                  </button>

                  <select
                    aria-label={`Macro step ${idx + 1} keycode`}
                    value={step.keycodeId}
                    onChange={(e) => updateStep(step.id, { keycodeId: e.target.value })}
                    className="px-2 py-1 rounded bg-[var(--bg-inset)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  >
                    {selectableKeycodes.map((kc) => (
                      <option key={kc.id} value={kc.id}>
                        {kc.label} ({kc.id})
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 ml-auto">
                    <span className="text-[11px] text-[var(--text-muted)]">Delay</span>
                    <input
                      type="number"
                      aria-label={`Macro step ${idx + 1} delay milliseconds`}
                      min={0}
                      max={10000}
                      value={step.delayMs}
                      onChange={(e) =>
                        updateStep(step.id, {
                          delayMs: Math.min(10000, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-16 px-2 py-1 rounded bg-[var(--bg-inset)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--accent-primary)] text-right tabular-nums focus:outline-none focus:border-[var(--accent-primary)]"
                    />
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">ms</span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveStep(idx, -1)}
                      aria-label={`Move step ${idx + 1} up`}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeMacro.steps.length - 1}
                      onClick={() => moveStep(idx, 1)}
                      aria-label={`Move step ${idx + 1} down`}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStep(step.id)}
                      aria-label={`Delete step ${idx + 1}`}
                      title={`Remove ${getKeycodeDef(step.keycodeId).label}`}
                      className="p-1 text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};

export const MacroStudioTab = memo(MacroStudioTabComponent);
