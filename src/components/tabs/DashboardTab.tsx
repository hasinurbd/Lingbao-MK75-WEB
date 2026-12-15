import React, { memo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Disc,
  HardDriveDownload,
  Keyboard,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  ShieldAlert,
  Usb,
  Zap,
} from 'lucide-react';
import mk75ProductImg from '../../assets/images/mk75_keyboard_product_1797351148379.jpg';
import { getKeycodeDef, LIGHTING_MODES } from '../../data/mk75Layout';
import {
  DeviceDiagnostics,
  MK75Profile,
  PrimaryTab,
  SaveState,
} from '../../types/mk75';

interface DashboardTabProps {
  diagnostics: DeviceDiagnostics;
  webHidSupported: boolean;
  activeProfile: MK75Profile;
  profiles: MK75Profile[];
  autoSave: boolean;
  saveState: SaveState;
  lastSyncedAt: string | null;
  lastSaveError: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onQueryDevice: () => void;
  onSwitchProfile: (profileId: string) => void;
  onCreateProfile: () => void;
  onSaveAllToDevice: () => void;
  onNavigateTab: (tab: PrimaryTab) => void;
  onOpenKeymapEditor: () => void;
}

const DashboardTabComponent: React.FC<DashboardTabProps> = ({
  diagnostics,
  webHidSupported,
  activeProfile,
  profiles,
  autoSave,
  saveState,
  lastSyncedAt,
  lastSaveError,
  onConnect,
  onDisconnect,
  onQueryDevice,
  onSwitchProfile,
  onCreateProfile,
  onSaveAllToDevice,
  onNavigateTab,
  onOpenKeymapEditor,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const isConnecting = diagnostics.connectionState === 'connecting';
  const isSyncing = diagnostics.connectionState === 'syncing';
  const canWriteHardware = diagnostics.connected && diagnostics.hasWritableVendorInterface;
  const hasRealBattery = diagnostics.connected && diagnostics.batteryPct !== null;
  const modeMeta = LIGHTING_MODES.find((m) => m.id === activeProfile.rgb.mode);
  const knobPressDef = getKeycodeDef(activeProfile.knob.winBase.press);

  const connectionStatusText = diagnostics.connected
    ? isSyncing
      ? `Syncing via ${diagnostics.transportLabel ?? 'WebHID'}`
      : `Connected via ${diagnostics.transportLabel ?? 'WebHID'}`
    : isConnecting
      ? 'Connecting...'
      : diagnostics.connectionState === 'error'
        ? 'Connection Error'
        : 'Disconnected';

  const lastSyncLabel =
    saveState === 'saving'
      ? 'Saving'
      : saveState === 'failed'
        ? 'Save Failed'
        : saveState === 'unsaved'
          ? 'Unsaved Changes'
          : lastSyncedAt
            ? 'Saved To Device'
            : diagnostics.connected
              ? 'Ready to Sync'
              : 'Local Draft';

  const lastSyncDetail =
    saveState === 'failed'
      ? 'Retry write required'
      : lastSyncedAt
        ? `Last synced ${lastSyncedAt}`
        : autoSave
          ? 'Auto-Save enabled'
          : 'Manual save mode';

  return (
    <div className="space-y-6">
      {/* Real Hardware Error / Warning Banners */}
      {!webHidSupported && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-4 text-xs flex items-start gap-3"
        >
          <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-rose-700 dark:text-rose-300">WebHID Unsupported in Current Browser</div>
            <p className="text-[var(--text-secondary)]">
              Direct hardware communication requires desktop Google Chrome or Microsoft Edge over HTTPS.
            </p>
          </div>
        </div>
      )}

      {diagnostics.connected && !diagnostics.hasWritableVendorInterface && (
        <div
          role="alert"
          className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 text-xs">
            <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-[var(--text-primary)]">
                Read-Only HID Interface Selected
              </div>
              <p className="text-[var(--text-secondary)]">
                Reconnect and choose the MK75 vendor configuration interface (0xFF00) to write settings to hardware memory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onConnect}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-amber)] text-black whitespace-nowrap shrink-0"
          >
            Reconnect Vendor Interface
          </button>
        </div>
      )}

      {diagnostics.lastError && !diagnostics.connected && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-rose-700 dark:text-rose-300">
                {diagnostics.errorCode === 'PERMISSION_REVOKED'
                  ? 'Browser WebHID Permission Required'
                  : 'Hardware Connection Error'}
              </div>
              <p className="text-[var(--text-secondary)]">{diagnostics.lastError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Primary Hero Device Card */}
      <section className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Product Image */}
          <div className="lg:col-span-5 bg-[var(--bg-inset)] relative min-h-[220px] lg:min-h-[300px] border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)]">
            {!imgFailed ? (
              <img
                src={mk75ProductImg}
                alt="Lingbao MK75 Tri-Mode 75% Mechanical Keyboard"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[var(--text-muted)] gap-2">
                <Keyboard className="w-10 h-10 text-[var(--accent-primary)]" />
                <span className="text-xs font-mono">Lingbao MK75</span>
              </div>
            )}
          </div>

          {/* Device Status, Telemetry & Actions */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span
                  className={`font-medium ${
                    diagnostics.connected
                      ? 'text-[var(--accent-emerald)]'
                      : diagnostics.connectionState === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : isConnecting
                          ? 'text-[var(--accent-amber)]'
                          : 'text-[var(--text-muted)]'
                  }`}
                >
                  {connectionStatusText}
                </span>
                {diagnostics.vendorId && diagnostics.productId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {diagnostics.vendorId}:{diagnostics.productId}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{autoSave ? 'Auto-Save On' : 'Manual Save'}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
                {diagnostics.deviceName || 'Lingbao MK75'}
              </h1>

              <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                {diagnostics.connected
                  ? 'Connected over WebHID. Manage onboard profiles, RGB illumination, 5-action rotary encoder controls, and macros.'
                  : 'Connect your Lingbao MK75 via USB-C or 2.4GHz wireless receiver to sync profiles, lighting, rotary knob controls, and key bindings to hardware.'}
              </p>
            </div>

            {/* Hardware & Sync Summary Row */}
            <div
              className={`grid grid-cols-2 ${
                hasRealBattery ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
              } gap-4 pt-4 border-t border-[var(--border-subtle)]`}
            >
              <div>
                <div className="text-xs text-[var(--text-muted)]">Active Profile</div>
                <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 truncate">
                  {activeProfile.name}
                </div>
                <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  Onboard Slot {activeProfile.slotIndex + 1}
                </div>
              </div>

              <div>
                <div className="text-xs text-[var(--text-muted)]">Firmware</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-sm font-semibold font-mono text-[var(--text-primary)] tabular-nums">
                    {diagnostics.connected
                      ? diagnostics.firmwareVersion ?? 'Awaiting report'
                      : 'Disconnected'}
                  </span>
                  {canWriteHardware && (
                    <button
                      type="button"
                      onClick={onQueryDevice}
                      aria-label="Query firmware and battery status"
                      title="Refresh firmware and battery status"
                      className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {diagnostics.connected
                    ? diagnostics.firmwareSupported === false
                      ? 'Unsupported firmware version'
                      : '75% Exploded Layout'
                    : 'Pair via WebHID'}
                </div>
              </div>

              {hasRealBattery && (
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Battery</div>
                  <div
                    className={`text-sm font-semibold font-mono mt-0.5 tabular-nums ${
                      (diagnostics.batteryPct ?? 100) <= 20
                        ? 'text-[var(--accent-amber)]'
                        : 'text-[var(--accent-emerald)]'
                    }`}
                  >
                    {diagnostics.batteryPct}%
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {diagnostics.batteryCharging
                      ? `Charging · ${diagnostics.batteryLastUpdated ?? 'HID'}`
                      : diagnostics.batteryCharging === false
                        ? `On Battery · ${diagnostics.batteryLastUpdated ?? 'HID'}`
                        : `Firmware · ${diagnostics.batteryLastUpdated ?? 'HID'}`}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs text-[var(--text-muted)]">Last Sync Status</div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    saveState === 'failed'
                      ? 'text-rose-600 dark:text-rose-400'
                      : saveState === 'unsaved'
                        ? 'text-[var(--accent-amber)]'
                        : saveState === 'saving'
                          ? 'text-[var(--accent-primary)]'
                          : 'text-[var(--text-primary)]'
                  }`}
                >
                  {lastSyncLabel}
                </div>
                <div className="text-xs text-[var(--text-muted)] tabular-nums">{lastSyncDetail}</div>
              </div>
            </div>

            {/* Primary CTA Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!diagnostics.connected ? (
                <button
                  type="button"
                  disabled={!webHidSupported || isConnecting}
                  onClick={onConnect}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-95 disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  {isConnecting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <Usb className="w-4 h-4" />
                      Connect Keyboard
                    </>
                  )}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={!canWriteHardware || saveState === 'saving'}
                    onClick={onSaveAllToDevice}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-95 disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {saveState === 'saving' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving
                      </>
                    ) : (
                      <>
                        <HardDriveDownload className="w-4 h-4" />
                        Save To Device
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnect}
                    className="px-4 py-2.5 rounded-xl text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
                  >
                    Disconnect
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onOpenKeymapEditor}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
              >
                <Keyboard className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                Edit Key Mapping
              </button>
            </div>

            {lastSaveError && saveState === 'failed' && (
              <div className="text-xs text-rose-600 dark:text-rose-400">{lastSaveError}</div>
            )}
          </div>
        </div>
      </section>

      {/* Quick Actions (5 Production Shortcuts) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Quick Actions</h2>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {profiles.length} {profiles.length === 1 ? 'profile' : 'profiles'} saved
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <button
            type="button"
            onClick={onOpenKeymapEditor}
            className="group rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-4.5 text-left hover:border-[var(--accent-primary)] transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between w-full">
              <Keyboard className="w-5 h-5 text-[var(--accent-primary)]" />
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Open Key Mapping</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                4 layers · 82 switches
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('lighting')}
            className="group rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-4.5 text-left hover:border-[var(--accent-primary)] transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between w-full">
              <Palette className="w-5 h-5 text-[var(--accent-primary)]" />
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Open Lighting</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                {modeMeta?.name ?? activeProfile.rgb.mode} · {activeProfile.rgb.brightness}%
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('knob')}
            className="group rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-4.5 text-left hover:border-[var(--accent-primary)] transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between w-full">
              <Disc className="w-5 h-5 text-[var(--accent-primary)]" />
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Open Knob Editor</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                Click: {knobPressDef.label} · 5 actions
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('macros')}
            className="group rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-4.5 text-left hover:border-[var(--accent-primary)] transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between w-full">
              <Zap className="w-5 h-5 text-[var(--accent-primary)]" />
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Open Macros</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                8 onboard macro slots
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onCreateProfile();
              onNavigateTab('profiles');
            }}
            className="group rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-4.5 text-left hover:border-[var(--accent-primary)] transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between w-full">
              <Plus className="w-5 h-5 text-[var(--accent-primary)]" />
              <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Create Profile</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                Add new configuration
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Quick Profile Switcher */}
      <section className="rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Active & Recent Profiles</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Switch immediately or manage unlimited profiles in the Profile Library.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('profiles')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
          >
            Manage All Profiles
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.slice(0, 6).map((p) => {
            const active = p.id === activeProfile.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSwitchProfile(p.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-[var(--accent-primary)]/10 border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {p.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {p.description}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-medium shrink-0 ${
                    active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {active ? 'Active' : 'Switch'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const DashboardTab = memo(DashboardTabComponent);
