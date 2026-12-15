import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Battery,
  BatteryCharging,
  Bell,
  CheckCircle2,
  Disc,
  ExternalLink,
  HardDriveDownload,
  Keyboard,
  Layers,
  LayoutDashboard,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Redo2,
  RefreshCw,
  Settings as SettingsIcon,
  Sun,
  Undo2,
  Usb,
  Zap,
} from 'lucide-react';
import { ConfirmDialog } from './components/modals/ConfirmDialog';
import { DashboardTab } from './components/tabs/DashboardTab';
import {
  createDefaultLayerMap,
  createDefaultProfile,
  MK75_KEY_BY_BROWSER_CODE,
  MK75_KEYS,
} from './data/mk75Layout';
import { createTranslator } from './i18n/translations';
import { mk75HidService } from './services/mk75HidService';
import {
  AppSettings,
  DeviceDiagnostics,
  HidWriteResult,
  KnobBinding,
  LayerId,
  MacroDefinition,
  MacroStep,
  MK75PersistedState,
  MK75Profile,
  NotificationEntry,
  PerformanceConfig,
  PrimaryTab,
  ProfileIconId,
  RgbConfig,
  SaveState,
  StudioTab,
} from './types/mk75';
import { RippleEvent } from './utils/rgbEngine';
import {
  createBackupFile,
  createCleanInitialState,
  DEFAULT_APP_SETTINGS,
  detectKeyConflicts,
  validateAndRecoverState,
  validateBackupRestore,
  validateSettings,
} from './utils/storageValidation';

const KeymapTab = lazy(() =>
  import('./components/tabs/KeymapTab').then((m) => ({ default: m.KeymapTab }))
);
const RgbTab = lazy(() =>
  import('./components/tabs/RgbTab').then((m) => ({ default: m.RgbTab }))
);
const KnobTab = lazy(() =>
  import('./components/tabs/KnobTab').then((m) => ({ default: m.KnobTab }))
);
const MacroStudioTab = lazy(() =>
  import('./components/tabs/MacroStudioTab').then((m) => ({ default: m.MacroStudioTab }))
);
const ProfilesTab = lazy(() =>
  import('./components/tabs/ProfilesTab').then((m) => ({ default: m.ProfilesTab }))
);
const SettingsTab = lazy(() =>
  import('./components/tabs/SettingsTab').then((m) => ({ default: m.SettingsTab }))
);
const NotificationDrawer = lazy(() =>
  import('./components/modals/NotificationDrawer').then((m) => ({ default: m.NotificationDrawer }))
);

const STORAGE_KEY = 'mk75_web_driver_state_v2';
const SETTINGS_KEY = 'mk75_web_driver_settings_v2';
const MAX_HISTORY = 40;

function loadInitialState(): {
  state: MK75PersistedState;
  recoveryStatus: 'ok' | 'repaired' | 'corrupted';
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: createCleanInitialState(), recoveryStatus: 'ok' };
    const parsed = JSON.parse(raw);
    const res = validateAndRecoverState(parsed);
    return { state: res.state, recoveryStatus: res.status };
  } catch {
    return { state: createCleanInitialState(), recoveryStatus: 'corrupted' };
  }
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return validateSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

