import {
  createDefaultLayerMap,
  createDefaultMacros,
  createDefaultProfile,
  KEYCODE_MAP,
  LIGHTING_MODES,
  MK75_KEYS,
} from '../data/mk75Layout';
import {
  AppSettings,
  BatteryPollIntervalSec,
  KeyConflict,
  LayerId,
  MacroDefinition,
  MK75BackupFile,
  MK75PersistedState,
  MK75Profile,
  PollingRateHz,
  ProfileIconId,
  RgbModeId,
  SleepTimerMinutes,
} from '../types/mk75';

export const CURRENT_BACKUP_SCHEMA_VERSION = 2;

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const VALID_MODES = new Set<RgbModeId>(LIGHTING_MODES.map((m) => m.id));
const VALID_POLLING = new Set<PollingRateHz>([125, 250, 500, 1000]);
const VALID_SLEEP = new Set<SleepTimerMinutes>([0, 1, 3, 5, 15]);
const VALID_BATTERY_POLL = new Set<BatteryPollIntervalSec>([0, 30, 60, 180, 300]);
const VALID_LAYERS: LayerId[] = ['winBase', 'winFn', 'macBase', 'macFn'];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  density: 'comfortable',
  language: 'en',
  autoSave: true,
  highContrast: false,
  reducedMotion: false,
  firmwareWriteProtection: true,
  showAllLayerBadges: true,
  batteryPollIntervalSec: 60,
};

const VALID_ICONS = new Set<ProfileIconId>([
  'briefcase',
  'gamepad',
  'music',
  'code',
  'sparkles',
  'layers',
]);

export function createCleanInitialState(): MK75PersistedState {
  const p1 = createDefaultProfile(
    'profile_1',
    'Default Workspace',
    '#00E5FF',
    0,
    'Balanced typing layout, aurora lighting, and media rotary controls.',
    'briefcase'
  );
  const p2 = createDefaultProfile(
    'profile_2',
    'Gaming Competitive',
    '#FFB020',
    1,
    '1000 Hz polling, 2 ms debounce, Win-Key lock, and reactive ripple RGB.',
    'gamepad'
  );
  p2.rgb.mode = 'reactive_ripple';
  p2.rgb.sideStripColor = '#FFB020';
  p2.performance.winKeyLock = true;
  p2.performance.debounceMs = 2;

  const p3 = createDefaultProfile(
    'profile_3',
    'Media & Editing',
    '#10B981',
    2,
    'Clean static illumination with transport controls mapped to the encoder.',
    'music'
  );
  p3.rgb.mode = 'static';
  p3.rgb.sideStripColor = '#10B981';

  return {
    activeProfileId: 'profile_1',
    activeLayer: 'winBase',
    profiles: [p1, p2, p3],
    macros: createDefaultMacros(),
  };
}

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_RE.test(val.trim())) {
    return val.trim().toUpperCase();
  }
  return fallback;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeKeycodeId(val: unknown, fallback: string): string {
  if (typeof val === 'string' && KEYCODE_MAP[val]) return val;
  return fallback;
}

