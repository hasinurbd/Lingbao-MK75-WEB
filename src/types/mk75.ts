export type LayerId = 'winBase' | 'winFn' | 'macBase' | 'macFn';

export type PrimaryTab =
  | 'dashboard'
  | 'lighting'
  | 'knob'
  | 'macros'
  | 'profiles'
  | 'settings';

export type StudioTab = PrimaryTab | 'keymap';

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'syncing'
  | 'error';

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed';

export type HidErrorCode =
  | 'UNSUPPORTED_BROWSER'
  | 'PERMISSION_REVOKED'
  | 'DISCONNECTED'
  | 'UNSUPPORTED_INTERFACE'
  | 'FIRMWARE_MISMATCH'
  | 'WRITE_FAILED'
  | 'CANCELLED';

export type KeycodeCategory =
  | 'basic'
  | 'modifiers'
  | 'media'
  | 'mk75'
  | 'layers';

export type AppTheme = 'dark' | 'light' | 'system';
export type LayoutDensity = 'comfortable' | 'compact';
export type AppLanguage = 'en' | 'es' | 'de' | 'ja';
export type ProfileIconId = 'briefcase' | 'gamepad' | 'music' | 'code' | 'sparkles' | 'layers';
export type BatteryPollIntervalSec = 30 | 60 | 180 | 300 | 0;

export interface AppSettings {
  theme: AppTheme;
  density: LayoutDensity;
  language: AppLanguage;
  autoSave: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  firmwareWriteProtection: boolean;
  showAllLayerBadges: boolean;
  batteryPollIntervalSec: BatteryPollIntervalSec;
}

export interface NotificationEntry {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'success' | 'warn' | 'error';
  timestamp: string;
  read: boolean;
}

export interface KeyConflict {
  id: string;
  severity: 'warn' | 'error';
  title: string;
  detail: string;
  keyId?: string;
  layer?: LayerId;
}

export interface KeycodeDef {
  id: string;
  label: string;
  subLabel?: string;
  hidCode: number;
  category: KeycodeCategory;
  description: string;
}

export interface MK75KeyDef {
  id: string;
  browserCode: string;
  row: number;
  col: number;
  xU: number;
  yU: number;
  widthU: number;
  nx: number;
  ny: number;
  defaultWinBase: string;
  defaultWinFn: string;
  defaultMacBase: string;
  defaultMacFn: string;
}

export interface KnobBinding {
  cw: string;
  ccw: string;
  press: string;
  doubleClick: string;
  longPress: string;
}

export type RgbModeId =
  | 'static'
  | 'rainbow_wave'
  | 'breathing'
  | 'reactive_ripple'
  | 'keypress_trail'
  | 'spectrum_cycle'
  | 'raindrop'
  | 'aurora'
  | 'vertical_scan'
  | 'vortex'
  | 'sine_wave'
  | 'starlight'
  | 'neon_dual'
  | 'radar_sweep'
  | 'plasma_drift'
  | 'typewriter_burst'
  | 'custom_per_key'
  | 'off';

export type RgbDirection = 'ltr' | 'rtl' | 'ttb' | 'outward';
export type SideStripMode = 'sync' | 'static' | 'neon_flow' | 'off';

export interface RgbConfig {
  mode: RgbModeId;
  primaryColor: string;
  secondaryColor: string;
  brightness: number;
  speed: number;
  direction: RgbDirection;
  perKeyColors: Record<string, string>;
  sideStripEnabled: boolean;
  sideStripMode: SideStripMode;
  sideStripColor: string;
}

export type MacroPlaybackMode = 'once' | 'hold' | 'toggle';

export interface MacroStep {
  id: string;
  keycodeId: string;
  action: 'down' | 'up';
  delayMs: number;
}

export interface MacroDefinition {
  id: string;
  index: number;
  name: string;
  playbackMode: MacroPlaybackMode;
  steps: MacroStep[];
}

export type PollingRateHz = 125 | 250 | 500 | 1000;
export type SleepTimerMinutes = 1 | 3 | 5 | 15 | 0;

export interface PerformanceConfig {
  pollingRateHz: PollingRateHz;
  debounceMs: number;
  winKeyLock: boolean;
  nkro: boolean;
  sleepTimerMin: SleepTimerMinutes;
}

export interface MK75Profile {
  id: string;
  name: string;
  description: string;
  icon: ProfileIconId;
  slotIndex: 0 | 1 | 2;
  updatedAt: string;
  layers: Record<LayerId, Record<string, string>>;
  knob: Record<LayerId, KnobBinding>;
  rgb: RgbConfig;
  performance: PerformanceConfig;
}

export interface MK75PersistedState {
  activeProfileId: string;
  activeLayer: LayerId;
  profiles: MK75Profile[];
  macros: MacroDefinition[];
}

export interface MK75BackupFile {
  app: 'lingbao-mk75';
  schemaVersion: number;
  createdAt: string;
  integrityHash: string;
  data: MK75PersistedState;
}

export interface DeviceDiagnostics {
  connected: boolean;
  connectionState: ConnectionState;
  autoDetected: boolean;
  deviceName: string | null;
  vendorId: string | null;
  productId: string | null;
  transportLabel: 'USB-C' | '2.4GHz' | null;
  hasWritableVendorInterface: boolean;
  firmwareVersion: string | null;
  firmwareSupported: boolean | null;
  batteryPct: number | null;
  batteryCharging: boolean | null;
  batteryLastUpdated: string | null;
  collectionsCount: number;
  collectionSummaries: string[];
  lastPingMs: number | null;
  lastError: string | null;
  errorCode: HidErrorCode | null;
}

export interface HidWriteResult {
  ok: boolean;
  error?: string;
  errorCode?: HidErrorCode;
}