function formatClock(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}:${String(d.getSeconds()).padStart(2, '0')}`;
}

const GitHubMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.22.72-.5 0-.25-.01-1.08-.01-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.07 1.61 1.08 1.61 1.08.94 1.61 2.46 1.15 3.06.88.09-.68.37-1.15.67-1.41-2.33-.27-4.78-1.16-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.27-.47-1.34.1-2.79 0 0 .88-.28 2.89 1.08A10.1 10.1 0 0 1 12 6.58c.89 0 1.79.12 2.63.35 2.01-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.79.67.73 1.08 1.67 1.08 2.82 0 4.04-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96 0 1.41-.01 2.55-.01 2.9 0 .28.19.61.73.5A10.5 10.5 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
  </svg>
);

type ConfirmPromptState = {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'warn';
  onConfirm: () => void;
} | null;

type PendingSyncJob =
  | { kind: 'key'; slotIndex: number; layer: LayerId; keyId: string; keycodeId: string }
  | { kind: 'knob'; slotIndex: number; layer: LayerId; binding: KnobBinding }
  | { kind: 'rgb'; slotIndex: number; rgb: RgbConfig }
  | { kind: 'per_key'; slotIndex: number; perKeyColors: Record<string, string> }
  | { kind: 'performance'; slotIndex: number; performance: PerformanceConfig }
  | { kind: 'macro'; slotIndex: number; macro: MacroDefinition };

export default function App() {
  const initialLoad = useMemo(() => loadInitialState(), []);
  const [state, setState] = useState<MK75PersistedState>(initialLoad.state);
  const [historyPast, setHistoryPast] = useState<MK75PersistedState[]>([]);
  const [historyFuture, setHistoryFuture] = useState<MK75PersistedState[]>([]);

  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSaveError, setLastSaveError] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [activeTab, setActiveTab] = useState<StudioTab>('dashboard');
  const [selectedTarget, setSelectedTarget] = useState<string | null>('K_ESC');
  const [paintColor, setPaintColor] = useState<string>('#00E5FF');
  const [knobAngle, setKnobAngle] = useState<number>(0);

  const [diagnostics, setDiagnostics] = useState<DeviceDiagnostics>(() =>
    mk75HidService.getDiagnostics()
  );
  const [showNotifications, setShowNotifications] = useState(false);
  const [confirmPrompt, setConfirmPrompt] = useState<ConfirmPromptState>(null);

  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'info' | 'success' | 'warn' | 'error';
  } | null>(null);

  const [pressedKeys, setPressedKeys] = useState<Set<string>>(() => new Set());
  const ripplesRef = useRef<RippleEvent[]>([]);
  const keyLastPressRef = useRef<Record<string, number>>({});
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autoSyncTimerRef = useRef<number | null>(null);

  const t = useMemo(() => createTranslator(settings.language), [settings.language]);
  const webHidSupported = useMemo(() => mk75HidService.isSupported(), []);

  const notify = useCallback(
    (
      title: string,
      detail: string,
      tone: 'info' | 'success' | 'warn' | 'error' = 'info'
    ) => {
      setToast({ text: detail, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);

      setNotifications((prev) =>
        [
          {
            id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title,
            detail,
            tone,
            timestamp: formatClock(),
            read: false,
          },
          ...prev,
        ].slice(0, 60)
      );
    },
    []
  );

  // Corrupted local configuration recovery notification
  useEffect(() => {
    if (initialLoad.recoveryStatus === 'corrupted') {
      notify(
        'Profiles Restored to Defaults',
        'Your saved profiles could not be read cleanly, so defaults were restored to keep the app working.',
        'warn'
      );
    } else if (initialLoad.recoveryStatus === 'repaired') {
      notify(
        'Profile Settings Adjusted',
        'A few saved profile values were out of range and have been safely reset to defaults.',
        'warn'
      );
    }
  }, [initialLoad.recoveryStatus, notify]);

  // Apply Dark / Light / System theme, High Contrast, and Reduced Motion classes
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const applyClasses = () => {
      root.classList.remove('dark', 'oled', 'high-contrast', 'reduce-motion');
      root.lang = settings.language;
      const useDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && Boolean(mediaQuery?.matches));
      if (useDark) root.classList.add('dark');
      if (settings.highContrast) root.classList.add('high-contrast');
      if (settings.reducedMotion) root.classList.add('reduce-motion');
    };

    applyClasses();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }

    if (settings.theme === 'system' && mediaQuery) {
      mediaQuery.addEventListener('change', applyClasses);
      return () => mediaQuery.removeEventListener('change', applyClasses);
    }
  }, [settings]);

  // Sync configurable battery polling interval with singleton HID manager
  useEffect(() => {
    mk75HidService.setBatteryPollInterval(settings.batteryPollIntervalSec);
  }, [settings.batteryPollIntervalSec]);

  // Persist local profile state immediately
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const saveStateRef = useRef<SaveState>(saveState);
  saveStateRef.current = saveState;

  // Subscribe to singleton device status changes & auto-detect previously authorized keyboard
  useEffect(() => {
    const unsubStatus = mk75HidService.subscribeStatus((diag) => {
      setDiagnostics(diag);
      if (diag.connected && diag.hasWritableVendorInterface && saveStateRef.current === 'failed') {
        setSaveState('unsaved');
        setLastSaveError(null);
      }
      if (
        diag.errorCode === 'DISCONNECTED' &&
        diag.connectionState !== 'reconnecting' &&
        saveStateRef.current === 'saving'
      ) {
        setSaveState('failed');
        setLastSaveError(
          diag.lastError ??
            'Your keyboard disconnected while saving changes. Reconnect the device and try again.'
        );
      }
    });

    mk75HidService.autoDetectAuthorizedDevice().then((res) => {
      if (res.detected) {
        notify(
          'Keyboard Connected',
          `Connected to ${res.deviceName ?? 'Lingbao MK75'}.`,
          'success'
        );
      }
    });

    return () => unsubStatus();
  }, [notify]);

  const activeProfile = useMemo<MK75Profile>(
    () => state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0],
    [state.profiles, state.activeProfileId]
  );

  const keyConflicts = useMemo(
    () => detectKeyConflicts(activeProfile, state.activeLayer),
    [activeProfile, state.activeLayer]
  );

  useEffect(() => {
    return () => {
      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const scheduleAutoSync = useCallback(
    (job: PendingSyncJob) => {
      if (!settings.autoSave) return;

      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = window.setTimeout(async () => {
        // Query live singleton handle state instead of relying on React render closures
        const ready = await mk75HidService.ensureConnectedAndWritable();
        if (!ready.ok) {
          return;
        }

        setSaveState('saving');
        setLastSaveError(null);
        let res: HidWriteResult;

        switch (job.kind) {
          case 'key':
            res = await mk75HidService.writeKeyBinding(
              job.slotIndex,
              job.layer,
              job.keyId,
              job.keycodeId
            );
            break;
          case 'knob':
            res = await mk75HidService.writeKnobBinding(job.slotIndex, job.layer, job.binding);
            break;
          case 'rgb':
            res = await mk75HidService.writeRgbConfig(job.slotIndex, job.rgb);
            if (res.ok && job.rgb.mode === 'custom_per_key') {
              res = await mk75HidService.writePerKeyColors(job.slotIndex, job.rgb.perKeyColors);
            }
            break;
          case 'per_key':
            res = await mk75HidService.writePerKeyColors(job.slotIndex, job.perKeyColors);
            break;
          case 'performance':
            res = await mk75HidService.writePerformanceConfig(job.slotIndex, job.performance);
            break;
          case 'macro':
            res = await mk75HidService.uploadMacro(job.slotIndex, job.macro);
            break;
        }

        if (res.ok) {
          res = await mk75HidService.commitFlash(job.slotIndex);
        }

        if (res.ok) {
          setSaveState('saved');
          setLastSyncedAt(formatClock());
          setLastSaveError(null);
        } else {
          setSaveState('failed');
          setLastSaveError(
            res.error ??
              'Your latest change could not be saved to your keyboard. Check the connection and try again.'
          );
        }
      }, 360);
    },
    [settings.autoSave]
  );

  const commitStateChange = useCallback(
    (updater: (prev: MK75PersistedState) => MK75PersistedState, markUnsaved = true) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), prev]);
        setHistoryFuture([]);
        if (markUnsaved) {
          setSaveState('unsaved');
          setLastSaveError(null);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setState((curr) => {
        setHistoryFuture((fut) => [curr, ...fut.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setSaveState('unsaved');
      setLastSaveError(null);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setState((curr) => {
        setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), curr]);
        return next;
      });
      setSaveState('unsaved');
      setLastSaveError(null);
      return fut.slice(1);
    });
  }, []);

  // Global Undo/Redo shortcuts
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [handleUndo, handleRedo]);

  // Real physical key visualization for Key Mapping and Per-Key Lighting
  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (isEditable(ev.target)) return;
      const mkKey = MK75_KEY_BY_BROWSER_CODE[ev.code];
      if (!mkKey) return;

      if (!ev.repeat) {
        const epochNow = Date.now();
        keyLastPressRef.current[mkKey.id] = epochNow;
        ripplesRef.current.push({
          nx: mkKey.nx,
          ny: mkKey.ny,
          row: mkKey.row,
          startedAt: epochNow,
          keyId: mkKey.id,
        });
      }

      setPressedKeys((prev) => {
        if (prev.has(mkKey.id)) return prev;
        const next = new Set(prev);
        next.add(mkKey.id);
        return next;
      });
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      const mkKey = MK75_KEY_BY_BROWSER_CODE[ev.code];
      if (!mkKey) return;
      setPressedKeys((prev) => {
        if (!prev.has(mkKey.id)) return prev;
        const next = new Set(prev);
        next.delete(mkKey.id);
        return next;
      });
    };

    const onBlur = () => setPressedKeys(new Set());

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const updateActiveProfile = useCallback(
    (updater: (p: MK75Profile) => MK75Profile) => {
      const nowIso = new Date().toISOString();
      commitStateChange((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === prev.activeProfileId ? { ...updater(p), updatedAt: nowIso } : p
        ),
      }));
    },
    [commitStateChange]
  );

  const applyHidWriteOutcome = useCallback(
    (res: HidWriteResult, successTitle: string, successDetail: string) => {
      if (res.ok) {
        setSaveState('saved');
        setLastSyncedAt(formatClock());
        setLastSaveError(null);
        notify(successTitle, successDetail, 'success');
      } else {
        const friendlyMsg =
          res.error ??
          'Your settings could not be saved to the keyboard. Reconnect the device and try again.';
        setSaveState('failed');
        setLastSaveError(friendlyMsg);
        notify('Could Not Save Settings', friendlyMsg, 'error');
      }
    },
    [notify]
  );

  const handleConnect = async () => {
    const res = await mk75HidService.connect();
    if (res.ok) {
      setLastSaveError(null);
      if (saveStateRef.current === 'failed') setSaveState('unsaved');
      notify(
        'Keyboard Connected',
        `Connected to ${res.deviceName ?? 'Lingbao MK75'}.`,
        'success'
      );
    } else if (res.errorCode !== 'CANCELLED') {
      notify(
        'Could Not Connect',
        res.error ??
          'Your keyboard could not be reached. Check the cable or wireless receiver and try again.',
        'error'
      );
    }
  };

  const handleDisconnect = async () => {
    await mk75HidService.disconnect();
    notify('Keyboard Disconnected', 'Your MK75 has been disconnected safely.', 'info');
  };

  const handleQueryDeviceAndBattery = async () => {
    const res = await mk75HidService.queryBatteryStatus(activeProfile.slotIndex);
    if (!res.ok) {
      notify(
        'Device Status Unavailable',
        res.error ??
          'Your keyboard did not reply to the status check. Make sure it is awake and try again.',
        'error'
      );
    } else {
      notify(
        'Status Checked',
        'Requested the latest firmware and battery status from your MK75.',
        'info'
      );
    }
  };

  const handleSwitchProfile = async (profileId: string) => {
    const target = state.profiles.find((p) => p.id === profileId);
    if (!target) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setState((prev) => ({ ...prev, activeProfileId: profileId }));
    if (diagnostics.connected && diagnostics.hasWritableVendorInterface) {
      const res = await mk75HidService.switchProfile(target.slotIndex);
      if (!res.ok) {
        const friendlyMsg =
          res.error ??
          'Could not switch profiles on your keyboard. Check your connection and try again.';
        setSaveState('failed');
        setLastSaveError(friendlyMsg);
        notify('Could Not Switch Profile', friendlyMsg, 'error');
      } else {
        setLastSyncedAt(formatClock());
        setLastSaveError(null);
        if (saveStateRef.current === 'failed') setSaveState('saved');
      }
    }
  };

  // Unlimited Profile CRUD
  const handleCreateProfile = () => {
    const nextNum = state.profiles.length + 1;
    const slotIdx = ((nextNum - 1) % 3) as 0 | 1 | 2;
    const newProfile = createDefaultProfile(
      `profile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      `Profile ${nextNum}`,
      '#00E5FF',
      slotIdx,
      'Custom 75% keymap, lighting, and rotary encoder profile.',
      'sparkles'
    );
    commitStateChange(
      (prev) => ({
        ...prev,
        activeProfileId: newProfile.id,
        profiles: [...prev.profiles, newProfile],
      }),
      diagnostics.connected
    );
    notify('Profile Created', `Created "${newProfile.name}" assigned to Slot ${slotIdx + 1}.`, 'success');
  };

  const handleDuplicateProfile = (profileId: string) => {
    const source = state.profiles.find((p) => p.id === profileId);
    if (!source) return;
    const copyId = `profile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const duplicated: MK75Profile = {
      ...structuredClone(source),
      id: copyId,
      name: `${source.name.slice(0, 32)} Copy`,
      updatedAt: new Date().toISOString(),
    };
    commitStateChange(
      (prev) => ({
        ...prev,
        activeProfileId: duplicated.id,
        profiles: [...prev.profiles, duplicated],
      }),
      diagnostics.connected
    );
    notify('Profile Duplicated', `Created "${duplicated.name}".`, 'success');
  };

  const handleUpdateProfileMeta = (
    profileId: string,
    patch: { name?: string; description?: string; icon?: ProfileIconId }
  ) => {
    const nowIso = new Date().toISOString();
    commitStateChange(
      (prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === profileId
            ? {
                ...p,
                name: patch.name ?? p.name,
                description: patch.description ?? p.description,
                icon: patch.icon ?? p.icon,
                updatedAt: nowIso,
              }
            : p
        ),
      }),
      false
    );
  };

  const handleChangeSlotIndex = (profileId: string, slotIndex: 0 | 1 | 2) => {
    const nowIso = new Date().toISOString();
    commitStateChange(
      (prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === profileId ? { ...p, slotIndex, updatedAt: nowIso } : p
        ),
      }),
      diagnostics.connected
    );
  };

  const handleRequestDeleteProfile = (profile: MK75Profile) => {
    if (state.profiles.length <= 1) return;
    setConfirmPrompt({
      title: `Delete "${profile.name}"`,
      description: 'Remove this saved profile from your library? You can restore via Undo if needed.',
      confirmLabel: 'Delete Profile',
      tone: 'danger',
      onConfirm: () => {
        commitStateChange((prev) => {
          const remaining = prev.profiles.filter((p) => p.id !== profile.id);
          if (remaining.length === 0) return prev;
          const nextActive =
            prev.activeProfileId === profile.id ? remaining[0].id : prev.activeProfileId;
          return {
            ...prev,
            activeProfileId: nextActive,
            profiles: remaining,
          };
        }, false);
        setConfirmPrompt(null);
        notify('Profile Deleted', `Removed "${profile.name}".`, 'info');
      },
    });
  };

  const handleBindKey = useCallback(
    (keyId: string, keycodeId: string) => {
      updateActiveProfile((p) => ({
        ...p,
        layers: {
          ...p.layers,
          [state.activeLayer]: {
            ...p.layers[state.activeLayer],
            [keyId]: keycodeId,
          },
        },
      }));
      scheduleAutoSync({
        kind: 'key',
        slotIndex: activeProfile.slotIndex,
        layer: state.activeLayer,
        keyId,
        keycodeId,
      });
    },
    [state.activeLayer, activeProfile.slotIndex, updateActiveProfile, scheduleAutoSync]
  );

  const handleBindKnob = useCallback(
    (slot: keyof KnobBinding, keycodeId: string) => {
      const nextBinding: KnobBinding = {
        ...activeProfile.knob[state.activeLayer],
        [slot]: keycodeId,
      };
      updateActiveProfile((p) => ({
        ...p,
        knob: {
          ...p.knob,
          [state.activeLayer]: nextBinding,
        },
      }));
      scheduleAutoSync({
        kind: 'knob',
        slotIndex: activeProfile.slotIndex,
        layer: state.activeLayer,
        binding: nextBinding,
      });
    },
    [state.activeLayer, activeProfile.knob, activeProfile.slotIndex, updateActiveProfile, scheduleAutoSync]
  );

  const handleApplyKnobPreset = useCallback(
    (binding: KnobBinding) => {
      updateActiveProfile((p) => ({
        ...p,
        knob: {
          ...p.knob,
          [state.activeLayer]: { ...binding },
        },
      }));
      scheduleAutoSync({
        kind: 'knob',
        slotIndex: activeProfile.slotIndex,
        layer: state.activeLayer,
        binding,
      });
    },
    [state.activeLayer, activeProfile.slotIndex, updateActiveProfile, scheduleAutoSync]
  );

  const handleDropKeycode = useCallback(
    (targetId: string, keycodeId: string) => {
      if (targetId === 'KNOB') {
        handleBindKnob('press', keycodeId);
        notify('Knob Click Updated', `Assigned ${keycodeId} to Knob Click.`, 'info');
      } else {
        handleBindKey(targetId, keycodeId);
      }
    },
    [handleBindKey, handleBindKnob, notify]
  );

  const handleRequestResetLayer = (layer: LayerId) => {
    setConfirmPrompt({
      title: `Reset ${layer} Layer`,
      description: `Restore all 82 switch bindings on ${layer} to factory defaults?`,
      confirmLabel: 'Reset Layer',
      tone: 'warn',
      onConfirm: () => {
        const defaultLayer = createDefaultLayerMap(layer);
        updateActiveProfile((p) => ({
          ...p,
          layers: { ...p.layers, [layer]: defaultLayer },
        }));
        setConfirmPrompt(null);
        notify('Layer Reset', `Restored ${layer} defaults locally.`, 'info');
      },
    });
  };

  const handleUpdateRgb = useCallback(
    (patch: Partial<RgbConfig>) => {
      const nextRgb = { ...activeProfile.rgb, ...patch };
      updateActiveProfile((p) => ({
        ...p,
        rgb: nextRgb,
      }));
      scheduleAutoSync({
        kind: 'rgb',
        slotIndex: activeProfile.slotIndex,
        rgb: nextRgb,
      });
    },
    [activeProfile.rgb, activeProfile.slotIndex, updateActiveProfile, scheduleAutoSync]
  );

  const handlePaintKey = useCallback(
    (keyId: string, color: string) => {
      const nextPerKey = {
        ...activeProfile.rgb.perKeyColors,
        [keyId]: color,
      };
      updateActiveProfile((p) => ({
        ...p,
        rgb: {
          ...p.rgb,
          perKeyColors: {
            ...p.rgb.perKeyColors,
            [keyId]: color,
          },
        },
      }));
      scheduleAutoSync({
        kind: 'per_key',
        slotIndex: activeProfile.slotIndex,
        perKeyColors: nextPerKey,
      });
    },
    [activeProfile.rgb.perKeyColors, activeProfile.slotIndex, updateActiveProfile, scheduleAutoSync]
  );

  const handleFillPerKey = (hex: string) => {
    const all: Record<string, string> = {};
    for (const k of MK75_KEYS) all[k.id] = hex;
    handleUpdateRgb({ perKeyColors: all });
  };

  const handleRequestClearPerKey = () => {
    setConfirmPrompt({
      title: 'Clear Custom Per-Key Colors',
      description: 'Remove all custom per-key colors on this profile?',
      confirmLabel: 'Clear Colors',
      tone: 'warn',
      onConfirm: () => {
        handleUpdateRgb({ perKeyColors: {} });
        setConfirmPrompt(null);
      },
    });
  };

  const handleUpdateMacro = useCallback(
    (macro: MacroDefinition) => {
      commitStateChange((prev) => ({
        ...prev,
        macros: prev.macros.map((m) => (m.id === macro.id ? macro : m)),
      }));
      if (macro.steps.length > 0) {
        scheduleAutoSync({
          kind: 'macro',
          slotIndex: activeProfile.slotIndex,
          macro,
        });
      }
    },
    [commitStateChange, activeProfile.slotIndex, scheduleAutoSync]
  );

  const handleRecordMacroStep = useCallback(
    (macroId: string, step: MacroStep) => {
      let updatedMacro: MacroDefinition | null = null;
      commitStateChange((prev) => ({
        ...prev,
        macros: prev.macros.map((m) => {
          if (m.id !== macroId) return m;
          updatedMacro = { ...m, steps: [...m.steps, step] };
          return updatedMacro;
        }),
      }));
      if (updatedMacro) {
        scheduleAutoSync({
          kind: 'macro',
          slotIndex: activeProfile.slotIndex,
          macro: updatedMacro,
        });
      }
    },
    [commitStateChange, activeProfile.slotIndex, scheduleAutoSync]
  );

  const handleRequestClearMacro = (macro: MacroDefinition) => {
    setConfirmPrompt({
      title: `Clear "${macro.name}"`,
      description: `Delete all ${macro.steps.length} events from Macro ${macro.index}?`,
      confirmLabel: 'Clear Events',
      tone: 'warn',
      onConfirm: () => {
        handleUpdateMacro({ ...macro, steps: [] });
        setConfirmPrompt(null);
      },
    });
  };

  const handleUpdatePerformance = useCallback(
    (patch: Partial<PerformanceConfig>) => {
      const nextPerf = { ...activeProfile.performance, ...patch };
      updateActiveProfile((p) => ({
        ...p,
        performance: nextPerf,
      }));
      scheduleAutoSync({
        kind: 'performance',
        slotIndex: activeProfile.slotIndex,
        performance: nextPerf,
      });
    },
    [activeProfile.performance, activeProfile.slotIndex, updateActiveProfile, scheduleAutoSync]
  );

  // Real hardware write handlers with silent singleton handle verification & recovery
  const ensureCanWriteAsync = async (): Promise<boolean> => {
    const ready = await mk75HidService.ensureConnectedAndWritable();
    if (!ready.ok) {
      const msg =
        ready.error ??
        'Your keyboard is not connected yet. Connect your Lingbao MK75 first, then try saving again.';
      const title =
        ready.errorCode === 'UNSUPPORTED_INTERFACE'
          ? 'Configuration Access Needed'
          : 'Keyboard Not Connected';
      setSaveState('failed');
      setLastSaveError(msg);
      notify(title, msg, 'error');
      return false;
    }
    return true;
  };

  const executeProfileSync = async (profileToSync: MK75Profile) => {
    if (!(await ensureCanWriteAsync())) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setSaveState('saving');
    setLastSaveError(null);
    const res = await mk75HidService.syncFullProfileToDevice(profileToSync, state.macros);
    applyHidWriteOutcome(
      res,
      'Saved To Device',
      `${profileToSync.name} committed to MK75 onboard Slot ${profileToSync.slotIndex + 1}.`
    );
  };

  const handleSaveProfileToDevice = async (profileId?: string) => {
    const target = profileId
      ? state.profiles.find((p) => p.id === profileId) ?? activeProfile
      : activeProfile;

    if (!(await ensureCanWriteAsync())) return;
    const liveDiag = mk75HidService.getDiagnostics();
    if (liveDiag.firmwareSupported === false) {
      setConfirmPrompt({
        title: 'Firmware Version Warning',
        description: `Detected firmware ${liveDiag.firmwareVersion} may differ from MK75 v1.x protocol. Proceed writing ${target.name} to Slot ${target.slotIndex + 1}?`,
        confirmLabel: 'Proceed & Save',
        tone: 'warn',
        onConfirm: () => {
          setConfirmPrompt(null);
          executeProfileSync(target);
        },
      });
      return;
    }

    if (settings.firmwareWriteProtection) {
      setConfirmPrompt({
        title: 'Write Configuration to Keyboard',
        description: `Commit "${target.name}" to MK75 onboard Slot ${target.slotIndex + 1}?`,
        confirmLabel: 'Save To Device',
        tone: 'warn',
        onConfirm: () => {
          setConfirmPrompt(null);
          executeProfileSync(target);
        },
      });
    } else {
      await executeProfileSync(target);
    }
  };

  const handleSaveLayerToDevice = async () => {
    if (!(await ensureCanWriteAsync())) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setSaveState('saving');
    setLastSaveError(null);
    const layerMap = activeProfile.layers[state.activeLayer];
    for (const [keyId, keycodeId] of Object.entries(layerMap)) {
      const res = await mk75HidService.writeKeyBinding(
        activeProfile.slotIndex,
        state.activeLayer,
        keyId,
        keycodeId
      );
      if (!res.ok) {
        applyHidWriteOutcome(res, '', '');
        return;
      }
    }
    const commitRes = await mk75HidService.commitFlash(activeProfile.slotIndex);
    applyHidWriteOutcome(
      commitRes,
      'Layer Saved',
      `Committed ${state.activeLayer} keymap bindings to MK75 Slot ${activeProfile.slotIndex + 1}.`
    );
  };

  const handleSaveKnobToDevice = async () => {
    if (!(await ensureCanWriteAsync())) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setSaveState('saving');
    setLastSaveError(null);
    const res = await mk75HidService.writeKnobBinding(
      activeProfile.slotIndex,
      state.activeLayer,
      activeProfile.knob[state.activeLayer]
    );
    if (!res.ok) {
      applyHidWriteOutcome(res, '', '');
      return;
    }
    const commitRes = await mk75HidService.commitFlash(activeProfile.slotIndex);
    applyHidWriteOutcome(
      commitRes,
      'Knob Configuration Saved',
      `Updated rotary knob bindings for ${state.activeLayer} on MK75 Slot ${activeProfile.slotIndex + 1}.`
    );
  };

  const handleSaveLightingToDevice = async () => {
    if (!(await ensureCanWriteAsync())) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setSaveState('saving');
    setLastSaveError(null);
    const res = await mk75HidService.writeRgbConfig(activeProfile.slotIndex, activeProfile.rgb);
    if (!res.ok) {
      applyHidWriteOutcome(res, '', '');
      return;
    }
    if (activeProfile.rgb.mode === 'custom_per_key') {
      const pkRes = await mk75HidService.writePerKeyColors(
        activeProfile.slotIndex,
        activeProfile.rgb.perKeyColors
      );
      if (!pkRes.ok) {
        applyHidWriteOutcome(pkRes, '', '');
        return;
      }
    }
    const commitRes = await mk75HidService.commitFlash(activeProfile.slotIndex);
    applyHidWriteOutcome(
      commitRes,
      'Lighting Synced',
      `Updated MK75 lighting parameters on Slot ${activeProfile.slotIndex + 1}.`
    );
  };

  const handleUploadMacro = async (macro: MacroDefinition) => {
    if (!(await ensureCanWriteAsync())) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setSaveState('saving');
    setLastSaveError(null);
    const res = await mk75HidService.uploadMacro(activeProfile.slotIndex, macro);
    if (!res.ok) {
      applyHidWriteOutcome(res, '', '');
      return;
    }
    const commitRes = await mk75HidService.commitFlash(activeProfile.slotIndex);
    applyHidWriteOutcome(
      commitRes,
      'Macro Saved',
      `Uploaded "${macro.name}" (${Math.min(14, macro.steps.length)} events) to Macro slot ${macro.index}.`
    );
  };

  const handleSavePerformanceToDevice = async () => {
    if (!(await ensureCanWriteAsync())) return;
    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    setSaveState('saving');
    setLastSaveError(null);
    const res = await mk75HidService.writePerformanceConfig(
      activeProfile.slotIndex,
      activeProfile.performance
    );
    if (!res.ok) {
      applyHidWriteOutcome(res, '', '');
      return;
    }
    const commitRes = await mk75HidService.commitFlash(activeProfile.slotIndex);
    applyHidWriteOutcome(
      commitRes,
      'Preferences Saved',
      `Applied ${activeProfile.performance.pollingRateHz} Hz / ${activeProfile.performance.debounceMs} ms to MK75.`
    );
  };

  // Profile Backup & Restore (kept cleanly inside Settings)
  const handleBackupProfile = () => {
    const backup = createBackupFile(state);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lingbao-mk75-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup Created', 'Downloaded verified Lingbao MK75 profile backup.', 'success');
  };

  const handleRestoreFile = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify(
        'File Too Large',
        'Backup files must be under 2 MB. Choose a valid Lingbao MK75 backup file and try again.',
        'error'
      );
      ev.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateBackupRestore(parsed);
        if (!res.ok || !res.state) {
          notify(
            'Could Not Restore Backup',
            res.error ?? 'This backup file could not be loaded. Choose another backup file and try again.',
            'error'
          );
          return;
        }
        commitStateChange(() => res.state!);
        notify(
          res.warning ? 'Backup Restored with Adjustments' : 'Backup Restored',
          res.warning ?? 'Your profiles were restored. Click Save To Device to apply them to your keyboard.',
          res.warning ? 'warn' : 'success'
        );
      } catch {
        notify(
          'Could Not Read Backup File',
          'This file could not be opened as a backup. Select a valid Lingbao MK75 backup file and try again.',
          'error'
        );
      }
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  // Reset Active Device Slot (keeps other saved profiles)
  const handleRequestResetDevice = () => {
    setConfirmPrompt({
      title: 'Reset Active Device Slot',
      description: `Restore "${activeProfile.name}" (Slot ${activeProfile.slotIndex + 1}) keymaps, rotary knob, lighting, and device preferences to defaults?`,
      confirmLabel: 'Reset Device',
      tone: 'warn',
      onConfirm: async () => {
        if (autoSyncTimerRef.current) {
          window.clearTimeout(autoSyncTimerRef.current);
          autoSyncTimerRef.current = null;
        }
        const resetProfile = createDefaultProfile(
          activeProfile.id,
          activeProfile.name,
          '#00E5FF',
          activeProfile.slotIndex,
          activeProfile.description,
          activeProfile.icon
        );
        updateActiveProfile(() => resetProfile);
        setConfirmPrompt(null);

        if (diagnostics.connected && diagnostics.hasWritableVendorInterface) {
          setSaveState('saving');
          const res = await mk75HidService.resetDeviceSlot(activeProfile.slotIndex);
          applyHidWriteOutcome(
            res,
            'Device Slot Reset',
            `MK75 Slot ${activeProfile.slotIndex + 1} restored to default configuration.`
          );
        } else {
          setSaveState('unsaved');
          notify(
            'Active Profile Reset',
            'Active profile reset to defaults locally. Connect MK75 to sync.',
            'info'
          );
        }
      },
    });
  };

  const handleRequestFactoryReset = () => {
    setConfirmPrompt({
      title: 'Factory Reset Keyboard',
      description:
        'Restore all profiles, key mappings, rotary knob actions, lighting settings, and macros back to factory defaults? If your keyboard is connected, its onboard memory will be reset too.',
      confirmLabel: 'Factory Reset',
      tone: 'danger',
      onConfirm: async () => {
        if (autoSyncTimerRef.current) {
          window.clearTimeout(autoSyncTimerRef.current);
          autoSyncTimerRef.current = null;
        }
        const fresh = createCleanInitialState();
        setState(fresh);
        setHistoryPast([]);
        setHistoryFuture([]);
        setConfirmPrompt(null);

        if (diagnostics.connected && diagnostics.hasWritableVendorInterface) {
          setSaveState('saving');
          const res = await mk75HidService.factoryReset(activeProfile.slotIndex);
          applyHidWriteOutcome(
            res,
            'Factory Reset Complete',
            'Your keyboard onboard memory and all local profiles have been restored to factory defaults.'
          );
        } else {
          setSaveState('saved');
          setLastSyncedAt(null);
          notify(
            'Profiles Reset Locally',
            'All local profiles were reset to factory defaults. Connect your MK75 to reset the keyboard memory too.',
            'info'
          );
        }
      },
    });
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Strictly 6 Primary Sidebar Navigation Items
  const navItems: Array<{
    id: PrimaryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: t('tabDashboard'), icon: LayoutDashboard },
    { id: 'lighting', label: t('tabLighting'), icon: Palette },
    { id: 'knob', label: t('tabKnob'), icon: Disc },
    { id: 'macros', label: t('tabMacros'), icon: Zap },
    { id: 'profiles', label: t('tabProfiles'), icon: Layers },
    { id: 'settings', label: t('tabSettings'), icon: SettingsIcon },
  ];

  const activeSectionLabel =
    activeTab === 'keymap'
      ? t('tabKeymap')
      : navItems.find((item) => item.id === activeTab)?.label ?? t('tabDashboard');

  const saveButtonVisual = (() => {
    switch (saveState) {
      case 'saving':
        return {
          label: t('saveSaving'),
          style: 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)]/50 text-[var(--accent-primary)]',
        };
      case 'unsaved':
        return {
          label: t('saveUnsaved'),
          style: 'bg-amber-500/15 border-amber-500/50 text-[var(--accent-amber)]',
        };
      case 'failed':
        return {
          label: t('saveFailed'),
          style: 'bg-rose-500/15 border-rose-500/50 text-rose-600 dark:text-rose-400',
        };
      default:
        return {
          label: t('saveSaved'),
          style: 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--accent-emerald)]',
        };
    }
  })();

  const cycleTheme = () => {
    setSettings((s) => ({
      ...s,
      theme: s.theme === 'dark' ? 'light' : s.theme === 'light' ? 'system' : 'dark',
    }));
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Hidden Backup Restore File Input */}
      <input
        ref={restoreInputRef}
        type="file"
        accept="application/json"
        onChange={handleRestoreFile}
        className="hidden"
      />

      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[var(--border-subtle)]">
          <div className="w-7 h-7 rounded-lg bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/35 flex items-center justify-center text-[var(--accent-primary)]">
            <Keyboard className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[var(--text-primary)] truncate">
              {t('brand')}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">Keyboard Configurator</div>
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-panel-alt)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Active Profile & Theme Cycle */}
        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('profiles')}
            className="w-full p-3 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-left hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Active Profile
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)] truncate mt-0.5">
              {activeProfile.name}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums mt-0.5">
              Slot {activeProfile.slotIndex + 1} · {state.profiles.length} total
            </div>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <span>
              {settings.theme === 'dark'
                ? 'Dark Theme'
                : settings.theme === 'light'
                  ? 'Light Theme'
                  : 'System Theme'}
            </span>
            {settings.theme === 'dark' ? (
              <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            ) : settings.theme === 'light' ? (
              <Sun className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            ) : (
              <Monitor className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header Bar */}
        <header
          style={{ backgroundColor: 'var(--bg-header)' }}
          className="min-h-[56px] border-b border-[var(--border-subtle)] backdrop-blur-md px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30"
        >
          {/* Left: Branding (Mobile) + Section Breadcrumb + GitHub Profile */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-lg bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/35 flex items-center justify-center text-[var(--accent-primary)]">
                <Keyboard className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold tracking-tight whitespace-nowrap">{t('brand')}</span>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs shrink-0">
              <span className="font-semibold text-[var(--text-primary)]">{activeSectionLabel}</span>
              <span className="text-[var(--text-muted)]" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono ${
                  diagnostics.connectionState === 'reconnecting'
                    ? 'text-[var(--accent-amber)]'
                    : diagnostics.connected
                      ? 'text-[var(--accent-emerald)]'
                      : diagnostics.connectionState === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[var(--text-muted)]'
                }`}
              >
                {diagnostics.connectionState === 'reconnecting'
                  ? 'Reconnecting...'
                  : diagnostics.connectionState === 'syncing'
                    ? 'Syncing...'
                    : diagnostics.connected
                      ? `${diagnostics.transportLabel ?? 'Wired'} Connected`
                      : diagnostics.connectionState === 'connecting'
                        ? 'Connecting...'
                        : 'Disconnected'}
              </span>
            </div>

            {/* Developer GitHub Profile Link Beside Branding / Header Title */}
            <a
              href="https://github.com/hasinurbd"
              target="_blank"
              rel="noopener noreferrer"
              title="S M Hasinur Rahman (@hasinurbd) on GitHub"
              className="group inline-flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-panel-alt)] transition-all min-w-0"
            >
              <span className="w-6 h-6 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors shrink-0">
                <GitHubMark className="w-3.5 h-3.5" />
              </span>
              <span className="hidden sm:flex flex-col leading-tight min-w-0">
                <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                  S M Hasinur Rahman
                </span>
                <span className="text-[10px] font-mono text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors">
                  @hasinurbd
                </span>
              </span>
              <span className="sm:hidden text-[11px] font-mono font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent-primary)] truncate">
                @hasinurbd
              </span>
              <ExternalLink className="w-3 h-3 text-[var(--text-muted)] opacity-60 group-hover:opacity-100 group-hover:text-[var(--accent-primary)] transition-all hidden md:inline shrink-0" />
            </a>
          </div>

          {/* Right: Battery %, Undo/Redo, 4-State Save Button, Notifications, Connect */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {diagnostics.connected && diagnostics.batteryPct !== null && (
              <button
                type="button"
                onClick={handleQueryDeviceAndBattery}
                title={`${
                  diagnostics.batteryCharging
                    ? 'Charging'
                    : diagnostics.batteryCharging === false
                      ? 'On Battery'
                      : 'Battery Level'
                }${diagnostics.batteryLastUpdated ? ` · Updated ${diagnostics.batteryLastUpdated}` : ''} · Click to refresh`}
                aria-label={`Keyboard battery ${diagnostics.batteryPct}%${
                  diagnostics.batteryCharging ? ', charging' : ''
                }. Click to refresh.`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border tabular-nums transition-colors whitespace-nowrap ${
                  diagnostics.batteryCharging
                    ? 'bg-emerald-500/12 border-emerald-500/40 text-[var(--accent-emerald)] hover:bg-emerald-500/20'
                    : diagnostics.batteryPct <= 15
                      ? 'bg-rose-500/12 border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                      : diagnostics.batteryPct <= 30
                        ? 'bg-amber-500/12 border-amber-500/40 text-[var(--accent-amber)] hover:bg-amber-500/20'
                        : 'bg-emerald-500/12 border-emerald-500/40 text-[var(--accent-emerald)] hover:bg-emerald-500/20'
                }`}
              >
                {diagnostics.batteryCharging ? (
                  <BatteryCharging className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Battery className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{diagnostics.batteryPct}%</span>
              </button>
            )}

            <div className="flex items-center bg-[var(--bg-panel)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
              <button
                type="button"
                disabled={historyPast.length === 0}
                onClick={handleUndo}
                title={`${t('undo')} (Ctrl+Z)`}
                aria-label={t('undo')}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={historyFuture.length === 0}
                onClick={handleRedo}
                title={`${t('redo')} (Ctrl+Y)`}
                aria-label={t('redo')}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={saveState === 'saving' || !diagnostics.connected || !diagnostics.hasWritableVendorInterface}
              onClick={() => handleSaveProfileToDevice()}
              title={lastSaveError ?? saveButtonVisual.label}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors disabled:opacity-60 ${saveButtonVisual.style}`}
            >
              {saveState === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : saveState === 'saved' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : saveState === 'failed' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <HardDriveDownload className="w-3.5 h-3.5" />
              )}
              <span>{saveButtonVisual.label}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNotifications(true)}
              title={t('notifications')}
              aria-label={t('notifications')}
              className="relative p-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[9px] font-mono font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {diagnostics.connected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 border border-emerald-500/40 text-[var(--accent-emerald)] hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-400 transition-colors whitespace-nowrap"
              >
                <Usb className="w-3.5 h-3.5" />
                {t('disconnectKeyboard')}
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  !webHidSupported ||
                  diagnostics.connectionState === 'connecting' ||
                  diagnostics.connectionState === 'reconnecting'
                }
                onClick={handleConnect}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-45 whitespace-nowrap"
              >
                <Usb className="w-3.5 h-3.5" />
                {diagnostics.connectionState === 'reconnecting'
                  ? 'Reconnecting...'
                  : diagnostics.connectionState === 'connecting'
                    ? t('connecting')
                    : t('connectKeyboard')}
              </button>
            )}
          </div>
        </header>

        {/* Mobile/Tablet Primary Navigation Strip */}
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden flex items-center gap-1.5 overflow-x-auto px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Save Failure / Connection Recovery Banner */}
        {saveState === 'failed' && lastSaveError && diagnostics.connectionState !== 'reconnecting' && (
          <div
            role="alert"
            className="bg-rose-500/12 border-b border-rose-500/35 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{lastSaveError}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!diagnostics.connected ||
              diagnostics.errorCode === 'PERMISSION_REVOKED' ||
              diagnostics.errorCode === 'UNSUPPORTED_INTERFACE' ? (
                <button
                  type="button"
                  onClick={handleConnect}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                >
                  <Usb className="w-3.5 h-3.5" />
                  Reconnect Keyboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => executeProfileSync(activeProfile)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry Save
                  </button>
                  <button
                    type="button"
                    onClick={handleConnect}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium hover:border-[var(--accent-primary)]"
                  >
                    <Usb className="w-3.5 h-3.5" />
                    Reconnect
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setLastSaveError(null);
                  setSaveState('unsaved');
                }}
                className="px-2.5 py-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Main Scrollable Content Canvas */}
        <main
          className={`flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 ${
            settings.density === 'compact' ? 'py-5' : 'py-7'
          }`}
        >
          {activeTab === 'dashboard' && (
            <DashboardTab
              diagnostics={diagnostics}
              webHidSupported={webHidSupported}
              activeProfile={activeProfile}
              profiles={state.profiles}
              autoSave={settings.autoSave}
              saveState={saveState}
              lastSyncedAt={lastSyncedAt}
              lastSaveError={lastSaveError}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              onQueryDevice={handleQueryDeviceAndBattery}
              onSwitchProfile={handleSwitchProfile}
              onCreateProfile={handleCreateProfile}
              onSaveAllToDevice={() => handleSaveProfileToDevice()}
              onNavigateTab={setActiveTab}
              onOpenKeymapEditor={() => setActiveTab('keymap')}
            />
          )}

          <Suspense
            fallback={
              <div className="py-16 text-center text-xs font-mono text-[var(--text-muted)]">
                Loading module...
              </div>
            }
          >
            {activeTab === 'lighting' && (
              <RgbTab
                profile={activeProfile}
                activeLayer={state.activeLayer}
                paintColor={paintColor}
                isConnected={diagnostics.connected}
                hasWritableInterface={diagnostics.hasWritableVendorInterface}
                pressedKeys={pressedKeys}
                knobAngle={knobAngle}
                reducedMotion={settings.reducedMotion}
                ripplesRef={ripplesRef}
                keyLastPressRef={keyLastPressRef}
                onChangePaintColor={setPaintColor}
                onUpdateRgb={handleUpdateRgb}
                onPaintKey={handlePaintKey}
                onFillPerKey={handleFillPerKey}
                onRequestClearPerKey={handleRequestClearPerKey}
                onSaveLightingToDevice={handleSaveLightingToDevice}
              />
            )}

            {activeTab === 'knob' && (
              <KnobTab
                profile={activeProfile}
                activeLayer={state.activeLayer}
                macros={state.macros}
                isConnected={diagnostics.connected}
                hasWritableInterface={diagnostics.hasWritableVendorInterface}
                knobAngle={knobAngle}
                onChangeLayer={(layer) => setState((prev) => ({ ...prev, activeLayer: layer }))}
                onBindKnob={handleBindKnob}
                onApplyPreset={handleApplyKnobPreset}
                onSaveKnobToDevice={handleSaveKnobToDevice}
                onSpinKnobPreview={(delta) => setKnobAngle((a) => a + delta)}
              />
            )}

            {activeTab === 'macros' && (
              <MacroStudioTab
                macros={state.macros}
                isConnected={diagnostics.connected}
                hasWritableInterface={diagnostics.hasWritableVendorInterface}
                onUpdateMacro={handleUpdateMacro}
                onRecordStep={handleRecordMacroStep}
                onUploadMacro={handleUploadMacro}
                onRequestClearMacro={handleRequestClearMacro}
              />
            )}

            {activeTab === 'profiles' && (
              <ProfilesTab
                profiles={state.profiles}
                activeProfileId={activeProfile.id}
                autoSave={settings.autoSave}
                isConnected={diagnostics.connected}
                hasWritableInterface={diagnostics.hasWritableVendorInterface}
                onToggleAutoSave={() =>
                  setSettings((s) => ({ ...s, autoSave: !s.autoSave }))
                }
                onSwitchProfile={handleSwitchProfile}
                onCreateProfile={handleCreateProfile}
                onDuplicateProfile={handleDuplicateProfile}
                onUpdateProfileMeta={handleUpdateProfileMeta}
                onChangeSlotIndex={handleChangeSlotIndex}
                onSaveProfileToDevice={(pid) => handleSaveProfileToDevice(pid)}
                onRequestDeleteProfile={handleRequestDeleteProfile}
                onEditKeyMappings={(pid) => {
                  handleSwitchProfile(pid);
                  setActiveTab('keymap');
                }}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsTab
                settings={settings}
                performance={activeProfile.performance}
                diagnostics={diagnostics}
                onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
                onUpdatePerformance={handleUpdatePerformance}
                onSavePerformanceToDevice={handleSavePerformanceToDevice}
                onBackupProfile={handleBackupProfile}
                onTriggerRestore={() => restoreInputRef.current?.click()}
                onRequestResetDevice={handleRequestResetDevice}
                onRequestFactoryReset={handleRequestFactoryReset}
              />
            )}

            {activeTab === 'keymap' && (
              <KeymapTab
                profile={activeProfile}
                activeLayer={state.activeLayer}
                selectedTarget={selectedTarget}
                macros={state.macros}
                conflicts={keyConflicts}
                showAllLayerBadges={settings.showAllLayerBadges}
                isConnected={diagnostics.connected}
                hasWritableInterface={diagnostics.hasWritableVendorInterface}
                saveState={saveState}
                lastSaveError={lastSaveError}
                pressedKeys={pressedKeys}
                paintColor={paintColor}
                knobAngle={knobAngle}
                reducedMotion={settings.reducedMotion}
                ripplesRef={ripplesRef}
                keyLastPressRef={keyLastPressRef}
                onBackToDashboard={() => setActiveTab('dashboard')}
                onChangeLayer={(layer) => setState((prev) => ({ ...prev, activeLayer: layer }))}
                onSelectTarget={setSelectedTarget}
                onBindKey={handleBindKey}
                onDropKeycode={handleDropKeycode}
                onPaintKey={handlePaintKey}
                onSpinKnob={(delta) => setKnobAngle((a) => a + delta)}
                onToggleShowBadges={() =>
                  setSettings((s) => ({ ...s, showAllLayerBadges: !s.showAllLayerBadges }))
                }
                onRequestResetLayer={handleRequestResetLayer}
                onSaveLayerToDevice={handleSaveLayerToDevice}
                onSaveProfileToDevice={() => handleSaveProfileToDevice()}
                onOpenKnobTab={() => setActiveTab('knob')}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 max-w-sm rounded-xl bg-[var(--bg-panel)] border border-[var(--border-strong)] px-4 py-3 shadow-2xl flex items-center gap-3"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.tone === 'success'
                ? 'bg-[var(--accent-emerald)]'
                : toast.tone === 'warn'
                  ? 'bg-[var(--accent-amber)]'
                  : toast.tone === 'error'
                    ? 'bg-rose-500'
                    : 'bg-[var(--accent-primary)]'
            }`}
          />
          <span className="text-xs text-[var(--text-primary)]">{toast.text}</span>
        </div>
      )}

      {/* Modals & Drawers */}
      <Suspense fallback={null}>
        {showNotifications && (
          <NotificationDrawer
            open={showNotifications}
            notifications={notifications}
            onMarkAllRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
            }
            onClearAll={() => setNotifications([])}
            onClose={() => setShowNotifications(false)}
          />
        )}
      </Suspense>

      <ConfirmDialog
        open={Boolean(confirmPrompt)}
        title={confirmPrompt?.title ?? ''}
        description={confirmPrompt?.description ?? ''}
        confirmLabel={confirmPrompt?.confirmLabel ?? 'Confirm'}
        tone={confirmPrompt?.tone ?? 'warn'}
        onConfirm={() => confirmPrompt?.onConfirm()}
        onCancel={() => setConfirmPrompt(null)}
      />
    </div>
  );
}
