import React, { memo } from 'react';
import {
  Download,
  HardDriveDownload,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  AppLanguage,
  AppSettings,
  AppTheme,
  BatteryPollIntervalSec,
  DeviceDiagnostics,
  LayoutDensity,
  PerformanceConfig,
  PollingRateHz,
  SleepTimerMinutes,
} from '../../types/mk75';

interface SettingsTabProps {
  settings: AppSettings;
  performance: PerformanceConfig;
  diagnostics: DeviceDiagnostics;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdatePerformance: (patch: Partial<PerformanceConfig>) => void;
  onSavePerformanceToDevice: () => void;
  onBackupProfile: () => void;
  onTriggerRestore: () => void;
  onRequestResetDevice: () => void;
  onRequestFactoryReset: () => void;
}

const POLLING_OPTIONS: PollingRateHz[] = [125, 250, 500, 1000];
const SLEEP_OPTIONS: Array<{ value: SleepTimerMinutes; label: string }> = [
  { value: 1, label: '1 min' },
  { value: 3, label: '3 min' },
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 0, label: 'Never' },
];
const BATTERY_POLL_OPTIONS: Array<{ value: BatteryPollIntervalSec; label: string }> = [
  { value: 30, label: '30s' },
  { value: 60, label: '1 min' },
  { value: 180, label: '3 min' },
  { value: 300, label: '5 min' },
  { value: 0, label: 'Manual' },
];