function sanitizeProfile(
  raw: unknown,
  fallbackIndex: number
): { profile: MK75Profile; repaired: boolean } {
  let repaired = false;
  const base = createDefaultProfile(
    `profile_${fallbackIndex + 1}`,
    `Profile ${fallbackIndex + 1}`,
    fallbackIndex === 1 ? '#FFB020' : fallbackIndex === 2 ? '#10B981' : '#00E5FF'
  );

  if (!raw || typeof raw !== 'object') {
    return { profile: base, repaired: true };
  }

  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 48) : base.id;
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 40)
      : base.name;
  const description =
    typeof obj.description === 'string' && obj.description.trim()
      ? obj.description.trim().slice(0, 120)
      : base.description;
  const icon: ProfileIconId = VALID_ICONS.has(obj.icon as ProfileIconId)
    ? (obj.icon as ProfileIconId)
    : base.icon;
  const slotIndex: 0 | 1 | 2 =
    obj.slotIndex === 0 || obj.slotIndex === 1 || obj.slotIndex === 2
      ? obj.slotIndex
      : ((fallbackIndex % 3) as 0 | 1 | 2);
  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : base.updatedAt;

  const layers = { ...base.layers };
  const rawLayers =
    obj.layers && typeof obj.layers === 'object'
      ? (obj.layers as Record<string, unknown>)
      : null;

  if (!rawLayers) {
    repaired = true;
  } else {
    for (const lid of VALID_LAYERS) {
      const defaults = createDefaultLayerMap(lid);
      const rawLayer = rawLayers[lid];
      if (!rawLayer || typeof rawLayer !== 'object') {
        layers[lid] = defaults;
        repaired = true;
      } else {
        const cleanMap: Record<string, string> = {};
        const rl = rawLayer as Record<string, unknown>;
        for (const k of MK75_KEYS) {
          const val = rl[k.id];
          if (typeof val === 'string' && KEYCODE_MAP[val]) {
            cleanMap[k.id] = val;
          } else {
            cleanMap[k.id] = defaults[k.id];
            if (val !== undefined) repaired = true;
          }
        }
        layers[lid] = cleanMap;
      }
    }
  }

  const knob = { ...base.knob };
  const rawKnob =
    obj.knob && typeof obj.knob === 'object' ? (obj.knob as Record<string, unknown>) : null;
  if (!rawKnob) {
    repaired = true;
  } else {
    for (const lid of VALID_LAYERS) {
      const kEntry = rawKnob[lid];
      if (kEntry && typeof kEntry === 'object') {
        const ke = kEntry as Record<string, unknown>;
        knob[lid] = {
          cw: sanitizeKeycodeId(ke.cw, base.knob[lid].cw),
          ccw: sanitizeKeycodeId(ke.ccw, base.knob[lid].ccw),
          press: sanitizeKeycodeId(ke.press, base.knob[lid].press),
          doubleClick: sanitizeKeycodeId(ke.doubleClick, base.knob[lid].doubleClick),
          longPress: sanitizeKeycodeId(ke.longPress, base.knob[lid].longPress),
        };
      } else {
        repaired = true;
      }
    }
  }

  const rawRgb =
    obj.rgb && typeof obj.rgb === 'object' ? (obj.rgb as Record<string, unknown>) : null;
  const perKeyClean: Record<string, string> = {};
  if (rawRgb?.perKeyColors && typeof rawRgb.perKeyColors === 'object') {
    for (const [k, v] of Object.entries(rawRgb.perKeyColors as Record<string, unknown>)) {
      if (typeof v === 'string' && HEX_RE.test(v)) {
        perKeyClean[k] = v.toUpperCase();
      }
    }
  }

  const rgb = rawRgb
    ? {
        mode: VALID_MODES.has(rawRgb.mode as RgbModeId) ? (rawRgb.mode as RgbModeId) : base.rgb.mode,
        primaryColor: sanitizeHex(rawRgb.primaryColor, base.rgb.primaryColor),
        secondaryColor: sanitizeHex(rawRgb.secondaryColor, base.rgb.secondaryColor),
        brightness: clampInt(rawRgb.brightness, 0, 100, base.rgb.brightness),
        speed: clampInt(rawRgb.speed, 1, 5, base.rgb.speed),
        direction:
          rawRgb.direction === 'ltr' ||
          rawRgb.direction === 'rtl' ||
          rawRgb.direction === 'ttb' ||
          rawRgb.direction === 'outward'
            ? rawRgb.direction
            : base.rgb.direction,
        perKeyColors: perKeyClean,
        sideStripEnabled:
          typeof rawRgb.sideStripEnabled === 'boolean'
            ? rawRgb.sideStripEnabled
            : base.rgb.sideStripEnabled,
        sideStripMode:
          rawRgb.sideStripMode === 'sync' ||
          rawRgb.sideStripMode === 'static' ||
          rawRgb.sideStripMode === 'neon_flow' ||
          rawRgb.sideStripMode === 'off'
            ? rawRgb.sideStripMode
            : base.rgb.sideStripMode,
        sideStripColor: sanitizeHex(rawRgb.sideStripColor, base.rgb.sideStripColor),
      }
    : ((repaired = true), base.rgb);

  const rawPerf =
    obj.performance && typeof obj.performance === 'object'
      ? (obj.performance as Record<string, unknown>)
      : null;
  const performance = rawPerf
    ? {
        pollingRateHz: VALID_POLLING.has(rawPerf.pollingRateHz as PollingRateHz)
          ? (rawPerf.pollingRateHz as PollingRateHz)
          : base.performance.pollingRateHz,
        debounceMs: clampInt(rawPerf.debounceMs, 1, 20, base.performance.debounceMs),
        winKeyLock:
          typeof rawPerf.winKeyLock === 'boolean'
            ? rawPerf.winKeyLock
            : base.performance.winKeyLock,
        nkro: typeof rawPerf.nkro === 'boolean' ? rawPerf.nkro : base.performance.nkro,
        sleepTimerMin: VALID_SLEEP.has(rawPerf.sleepTimerMin as SleepTimerMinutes)
          ? (rawPerf.sleepTimerMin as SleepTimerMinutes)
          : base.performance.sleepTimerMin,
      }
    : ((repaired = true), base.performance);

  return {
    profile: { id, name, description, icon, slotIndex, updatedAt, layers, knob, rgb, performance },
    repaired,
  };
}