const SettingsTabComponent: React.FC<SettingsTabProps> = ({
  settings,
  performance,
  diagnostics,
  onUpdateSettings,
  onUpdatePerformance,
  onSavePerformanceToDevice,
  onBackupProfile,
  onTriggerRestore,
  onRequestResetDevice,
  onRequestFactoryReset,
}) => {
  const canWriteHardware = diagnostics.connected && diagnostics.hasWritableVendorInterface;

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Settings</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Manage theme preferences, language, hardware performance options, and device reset controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Device Preferences */}
        <div className="lg:col-span-6 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Device Preferences
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Polling rate, switch debounce, rollover, and power timer stored on MK75 hardware.
              </p>
            </div>
            <button
              type="button"
              disabled={!canWriteHardware}
              onClick={onSavePerformanceToDevice}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40"
            >
              <HardDriveDownload className="w-3.5 h-3.5" />
              Save to Device
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">USB / 2.4GHz Polling Rate</span>
              <span className="font-mono text-[var(--accent-primary)] tabular-nums">
                {performance.pollingRateHz} Hz
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {POLLING_OPTIONS.map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onUpdatePerformance({ pollingRateHz: hz })}
                  className={`py-2 rounded-xl text-xs font-mono border transition-colors tabular-nums ${
                    performance.pollingRateHz === hz
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)] font-semibold'
                      : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Switch Debounce</span>
              <span className="font-mono text-[var(--accent-primary)] tabular-nums">
                {performance.debounceMs} ms
              </span>
            </div>
            <input
              type="range"
              aria-label="Switch debounce milliseconds"
              min={1}
              max={20}
              step={1}
              value={performance.debounceMs}
              onChange={(e) => onUpdatePerformance({ debounceMs: Number(e.target.value) })}
              className="hw-slider w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={performance.winKeyLock}
              onClick={() => onUpdatePerformance({ winKeyLock: !performance.winKeyLock })}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs"
            >
              <span className="text-[var(--text-primary)] font-medium">Win-Key Lock</span>
              <span
                className={`font-mono ${
                  performance.winKeyLock ? 'text-[var(--accent-amber)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {performance.winKeyLock ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={performance.nkro}
              onClick={() => onUpdatePerformance({ nkro: !performance.nkro })}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs"
            >
              <span className="text-[var(--text-primary)] font-medium">Key Rollover</span>
              <span className="font-mono text-[var(--accent-primary)]">
                {performance.nkro ? 'NKRO' : '6KRO'}
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Wireless Auto-Sleep</span>
            <div className="grid grid-cols-5 gap-1.5">
              {SLEEP_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdatePerformance({ sleepTimerMin: opt.value })}
                  className={`py-2 rounded-lg text-[11px] font-mono border ${
                    performance.sleepTimerMin === opt.value
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Battery Status Polling</span>
              <span className="font-mono text-[var(--accent-primary)] tabular-nums">
                {settings.batteryPollIntervalSec === 0
                  ? 'Manual only'
                  : settings.batteryPollIntervalSec < 60
                    ? `Every ${settings.batteryPollIntervalSec}s`
                    : `Every ${settings.batteryPollIntervalSec / 60}m`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {BATTERY_POLL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateSettings({ batteryPollIntervalSec: opt.value })}
                  className={`py-2 rounded-lg text-[11px] font-mono border transition-colors ${
                    settings.batteryPollIntervalSec === opt.value
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)] font-semibold'
                      : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Longer intervals or Manual reduce wireless wakeups to extend battery life.
            </p>
          </div>
        </div>

        {/* Appearance, Language & Device Reset */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Appearance & Language
            </h2>

            {/* Dark / Light / System Theme */}
            <div className="space-y-1.5">
              <span className="text-xs text-[var(--text-secondary)]">Theme</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'dark', label: 'Dark Theme' },
                    { id: 'light', label: 'Light Theme' },
                    { id: 'system', label: 'System Theme' },
                  ] as Array<{ id: AppTheme; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: mode.id })}
                    className={`py-2 px-2 rounded-xl text-xs font-medium border transition-colors ${
                      settings.theme === mode.id
                        ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                        : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs text-[var(--text-secondary)]">Density</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['comfortable', 'compact'] as LayoutDensity[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdateSettings({ density: d })}
                      className={`py-2 rounded-xl text-xs font-medium border capitalize ${
                        settings.density === d
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                          : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settings-language" className="text-xs text-[var(--text-secondary)] block">
                  Language
                </label>
                <select
                  id="settings-language"
                  value={settings.language}
                  onChange={(e) => onUpdateSettings({ language: e.target.value as AppLanguage })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="en">English (EN)</option>
                  <option value="es">Español (ES)</option>
                  <option value="de">Deutsch (DE)</option>
                  <option value="ja">日本語 (JA)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {(
                [
                  {
                    key: 'autoSave',
                    label: 'Auto Save',
                    desc: 'Automatically sync changes to connected MK75 hardware',
                  },
                  {
                    key: 'firmwareWriteProtection',
                    label: 'Firmware Write Confirmation',
                    desc: 'Confirm before committing a full profile to onboard flash',
                  },
                  {
                    key: 'highContrast',
                    label: 'High Contrast Mode',
                    desc: 'Sharper borders and higher text legibility',
                  },
                  {
                    key: 'reducedMotion',
                    label: 'Reduced Motion',
                    desc: 'Pause continuous lighting animations',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={settings[item.key]}
                  onClick={() => onUpdateSettings({ [item.key]: !settings[item.key] })}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-left"
                >
                  <div className="pr-3">
                    <div className="text-xs font-medium text-[var(--text-primary)]">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{item.desc}</div>
                  </div>
                  <span
                    className={`w-8 h-4.5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                      settings[item.key]
                        ? 'bg-[var(--accent-primary)]/35 justify-end'
                        : 'bg-[var(--border-subtle)] justify-start'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full ${
                        settings[item.key] ? 'bg-[var(--accent-primary)]' : 'bg-[var(--text-muted)]'
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Device Reset & Profile Backup */}
          <div className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Backup & Device Reset
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBackupProfile}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Backup Profiles
                </button>
                <button
                  type="button"
                  onClick={onTriggerRestore}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Restore Backup
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestResetDevice}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-amber-500/10 border border-amber-500/35 text-[var(--accent-amber)] hover:bg-amber-500/20"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Device
                </button>
                <button
                  type="button"
                  onClick={onRequestFactoryReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/10 border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Factory Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsTab = memo(SettingsTabComponent);