function sanitizeMacros(raw: unknown): { macros: MacroDefinition[]; repaired: boolean } {
  const defaults = createDefaultMacros();
  if (!Array.isArray(raw) || raw.length === 0) {
    return { macros: defaults, repaired: true };
  }

  let repaired = false;
  const result: MacroDefinition[] = defaults.map((def, idx) => {
    const candidate = raw[idx];
    if (!candidate || typeof candidate !== 'object') {
      repaired = true;
      return def;
    }
    const c = candidate as Record<string, unknown>;
    const steps = Array.isArray(c.steps)
      ? c.steps
          .slice(0, 64)
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .map((s, sIdx) => ({
            id: typeof s.id === 'string' && s.id ? s.id : `m${idx + 1}_${sIdx}_${Date.now()}`,
            keycodeId: sanitizeKeycodeId(s.keycodeId, 'KC_A'),
            action: (s.action === 'up' ? 'up' : 'down') as 'down' | 'up',
            delayMs: clampInt(s.delayMs, 0, 10000, 20),
          }))
      : def.steps;

    return {
      id: def.id,
      index: def.index,
      name: typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 36) : def.name,
      playbackMode:
        c.playbackMode === 'once' || c.playbackMode === 'hold' || c.playbackMode === 'toggle'
          ? c.playbackMode
          : def.playbackMode,
      steps,
    };
  });

  return { macros: result, repaired };
}

export function validateAndRecoverState(raw: unknown): {
  state: MK75PersistedState;
  status: 'ok' | 'repaired' | 'corrupted';
} {
  const fallback = createCleanInitialState();
  if (!raw || typeof raw !== 'object') {
    return { state: fallback, status: 'corrupted' };
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) {
    return { state: fallback, status: 'corrupted' };
  }

  let anyRepaired = false;
  const rawProfiles = obj.profiles as unknown[];
  const profiles: MK75Profile[] = rawProfiles.slice(0, 100).map((item, idx) => {
    const res = sanitizeProfile(item, idx);
    if (res.repaired) anyRepaired = true;
    return res.profile;
  });

  const macroRes = sanitizeMacros(obj.macros);
  if (macroRes.repaired) anyRepaired = true;

  const activeLayer: LayerId = VALID_LAYERS.includes(obj.activeLayer as LayerId)
    ? (obj.activeLayer as LayerId)
    : 'winBase';

  const activeProfileId = profiles.some((p) => p.id === obj.activeProfileId)
    ? (obj.activeProfileId as string)
    : profiles[0].id;

  return {
    state: {
      activeProfileId,
      activeLayer,
      profiles,
      macros: macroRes.macros,
    },
    status: anyRepaired ? 'repaired' : 'ok',
  };
}

function computeIntegrityHash(data: MK75PersistedState): string {
  const str = JSON.stringify(data);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function createBackupFile(state: MK75PersistedState): MK75BackupFile {
  return {
    app: 'lingbao-mk75',
    schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    integrityHash: computeIntegrityHash(state),
    data: state,
  };
}

export function validateBackupRestore(raw: unknown): {
  ok: boolean;
  state?: MK75PersistedState;
  warning?: string;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      ok: false,
      error: 'This backup file is empty or damaged. Select a valid Lingbao MK75 backup file and try again.',
    };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'lingbao-mk75') {
    return {
      ok: false,
      error: 'This file is not a Lingbao MK75 backup. Choose a backup file exported from this configurator and try again.',
    };
  }

  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) {
    return {
      ok: false,
      error: 'This backup file is missing version information and cannot be loaded. Try a different backup file.',
    };
  }

  if (obj.schemaVersion > CURRENT_BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'This backup was saved by a newer version of the configurator. Refresh or update the app and try restoring again.',
    };
  }

  if (!obj.data || typeof obj.data !== 'object') {
    return {
      ok: false,
      error: 'No keyboard profiles were found inside this backup file. Select another backup file and try again.',
    };
  }

  const validated = validateAndRecoverState(obj.data);
  if (validated.status === 'corrupted') {
    return {
      ok: false,
      error: 'The profile data in this backup file is damaged and cannot be loaded. Choose an undamaged backup file and try again.',
    };
  }

  const expectedHash =
    typeof obj.integrityHash === 'string' ? obj.integrityHash : null;
  const actualHash = computeIntegrityHash(obj.data as MK75PersistedState);
  if (expectedHash && expectedHash !== actualHash) {
    return {
      ok: false,
      error: 'This backup file appears incomplete or edited outside the app, so it could not be loaded. Re-download the file or choose another backup.',
    };
  }

  return {
    ok: true,
    state: validated.state,
    warning:
      validated.status === 'repaired'
        ? 'Your backup was restored, and a few unsupported settings were safely reset to defaults.'
        : undefined,
  };
}

export function validateSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_APP_SETTINGS;
  const o = raw as Record<string, unknown>;
  return {
    theme: o.theme === 'light' || o.theme === 'system' ? o.theme : 'dark',
    density: o.density === 'compact' ? 'compact' : 'comfortable',
    language:
      o.language === 'es' || o.language === 'de' || o.language === 'ja' || o.language === 'en'
        ? o.language
        : 'en',
    autoSave: typeof o.autoSave === 'boolean' ? o.autoSave : true,
    highContrast: typeof o.highContrast === 'boolean' ? o.highContrast : false,
    reducedMotion: typeof o.reducedMotion === 'boolean' ? o.reducedMotion : false,
    firmwareWriteProtection:
      typeof o.firmwareWriteProtection === 'boolean' ? o.firmwareWriteProtection : true,
    showAllLayerBadges:
      typeof o.showAllLayerBadges === 'boolean' ? o.showAllLayerBadges : true,
    batteryPollIntervalSec: VALID_BATTERY_POLL.has(o.batteryPollIntervalSec as BatteryPollIntervalSec)
      ? (o.batteryPollIntervalSec as BatteryPollIntervalSec)
      : 60,
  };
}

export function detectKeyConflicts(profile: MK75Profile, activeLayer: LayerId): KeyConflict[] {
  const conflicts: KeyConflict[] = [];
  const winBase = profile.layers.winBase;
  const macBase = profile.layers.macBase;

  const hasWinFnTrigger = Object.values(winBase).some((kc) => kc === 'MO_1' || kc === 'TG_1');
  if (!hasWinFnTrigger) {
    conflicts.push({
      id: 'missing_win_fn',
      severity: 'error',
      title: 'Unreachable Fn Layer 1',
      detail: 'Windows Base Layer has no Fn / MO(1) or TG(1) trigger key assigned.',
      keyId: 'K_FN',
      layer: 'winBase',
    });
  }

  const hasMacFnTrigger = Object.values(macBase).some((kc) => kc === 'MO_3' || kc === 'MO_1');
  if (!hasMacFnTrigger) {
    conflicts.push({
      id: 'missing_mac_fn',
      severity: 'warn',
      title: 'No Mac Fn Trigger',
      detail: 'Mac Mode Layer has no Mac Fn key assigned; Mac Fn bindings cannot be activated.',
      keyId: 'K_FN',
      layer: 'macBase',
    });
  }

  if (profile.performance.winKeyLock && profile.layers[activeLayer]['K_LWIN'] === 'KC_LGUI') {
    conflicts.push({
      id: 'win_locked_notice',
      severity: 'warn',
      title: 'Left Win Key Suppressed',
      detail: 'Win-Key Lock is enabled, suppressing Left Win key output.',
      keyId: 'K_LWIN',
      layer: activeLayer,
    });
  }

  if (activeLayer === 'winBase' || activeLayer === 'macBase') {
    const map = profile.layers[activeLayer];
    const hasEnter = Object.values(map).some((kc) => kc === 'KC_ENT');
    if (!hasEnter) {
      conflicts.push({
        id: 'missing_enter',
        severity: 'error',
        title: 'No Enter Key Assigned',
        detail: `No switch on ${activeLayer} is currently bound to Enter (KC_ENT).`,
        keyId: 'K_ENT',
        layer: activeLayer,
      });
    }

    const macroCounts: Record<string, string[]> = {};
    for (const [keyId, kc] of Object.entries(map)) {
      if (kc.startsWith('MACRO_')) {
        macroCounts[kc] = [...(macroCounts[kc] ?? []), keyId];
      }
    }
    for (const [kc, keyIds] of Object.entries(macroCounts)) {
      if (keyIds.length > 1) {
        conflicts.push({
          id: `dup_${kc}`,
          severity: 'warn',
          title: `Duplicate ${kc} Assignment`,
          detail: `${kc} is bound to ${keyIds.length} keys (${keyIds.map((k) => k.replace('K_', '')).join(', ')}).`,
          keyId: keyIds[0],
          layer: activeLayer,
        });
      }
    }
  }

  return conflicts;
}
