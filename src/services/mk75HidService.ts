import {
  getKeycodeDef,
  LIGHTING_MODES,
  MK75_KEY_BY_ID,
} from '../data/mk75Layout';
import {
  BatteryPollIntervalSec,
  ConnectionState,
  DeviceDiagnostics,
  HidErrorCode,
  HidWriteResult,
  KnobBinding,
  LayerId,
  MacroDefinition,
  MK75Profile,
  PerformanceConfig,
  RgbConfig,
} from '../types/mk75';

interface WebHIDFilter {
  vendorId?: number;
  productId?: number;
  usagePage?: number;
  usage?: number;
}

interface WebHIDReportItemInfo {
  reportSize?: number;
  reportCount?: number;
}

interface WebHIDReportInfo {
  reportId?: number;
  items?: WebHIDReportItemInfo[];
}

interface WebHIDCollectionInfo {
  usagePage?: number;
  usage?: number;
  featureReports?: WebHIDReportInfo[];
  outputReports?: WebHIDReportInfo[];
  inputReports?: WebHIDReportInfo[];
}

export interface WebHIDDevice {
  opened: boolean;
  vendorId: number;
  productId: number;
  productName: string;
  collections: WebHIDCollectionInfo[];
  open: () => Promise<void>;
  close: () => Promise<void>;
  sendReport: (reportId: number, data: BufferSource) => Promise<void>;
  sendFeatureReport: (reportId: number, data: BufferSource) => Promise<void>;
  receiveFeatureReport?: (reportId: number) => Promise<DataView>;
  addEventListener: (type: string, listener: (ev: any) => void) => void;
  removeEventListener: (type: string, listener: (ev: any) => void) => void;
}

interface NavigatorWithHID extends Navigator {
  hid?: {
    requestDevice: (options: { filters: WebHIDFilter[] }) => Promise<WebHIDDevice[]>;
    getDevices: () => Promise<WebHIDDevice[]>;
    addEventListener: (type: string, listener: (ev: any) => void) => void;
    removeEventListener?: (type: string, listener: (ev: any) => void) => void;
  };
}

interface HidWriteRoute {
  device: WebHIDDevice;
  kind: 'feature' | 'output';
  reportId: number;
  size: number;
  usagePage: number;
}

export const MK75_USB = {
  wiredVendorId: 0x258a,
  wiredProductId: 0x010c,
  wirelessVendorId: 0x3554,
  wirelessProductId: 0xfa09,
  bluetoothProductId: 0xfa07,
  vendorUsagePage: 0xff00,
  wirelessUsagePage: 0xff02,
  wirelessUsage: 0x02,
} as const;

/**
 * Hardware selection filters aligned with web-driver-mk75.
 * Intentionally excludes protected standard keyboard collections (0x01:0x06)
 * so Chrome cannot select a read-only boot collection that blocks WebHID writes.
 */
export const MK75_FILTERS: WebHIDFilter[] = [
  { vendorId: MK75_USB.wiredVendorId, productId: MK75_USB.wiredProductId, usagePage: MK75_USB.vendorUsagePage },
  { vendorId: MK75_USB.wirelessVendorId, productId: MK75_USB.wirelessProductId },
  { usagePage: MK75_USB.wirelessUsagePage, usage: MK75_USB.wirelessUsage },
  { usagePage: MK75_USB.vendorUsagePage },
];

export const MK75_COMMANDS = {
  KEYMAP_WRITE: 0x01,
  KNOB_WRITE: 0x02,
  RGB_CONFIG: 0x03,
  PER_KEY_RGB: 0x04,
  MACRO_UPLOAD: 0x05,
  PERF_POLLING: 0x06,
  PROFILE_SWITCH: 0x07,
  DEVICE_INFO: 0x08,
  FLASH_COMMIT: 0x09,
  BATTERY_STATUS: 0x0a,
  FACTORY_RESET: 0xfe,
} as const;

const LAYER_INDEX: Record<LayerId, number> = {
  winBase: 0,
  winFn: 1,
  macBase: 2,
  macFn: 3,
};

const SESSION_KEY = 'mk75.hid.session';
const GLOBAL_SINGLETON_KEY = '__lingbao_mk75_hid_singleton_v3__';

const IS_DEV =
  typeof import.meta !== 'undefined' &&
  Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

function devLog(message: string, detail?: unknown): void {
  if (IS_DEV) {
    if (detail !== undefined) console.debug(`[MK75-HID] ${message}`, detail);
    else console.debug(`[MK75-HID] ${message}`);
  }
}

function devWarn(message: string, detail?: unknown): void {
  if (IS_DEV) {
    if (detail !== undefined) console.warn(`[MK75-HID] ${message}`, detail);
    else console.warn(`[MK75-HID] ${message}`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined') window.setTimeout(resolve, ms);
    else setTimeout(resolve, ms);
  });
}

function hexToRgbBytes(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0, 229, 255];
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

export function computeMk75Checksum(bytes63: Uint8Array | number[]): number {
  let acc = 0x5a;
  for (let i = 0; i < 63; i++) {
    acc = (acc ^ bytes63[i]) + (bytes63[i] & 0x0f);
  }
  return acc & 0xff;
}

export function profileIdToIndex(profileOrSlot: string | number): number {
  if (typeof profileOrSlot === 'number') {
    return Math.max(0, Math.min(2, Math.round(profileOrSlot)));
  }
  if (profileOrSlot === 'profile_2') return 1;
  if (profileOrSlot === 'profile_3') return 2;
  return 0;
}

function computeReportSizeBytes(report: WebHIDReportInfo | undefined, fallback: number): number {
  if (!report || !Array.isArray(report.items) || report.items.length === 0) {
    return fallback;
  }
  let bits = 0;
  for (const item of report.items) {
    bits += (item.reportSize ?? 0) * (item.reportCount ?? 0);
  }
  const bytes = Math.ceil(bits / 8);
  return bytes > 0 ? bytes : fallback;
}

function isVendorUsagePage(usagePage?: number): boolean {
  return usagePage !== undefined && usagePage >= 0xff00;
}

function mk75MatchPriority(dev: WebHIDDevice): number {
  const hasVendor = (dev.collections ?? []).some((c) => isVendorUsagePage(c.usagePage));
  if (dev.vendorId === MK75_USB.wiredVendorId && dev.productId === MK75_USB.wiredProductId && hasVendor) {
    return 100;
  }
  if (
    dev.vendorId === MK75_USB.wirelessVendorId &&
    (dev.productId === MK75_USB.wirelessProductId || dev.productId === MK75_USB.bluetoothProductId)
  ) {
    return 95;
  }
  return hasVendor ? 50 : 0;
}

function matchesMk75Device(dev: WebHIDDevice): boolean {
  return mk75MatchPriority(dev) > 0;
}

type StatusListener = (status: DeviceDiagnostics) => void;

class MK75HidService {
  private primaryDevice: WebHIDDevice | null = null;
  private activeDevices: WebHIDDevice[] = [];
  private writeRoutes: HidWriteRoute[] = [];
  private readRoutes: HidWriteRoute[] = [];
  private inputListeners = new WeakMap<WebHIDDevice, (ev: { reportId: number; data: DataView }) => void>();
  private statusListeners = new Set<StatusListener>();

  private connectionState: ConnectionState = 'disconnected';
  private autoDetected = false;
  private manualDisconnect = false;
  private listenersAttached = false;

  private firmwareVersion: string | null = null;
  private firmwareSupported: boolean | null = null;
  private batteryPct: number | null = null;
  private batteryCharging: boolean | null = null;
  private batteryLastUpdated: string | null = null;
  private lastPingMs: number | null = null;
  private lastError: string | null = null;
  private errorCode: HidErrorCode | null = null;

  private batteryPollTimer: number | null = null;
  private batteryPollIntervalSec: BatteryPollIntervalSec = 60;
  private reconnectRetryTimer: number | null = null;
  private ioQueue: Promise<unknown> = Promise.resolve();
  private recoveryInFlight: Promise<boolean> | null = null;

  constructor() {
    this.registerEnvironmentListeners();
  }

  private registerEnvironmentListeners(): void {
    if (this.listenersAttached || typeof navigator === 'undefined') return;
    this.listenersAttached = true;

    const nav = navigator as NavigatorWithHID;
    nav.hid?.addEventListener('connect', (ev: { device?: WebHIDDevice }) => {
      if (!ev.device || this.manualDisconnect) return;
      if (!matchesMk75Device(ev.device)) return;
      devLog('Browser HID connect event received', {
        productName: ev.device.productName,
        vid: ev.device.vendorId,
        pid: ev.device.productId,
      });
      this.recoverConnectionSilently(true).catch(() => {});
    });

    nav.hid?.addEventListener('disconnect', (ev: { device?: WebHIDDevice }) => {
      if (!ev.device) return;
      const isActiveHandle =
        ev.device === this.primaryDevice || this.activeDevices.includes(ev.device);
      if (!isActiveHandle) return;

      devWarn('Browser HID disconnect event received', {
        productName: ev.device.productName,
        manual: this.manualDisconnect,
      });

      this.detachHandlesOnly();

      if (this.manualDisconnect) {
        this.connectionState = 'disconnected';
        this.notifyStatus();
        return;
      }

      // Attempt automatic USB/sleep/dongle wake recovery before showing disconnect error
      if (this.hasActiveSessionPreference()) {
        this.connectionState = 'reconnecting';
        this.lastError = null;
        this.errorCode = null;
        this.notifyStatus();
        this.scheduleDisconnectRecoveryCheck();
      } else {
        this.connectionState = 'disconnected';
        this.lastError =
          'Your MK75 was disconnected. Reconnect the cable or wireless receiver, then click Reconnect Keyboard.';
        this.errorCode = 'DISCONNECTED';
        this.notifyStatus();
      }
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !this.manualDisconnect) {
          this.handleWakeOrFocus().catch(() => {});
        }
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', () => {
        if (!this.manualDisconnect) {
          this.handleWakeOrFocus().catch(() => {});
        }
      });
    }
  }

  private scheduleDisconnectRecoveryCheck(): void {
    if (typeof window === 'undefined') return;
    if (this.reconnectRetryTimer !== null) {
      window.clearTimeout(this.reconnectRetryTimer);
    }
    this.reconnectRetryTimer = window.setTimeout(async () => {
      this.reconnectRetryTimer = null;
      if (this.manualDisconnect || this.isConnected()) return;
      const recovered = await this.recoverConnectionSilently(true);
      if (!recovered && !this.isConnected()) {
        this.connectionState = 'disconnected';
        this.lastError =
          'Your MK75 was unplugged or went out of wireless range. Reconnect the cable or wireless receiver, then click Reconnect Keyboard.';
        this.errorCode = 'DISCONNECTED';
        this.notifyStatus();
      }
    }, 1500);
  }

  private async handleWakeOrFocus(): Promise<void> {
    if (!this.isSupported() || this.manualDisconnect) return;
    if (!this.hasActiveSessionPreference()) return;
    if (this.isConnected() && this.writeRoutes.every((r) => r.device.opened)) {
      return;
    }
    await this.recoverConnectionSilently(true);
  }

  private hasActiveSessionPreference(): boolean {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY) === 'active';
    } catch {
      return false;
    }
  }

  private setSessionPreference(active: boolean): void {
    try {
      if (typeof sessionStorage === 'undefined') return;
      if (active) sessionStorage.setItem(SESSION_KEY, 'active');
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Storage unavailable
    }
  }

  /**
   * Serializes every HID command / read / write so firmware transactions never overlap.
   */
  private enqueueIo<T>(task: () => Promise<T>): Promise<T> {
    const run = this.ioQueue.then(task, task);
    this.ioQueue = run.catch(() => undefined);
    return run;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'hid' in navigator;
  }

  public isConnected(): boolean {
    if (!this.primaryDevice || !this.primaryDevice.opened) return false;
    return this.activeDevices.some((d) => d.opened);
  }

  private hasWritableVendorCollection(devList?: WebHIDDevice[]): boolean {
    const list = devList ?? this.activeDevices;
    return list.some((dev) =>
      (dev.collections ?? []).some(
        (c) =>
          isVendorUsagePage(c.usagePage) &&
          ((c.featureReports?.length ?? 0) > 0 || (c.outputReports?.length ?? 0) > 0)
      )
    );
  }

  public getDiagnostics(): DeviceDiagnostics {
    const dev = this.primaryDevice;
    const connected = this.isConnected();
    const nameLower = (dev?.productName ?? '').toLowerCase();
    const isWirelessVid = dev?.vendorId === MK75_USB.wirelessVendorId;
    const transportLabel = !connected
      ? null
      : isWirelessVid || nameLower.includes('2.4') || nameLower.includes('dongle') || nameLower.includes('receiver')
        ? '2.4GHz'
        : 'USB-C';

    const collectionSummaries = this.activeDevices.flatMap((d) =>
      (d.collections ?? []).map((c, idx) => {
        const up =
          c.usagePage !== undefined
            ? `0x${c.usagePage.toString(16).toUpperCase().padStart(4, '0')}`
            : '0x0000';
        const u =
          c.usage !== undefined
            ? `0x${c.usage.toString(16).toUpperCase().padStart(2, '0')}`
            : '0x00';
        return `#${idx + 1} UsagePage ${up} / Usage ${u} (IN:${c.inputReports?.length ?? 0} OUT:${c.outputReports?.length ?? 0} FEAT:${c.featureReports?.length ?? 0})`;
      })
    );

    return {
      connected,
      connectionState: this.connectionState,
      autoDetected: this.autoDetected,
      deviceName: dev?.productName || null,
      vendorId: dev ? `0x${dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}` : null,
      productId: dev ? `0x${dev.productId.toString(16).toUpperCase().padStart(4, '0')}` : null,
      transportLabel,
      hasWritableVendorInterface: this.writeRoutes.length > 0 && this.hasWritableVendorCollection(),
      firmwareVersion: this.firmwareVersion,
      firmwareSupported: this.firmwareSupported,
      batteryPct: this.batteryPct,
      batteryCharging: this.batteryCharging,
      batteryLastUpdated: this.batteryLastUpdated,
      collectionsCount: collectionSummaries.length,
      collectionSummaries,
      lastPingMs: this.lastPingMs,
      lastError: this.lastError,
      errorCode: this.errorCode,
    };
  }

  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  private notifyStatus(): void {
    const diag = this.getDiagnostics();
    this.statusListeners.forEach((fn) => fn(diag));
  }

  private attachInputListener(dev: WebHIDDevice): void {
    if (this.inputListeners.has(dev)) return;
    const handler = (ev: { reportId: number; data: DataView }) => {
      const len = ev.data.byteLength;
      if (len < 2) return;
      const bytes = new Uint8Array(Math.min(64, len));
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = ev.data.getUint8(i);
      }
      this.parseFirmwareStatusPacket(ev.reportId ?? 0, bytes);
    };
    dev.addEventListener('inputreport', handler);
    this.inputListeners.set(dev, handler);
  }

  private removeInputListener(dev: WebHIDDevice): void {
    const handler = this.inputListeners.get(dev);
    if (handler) {
      try {
        dev.removeEventListener('inputreport', handler);
      } catch {
        // Ignore cleanup errors on disconnected devices
      }
      this.inputListeners.delete(dev);
    }
  }

  private detachHandlesOnly(): void {
    if (this.batteryPollTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.batteryPollTimer);
      this.batteryPollTimer = null;
    }
    for (const dev of this.activeDevices) {
      this.removeInputListener(dev);
    }
    this.primaryDevice = null;
    this.activeDevices = [];
    this.writeRoutes = [];
    this.readRoutes = [];
    this.lastPingMs = null;
  }

  private resetDeviceTelemetry(): void {
    this.autoDetected = false;
    this.firmwareVersion = null;
    this.firmwareSupported = null;
    this.batteryPct = null;
    this.batteryCharging = null;
    this.batteryLastUpdated = null;
  }

  private collectSiblingDevices(seed: WebHIDDevice, allAuthorized: WebHIDDevice[]): WebHIDDevice[] {
    const siblings = new Set<WebHIDDevice>([seed]);
    for (const cand of allAuthorized) {
      if (cand.vendorId === seed.vendorId && cand.productId === seed.productId) {
        siblings.add(cand);
      }
    }
    // Prefer interfaces exposing vendor usage pages (>= 0xFF00) first
    return [...siblings].sort((a, b) => {
      const aVendor = (a.collections ?? []).some((c) => isVendorUsagePage(c.usagePage)) ? 0 : 1;
      const bVendor = (b.collections ?? []).some((c) => isVendorUsagePage(c.usagePage)) ? 0 : 1;
      return aVendor - bVendor;
    });
  }

  private buildRoutes(devices: WebHIDDevice[]): { write: HidWriteRoute[]; read: HidWriteRoute[] } {
    const featureRoutes: HidWriteRoute[] = [];
    const outputRoutes: HidWriteRoute[] = [];

    for (const dev of devices) {
      if (!dev.opened) continue;
      for (const col of dev.collections ?? []) {
        if (!isVendorUsagePage(col.usagePage)) continue;
        const usagePage = col.usagePage ?? 0xff00;

        for (const rep of col.featureReports ?? []) {
          const rid = rep.reportId ?? 0x06;
          const size = computeReportSizeBytes(rep, 64);
          featureRoutes.push({
            device: dev,
            kind: 'feature',
            reportId: rid,
            size,
            usagePage,
          });
        }

        for (const rep of col.outputReports ?? []) {
          const rid = rep.reportId ?? 0x00;
          const fallback = usagePage === MK75_USB.wirelessUsagePage ? 19 : 64;
          const size = computeReportSizeBytes(rep, fallback);
          outputRoutes.push({
            device: dev,
            kind: 'output',
            reportId: rid,
            size,
            usagePage,
          });
        }
      }
    }

    // Prioritize writable channels safely:
    // 1) Vendor feature reports with >= 64 byte payload (0x06 or 0x08)
    // 2) Wireless vendor output reports (0xFF02: 0x15 / 0x13)
    // 3) Remaining vendor feature/output reports
    const scoreRoute = (r: HidWriteRoute): number => {
      if (r.kind === 'feature') {
        if (r.reportId === 0x06 && r.size >= 64) return 100;
        if (r.reportId === 0x08 && r.size >= 64) return 95;
        if (r.size >= 64) return 90;
        if (r.reportId === 0x05) return 70;
        return 60;
      }
      if (r.usagePage === MK75_USB.wirelessUsagePage && (r.reportId === 0x15 || r.reportId === 0x13)) {
        return 85;
      }
      if (r.size >= 16) return 75;
      return 50;
    };

    const write = [...featureRoutes, ...outputRoutes].sort((a, b) => scoreRoute(b) - scoreRoute(a));
    const read = [...featureRoutes].sort((a, b) => scoreRoute(b) - scoreRoute(a));

    return { write, read };
  }

  private parseFirmwareStatusPacket(reportId: number, bytes: Uint8Array): void {
    if (bytes.length < 2) return;

    const nowClock = (() => {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    })();

    // Format A: MK75 DEVICE_INFO ACK (header 0x08, status 0x88)
    if (bytes.length >= 8 && bytes[0] === 0x08 && bytes[1] === (MK75_COMMANDS.DEVICE_INFO | 0x80)) {
      const major = bytes[6];
      const minor = bytes[7];
      if (major > 0 && major < 20) {
        this.firmwareVersion = `v${major}.${String(minor).padStart(2, '0')}`;
        this.firmwareSupported = major === 1;
        if (!this.firmwareSupported) {
          this.lastError = `Your keyboard firmware (${this.firmwareVersion}) may not support every setting here. Update your keyboard firmware if changes do not apply.`;
          this.errorCode = 'FIRMWARE_MISMATCH';
        }
      }
      const bat = bytes[5];
      if (bat >= 1 && bat <= 100) {
        this.batteryPct = bat;
        this.batteryCharging = bytes[4] === 1 || bytes[4] === 2 ? true : bytes[4] === 0 ? false : null;
        this.batteryLastUpdated = nowClock;
      }
      this.notifyStatus();
      return;
    }

    // Format B: MK75 Dedicated BATTERY_STATUS ACK (0x08 + 0x8A, or 0x0A + 0x8A)
    if (
      bytes.length >= 6 &&
      (bytes[0] === 0x08 || bytes[0] === 0x0a) &&
      bytes[1] === (MK75_COMMANDS.BATTERY_STATUS | 0x80)
    ) {
      const candidateA = bytes[4];
      const candidateB = bytes[5];
      if (candidateA >= 1 && candidateA <= 100) {
        this.batteryPct = candidateA;
        this.batteryCharging = candidateB === 1 || candidateB === 2 ? true : candidateB === 0 ? false : null;
        this.batteryLastUpdated = nowClock;
        this.notifyStatus();
      } else if (candidateB >= 1 && candidateB <= 100) {
        this.batteryPct = candidateB;
        this.batteryCharging = candidateA === 1 || candidateA === 2 ? true : candidateA === 0 ? false : null;
        this.batteryLastUpdated = nowClock;
        this.notifyStatus();
      }
      return;
    }

    // Format C: Standard HID Vendor / 2.4GHz Dongle Battery Report (reportId 0x08, 0x0A, 0x04, or 0x13)
    if (
      (reportId === 0x08 || reportId === 0x0a || reportId === 0x04 || reportId === 0x13) &&
      bytes.length >= 4 &&
      (bytes[0] === 0x8a || bytes[0] === 0x4a)
    ) {
      const pct = bytes[1];
      if (pct >= 1 && pct <= 100) {
        this.batteryPct = pct;
        this.batteryCharging = bytes[2] === 1 || bytes[2] === 0x10 ? true : bytes[2] === 0 ? false : null;
        this.batteryLastUpdated = nowClock;
        this.notifyStatus();
      }
    }
  }

  private async openDeviceGroup(
    candidates: WebHIDDevice[],
    wasAutoDetected: boolean,
    skipInitialTelemetry = false
  ): Promise<HidWriteResult> {
    if (candidates.length === 0) {
      return {
        ok: false,
        error: 'No compatible MK75 keyboard was found.',
        errorCode: 'DISCONNECTED',
      };
    }

    const nav = navigator as NavigatorWithHID;
    let authorized: WebHIDDevice[] = [];
    try {
      authorized = (await nav.hid?.getDevices()) ?? [];
    } catch {
      authorized = [];
    }

    const sortedCandidates = [...candidates].sort((a, b) => mk75MatchPriority(b) - mk75MatchPriority(a));
    const seed = sortedCandidates[0];
    const siblings = this.collectSiblingDevices(seed, authorized);
    const vendorSiblings = siblings.filter((d) =>
      (d.collections ?? []).some((c) => isVendorUsagePage(c.usagePage))
    );
    const targetsToOpen = vendorSiblings.length > 0 ? vendorSiblings : [seed];

    this.connectionState = wasAutoDetected ? 'reconnecting' : 'connecting';
    this.lastError = null;
    this.errorCode = null;
    this.notifyStatus();

    const openedDevices: WebHIDDevice[] = [];
    let lastOpenError: unknown = null;

    for (const dev of targetsToOpen) {
      try {
        if (!dev.opened) {
          await dev.open();
        }
        openedDevices.push(dev);
      } catch (err) {
        lastOpenError = err;
        devWarn('Failed to open sibling HID handle', {
          productName: dev.productName,
          err: err instanceof Error ? err.message : String(err),
        });
      }
    }

    if (openedDevices.length === 0) {
      devWarn('Unable to open any HID interface on MK75', lastOpenError);
      const msg =
        'Your keyboard could not be opened right now. Close any other keyboard software running on your computer, then reconnect and try again.';
      this.connectionState = 'error';
      this.lastError = msg;
      this.errorCode = 'PERMISSION_REVOKED';
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: 'PERMISSION_REVOKED' };
    }

    // Clear old listeners and bind the active singleton handle set
    for (const old of this.activeDevices) {
      if (!openedDevices.includes(old)) this.removeInputListener(old);
    }

    for (const dev of openedDevices) {
      this.attachInputListener(dev);
    }

    this.primaryDevice =
      openedDevices.find((d) => (d.collections ?? []).some((c) => isVendorUsagePage(c.usagePage))) ??
      openedDevices[0];
    this.activeDevices = openedDevices;
    this.autoDetected = wasAutoDetected;
    this.manualDisconnect = false;
    this.setSessionPreference(true);

    const routes = this.buildRoutes(openedDevices);
    this.writeRoutes = routes.write;
    this.readRoutes = routes.read;

    devLog('Opened MK75 sibling handles', {
      count: openedDevices.length,
      writeRoutes: this.writeRoutes.map((r) => ({
        kind: r.kind,
        reportId: `0x${r.reportId.toString(16)}`,
        size: r.size,
        usagePage: `0x${r.usagePage.toString(16)}`,
      })),
    });

    if (this.writeRoutes.length === 0 || !this.hasWritableVendorCollection(openedDevices)) {
      this.connectionState = 'connected';
      this.lastError =
        'Your keyboard is connected in read-only mode and cannot save settings. Reconnect the device and choose the MK75 configuration option in the browser prompt.';
      this.errorCode = 'UNSUPPORTED_INTERFACE';
      this.notifyStatus();
      return { ok: true };
    }

    this.connectionState = 'connected';
    this.lastError = null;
    this.errorCode = null;
    this.notifyStatus();

    // Non-blocking battery + firmware restore (silent so optional telemetry probes never show false error alerts)
    if (!skipInitialTelemetry) {
      this.queryBatteryStatus(0, true).catch(() => {});
    }

    this.restartBatteryPollTimer();

    return { ok: true };
  }

  public setBatteryPollInterval(seconds: BatteryPollIntervalSec): void {
    if (this.batteryPollIntervalSec === seconds) return;
    this.batteryPollIntervalSec = seconds;
    devLog('Updated battery poll interval', { seconds });
    if (this.isConnected() && this.writeRoutes.length > 0 && !this.manualDisconnect) {
      this.restartBatteryPollTimer();
    }
  }

  private restartBatteryPollTimer(): void {
    if (typeof window === 'undefined') return;
    if (this.batteryPollTimer !== null) {
      window.clearInterval(this.batteryPollTimer);
      this.batteryPollTimer = null;
    }
    if (this.batteryPollIntervalSec <= 0) {
      return;
    }
    const intervalMs = this.batteryPollIntervalSec * 1000;
    this.batteryPollTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (this.isConnected() && this.writeRoutes.length > 0 && !this.manualDisconnect) {
        this.queryBatteryStatus(0, true).catch(() => {});
      }
    }, intervalMs);
  }

  /**
   * Restores previously authorized MK75 interfaces from navigator.hid.getDevices().
   * Prevents redundant permission prompts and repairs stale references after sleep/wake or remounts.
   */
  public recoverConnectionSilently(wasAutoDetected = true): Promise<boolean> {
    if (this.recoveryInFlight) return this.recoveryInFlight;

    this.recoveryInFlight = (async () => {
      if (!this.isSupported() || this.manualDisconnect) return false;
      try {
        const nav = navigator as NavigatorWithHID;
        const authorized = await nav.hid!.getDevices();
        const matching = authorized.filter(matchesMk75Device);
        if (matching.length === 0) return false;

        // If already connected on live open handles that still exist in getDevices(), keep them healthy
        const alreadyLive =
          this.isConnected() &&
          this.activeDevices.length > 0 &&
          this.activeDevices.every((d) => authorized.includes(d) && d.opened);

        if (alreadyLive && this.writeRoutes.length > 0) {
          return true;
        }

        const res = await this.openDeviceGroup(matching, wasAutoDetected);
        return res.ok && this.isConnected();
      } catch (err) {
        devWarn('Silent recovery failed', err);
        return false;
      } finally {
        this.recoveryInFlight = null;
      }
    })();

    return this.recoveryInFlight;
  }

  public async autoDetectAuthorizedDevice(): Promise<{ detected: boolean; deviceName?: string }> {
    if (!this.isSupported() || this.manualDisconnect) {
      return { detected: false };
    }
    if (this.isConnected()) {
      return { detected: true, deviceName: this.primaryDevice?.productName || 'Lingbao MK75' };
    }
    const ok = await this.recoverConnectionSilently(true);
    return ok
      ? { detected: true, deviceName: this.primaryDevice?.productName || 'Lingbao MK75' }
      : { detected: false };
  }

  /**
   * Ensures a writable handle is open before user-initiated save flows run.
   * Silently re-acquires and reopens authorized devices before falling back to user prompt errors.
   */
  public async ensureConnectedAndWritable(): Promise<HidWriteResult> {
    if (!this.isSupported()) {
      return {
        ok: false,
        error:
          'Your current browser cannot connect directly to keyboards. Open this page in desktop Google Chrome or Microsoft Edge to continue.',
        errorCode: 'UNSUPPORTED_BROWSER',
      };
    }

    if (this.isConnected() && this.writeRoutes.length > 0 && this.writeRoutes.every((r) => r.device.opened)) {
      return { ok: true };
    }

    const recovered = await this.recoverConnectionSilently(true);
    if (recovered && this.isConnected() && this.writeRoutes.length > 0) {
      return { ok: true };
    }

    if (this.isConnected() && this.writeRoutes.length === 0) {
      return {
        ok: false,
        error:
          'Your keyboard is connected in read-only mode and cannot save settings. Reconnect the device and choose the MK75 configuration option in the browser prompt.',
        errorCode: 'UNSUPPORTED_INTERFACE',
      };
    }

    return {
      ok: false,
      error: 'Your keyboard is not connected yet. Connect your Lingbao MK75 first, then try saving again.',
      errorCode: 'DISCONNECTED',
    };
  }

  public async connect(): Promise<{ ok: boolean; error?: string; errorCode?: HidErrorCode; deviceName?: string }> {
    if (!this.isSupported()) {
      const msg =
        'Your current browser cannot connect directly to keyboards. Open this page in desktop Google Chrome or Microsoft Edge to continue.';
      this.connectionState = 'error';
      this.lastError = msg;
      this.errorCode = 'UNSUPPORTED_BROWSER';
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: 'UNSUPPORTED_BROWSER' };
    }

    this.manualDisconnect = false;
    this.connectionState = 'connecting';
    this.lastError = null;
    this.errorCode = null;
    this.notifyStatus();

    try {
      const nav = navigator as NavigatorWithHID;
      const devices = await nav.hid!.requestDevice({
        filters: MK75_FILTERS,
      });

      if (!devices || devices.length === 0) {
        this.connectionState = this.isConnected() ? 'connected' : 'disconnected';
        this.notifyStatus();
        return { ok: false, error: 'Device selection cancelled.', errorCode: 'CANCELLED' };
      }

      const res = await this.openDeviceGroup(devices, false);
      if (!res.ok) {
        return { ok: false, error: res.error, errorCode: res.errorCode };
      }
      return { ok: true, deviceName: this.primaryDevice?.productName || 'Lingbao MK75' };
    } catch (err) {
      devWarn('requestDevice failed', err);
      let code: HidErrorCode = 'WRITE_FAILED';
      let message =
        'Could not connect to your keyboard. Check that it is plugged in or paired, then try again.';

      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        code = 'PERMISSION_REVOKED';
        message =
          'The browser needs permission to access your keyboard. Click Connect Keyboard and choose your Lingbao MK75 in the prompt.';
      }

      this.connectionState = 'error';
      this.lastError = message;
      this.errorCode = code;
      this.notifyStatus();
      return { ok: false, error: message, errorCode: code };
    }
  }

  public async disconnect(): Promise<void> {
    this.manualDisconnect = true;
    this.setSessionPreference(false);
    if (this.reconnectRetryTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.reconnectRetryTimer);
      this.reconnectRetryTimer = null;
    }

    const toClose = [...this.activeDevices];
    this.detachHandlesOnly();
    this.resetDeviceTelemetry();

    for (const dev of toClose) {
      try {
        if (dev.opened) await dev.close();
      } catch (err) {
        devWarn('Ignored error while closing HID handle', err);
      }
    }

    this.connectionState = 'disconnected';
    this.lastError = null;
    this.errorCode = null;
    this.notifyStatus();
  }

  private buildReport(commandId: number, profileIdx: number, subIndex: number, payload: number[]): Uint8Array<ArrayBuffer> {
    const packet = new Uint8Array(new ArrayBuffer(64));
    packet[0] = 0x08;
    packet[1] = commandId & 0xff;
    packet[2] = profileIdx & 0xff;
    packet[3] = subIndex & 0xff;
    for (let i = 0; i < payload.length && i + 4 < 63; i++) {
      packet[i + 4] = payload[i] & 0xff;
    }
    packet[63] = computeMk75Checksum(packet);
    return packet;
  }

  private async verifyRoutesReadyBeforeWrite(): Promise<HidWriteResult> {
    if (!this.isSupported()) {
      return {
        ok: false,
        error:
          'Your current browser cannot connect directly to keyboards. Open this page in desktop Google Chrome or Microsoft Edge to continue.',
        errorCode: 'UNSUPPORTED_BROWSER',
      };
    }

    const nav = navigator as NavigatorWithHID;
    let authorized: WebHIDDevice[] = [];
    try {
      authorized = (await nav.hid?.getDevices()) ?? [];
    } catch {
      authorized = [];
    }

    // Re-acquire from getDevices if handles are absent, stale, or removed
    const hasFreshDevice =
      this.primaryDevice !== null &&
      authorized.includes(this.primaryDevice) &&
      this.activeDevices.some((d) => authorized.includes(d));

    if (!hasFreshDevice) {
      const matching = authorized.filter(matchesMk75Device);
      if (matching.length === 0) {
        this.detachHandlesOnly();
        this.connectionState = 'disconnected';
        this.lastError =
          'Your keyboard is not connected. Reconnect your MK75 and try saving again.';
        this.errorCode = 'DISCONNECTED';
        this.notifyStatus();
        return { ok: false, error: this.lastError, errorCode: 'DISCONNECTED' };
      }
      const reopened = await this.openDeviceGroup(matching, true, true);
      if (!reopened.ok) return reopened;
    }

    // Reopen any closed sibling handle automatically before writing
    for (const dev of this.activeDevices) {
      if (!dev.opened) {
        try {
          devLog('Auto-reopening closed HID handle before write', dev.productName);
          await dev.open();
          this.attachInputListener(dev);
        } catch (err) {
          devWarn('Failed auto-reopening handle before write', err);
        }
      }
    }

    const routes = this.buildRoutes(this.activeDevices);
    this.writeRoutes = routes.write;
    this.readRoutes = routes.read;

    if (this.writeRoutes.length === 0 || !this.hasWritableVendorCollection()) {
      const msg =
        'Your keyboard is connected in read-only mode and cannot save settings. Reconnect the device and choose the MK75 configuration option in the browser prompt.';
      this.lastError = msg;
      this.errorCode = 'UNSUPPORTED_INTERFACE';
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: 'UNSUPPORTED_INTERFACE' };
    }

    return { ok: true };
  }

  private async writePacketToRoute(route: HidWriteRoute, packet: Uint8Array): Promise<void> {
    if (!route.device.opened) {
      await route.device.open();
      this.attachInputListener(route.device);
    }

    // Match exact OS HID descriptor report size so Windows/Chrome never rejects mismatched lengths
    const targetSize = route.size > 0 ? route.size : packet.length;
    const sized = new Uint8Array(new ArrayBuffer(targetSize));
    sized.set(packet.subarray(0, targetSize));

    if (route.kind === 'feature') {
      await route.device.sendFeatureReport(route.reportId, sized);
    } else {
      await route.device.sendReport(route.reportId, sized);
    }
  }

  private async tryRecoverRouteAndRetry(
    packet: Uint8Array,
    previousState: ConnectionState
  ): Promise<{ ok: boolean; err?: unknown }> {
    this.connectionState = 'reconnecting';
    this.notifyStatus();

    await sleep(120);

    try {
      const nav = navigator as NavigatorWithHID;
      const authorized = (await nav.hid?.getDevices()) ?? [];
      const matching = authorized.filter(matchesMk75Device);

      if (matching.length === 0) {
        return { ok: false, err: new DOMException('Device missing after wake/disconnect', 'NetworkError') };
      }

      // Refresh closed handles cleanly
      for (const dev of matching) {
        if (!dev.opened) {
          await dev.open().catch(() => {});
        }
      }

      const openRes = await this.openDeviceGroup(matching, true, true);
      if (!openRes.ok || this.writeRoutes.length === 0) {
        return { ok: false, err: new Error(openRes.error ?? 'Reopen failed') };
      }

      // Restore previous syncing/connected state before retry attempt
      this.connectionState = previousState === 'syncing' ? 'syncing' : 'connected';
      this.notifyStatus();

      await this.writePacketToRoute(this.writeRoutes[0], packet);
      return { ok: true };
    } catch (retryErr) {
      devWarn('Retry write after recovery failed', retryErr);
      return { ok: false, err: retryErr };
    }
  }

  private async sendReportToHardware(
    packet: Uint8Array<ArrayBuffer>,
    preserveSyncingState = false,
    silentTelemetry = false
  ): Promise<HidWriteResult> {
    const preflight = await this.verifyRoutesReadyBeforeWrite();
    if (!preflight.ok) return preflight;

    const prevState = preserveSyncingState ? 'syncing' : this.connectionState;
    const primaryRoute = this.writeRoutes[0];

    try {
      await this.writePacketToRoute(primaryRoute, packet);
      this.lastError = null;
      this.errorCode = null;
      return { ok: true };
    } catch (firstErr) {
      devWarn('Initial HID write failed; trying alternate route or recovery', {
        reportId: `0x${primaryRoute.reportId.toString(16)}`,
        size: primaryRoute.size,
        kind: primaryRoute.kind,
        err: firstErr instanceof Error ? firstErr.message : String(firstErr),
      });

      // If another vendor route exists (e.g., report 0x05/0x06 vs 0x08), test it first
      for (const altRoute of this.writeRoutes.slice(1)) {
        try {
          await this.writePacketToRoute(altRoute, packet);
          // Promote working route to front so subsequent batch writes succeed immediately
          this.writeRoutes = [altRoute, ...this.writeRoutes.filter((r) => r !== altRoute)];
          this.lastError = null;
          this.errorCode = null;
          devLog('Succeeded on alternate vendor route', {
            reportId: `0x${altRoute.reportId.toString(16)}`,
            size: altRoute.size,
          });
          return { ok: true };
        } catch {
          // Continue to full handle reopen + retry
        }
      }

      // Reopen handles + retry write once automatically
      const recoveryAttempt = await this.tryRecoverRouteAndRetry(packet, prevState);
      if (recoveryAttempt.ok) {
        this.lastError = null;
        this.errorCode = null;
        return { ok: true };
      }

      const finalErr = recoveryAttempt.err ?? firstErr;
      let code: HidErrorCode = 'WRITE_FAILED';
      let msg =
        'Your settings could not be sent to the keyboard. Make sure your keyboard is awake and connected, then try again.';

      if (finalErr instanceof DOMException) {
        if (finalErr.name === 'NetworkError' || finalErr.name === 'InvalidStateError') {
          code = 'DISCONNECTED';
          msg =
            'Your keyboard disconnected while saving changes. Check your cable or wireless receiver, reconnect, and try again.';
          this.detachHandlesOnly();
          this.connectionState = 'disconnected';
        } else if (finalErr.name === 'NotAllowedError' || finalErr.name === 'SecurityError') {
          code = 'PERMISSION_REVOKED';
          msg =
            'Could not save changes to the keyboard right now. Close any other keyboard software, reconnect your MK75, and try again.';
          this.connectionState = 'error';
        }
      } else {
        this.connectionState = this.isConnected() ? 'connected' : 'disconnected';
      }

      this.lastError = msg;
      this.errorCode = code;
      if (silentTelemetry && code !== 'DISCONNECTED') {
        // Do not flip a healthy keyboard into an error alert for an optional passive battery/info poll
        this.lastError = null;
        this.errorCode = null;
        if (this.isConnected()) this.connectionState = 'connected';
      }
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: code };
    }
  }

  private async tryReadFeatureReportResponse(): Promise<void> {
    if (!this.isConnected() || this.readRoutes.length === 0) return;

    for (const route of this.readRoutes) {
      if (typeof route.device.receiveFeatureReport !== 'function' || !route.device.opened) {
        continue;
      }
      try {
        const view = await route.device.receiveFeatureReport(route.reportId);
        if (view && view.byteLength >= 2) {
          let raw = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
          if (raw.length === route.size + 1 && raw[0] === route.reportId) {
            raw = raw.subarray(1);
          }
          this.parseFirmwareStatusPacket(route.reportId, raw);
          return;
        }
      } catch {
        // Firmware may answer via inputreport event instead of receiveFeatureReport
      }
    }
  }

  public queryDeviceInfo(profileIdx = 0): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const start = performance.now();
      const packet = this.buildReport(MK75_COMMANDS.DEVICE_INFO, profileIdx, 0x00, [0x01]);
      const res = await this.sendReportToHardware(packet);
      if (res.ok) {
        this.lastPingMs = Number((performance.now() - start).toFixed(1));
        await this.tryReadFeatureReportResponse();
        this.notifyStatus();
      }
      return res;
    });
  }

  public queryBatteryStatus(profileIdx = 0, silentTelemetry = false): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const start = performance.now();
      const infoPacket = this.buildReport(MK75_COMMANDS.DEVICE_INFO, profileIdx, 0x00, [0x01]);
      const infoRes = await this.sendReportToHardware(infoPacket, false, silentTelemetry);
      if (!infoRes.ok) return infoRes;

      this.lastPingMs = Number((performance.now() - start).toFixed(1));
      await this.tryReadFeatureReportResponse();

      const batPacket = this.buildReport(MK75_COMMANDS.BATTERY_STATUS, profileIdx, 0x00, [0x01]);
      const batRes = await this.sendReportToHardware(batPacket, false, silentTelemetry);
      if (batRes.ok) {
        await this.tryReadFeatureReportResponse();
        this.notifyStatus();
      }
      return batRes;
    });
  }

  public writeKeyBinding(
    profileSlot: string | number,
    layer: LayerId,
    keyId: string,
    keycodeId: string
  ): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const key = MK75_KEY_BY_ID[keyId];
      const kc = getKeycodeDef(keycodeId);
      if (!key) {
        return {
          ok: false,
          error: 'That key could not be recognized. Select the key again and try saving.',
          errorCode: 'WRITE_FAILED',
        };
      }
      const packet = this.buildReport(
        MK75_COMMANDS.KEYMAP_WRITE,
        profileIdToIndex(profileSlot),
        LAYER_INDEX[layer],
        [key.row, key.col, (kc.hidCode >> 8) & 0xff, kc.hidCode & 0xff]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public writeKnobBinding(
    profileSlot: string | number,
    layer: LayerId,
    knob: KnobBinding
  ): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const cw = getKeycodeDef(knob.cw).hidCode;
      const ccw = getKeycodeDef(knob.ccw).hidCode;
      const press = getKeycodeDef(knob.press).hidCode;
      const doubleClick = getKeycodeDef(knob.doubleClick).hidCode;
      const longPress = getKeycodeDef(knob.longPress).hidCode;
      const packet = this.buildReport(
        MK75_COMMANDS.KNOB_WRITE,
        profileIdToIndex(profileSlot),
        LAYER_INDEX[layer],
        [
          (cw >> 8) & 0xff,
          cw & 0xff,
          (ccw >> 8) & 0xff,
          ccw & 0xff,
          (press >> 8) & 0xff,
          press & 0xff,
          (longPress >> 8) & 0xff,
          longPress & 0xff,
          (doubleClick >> 8) & 0xff,
          doubleClick & 0xff,
        ]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public writeRgbConfig(profileSlot: string | number, rgb: RgbConfig): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const modeObj = LIGHTING_MODES.find((m) => m.id === rgb.mode);
      const hwMode = modeObj?.hwId ?? 0x01;
      const [r1, g1, b1] = hexToRgbBytes(rgb.primaryColor);
      const [r2, g2, b2] = hexToRgbBytes(rgb.secondaryColor);
      const [sr, sg, sb] = hexToRgbBytes(rgb.sideStripColor);
      const dirByte =
        rgb.direction === 'ltr' ? 0 : rgb.direction === 'rtl' ? 1 : rgb.direction === 'ttb' ? 2 : 3;
      const sideModeByte =
        !rgb.sideStripEnabled || rgb.sideStripMode === 'off'
          ? 0
          : rgb.sideStripMode === 'sync'
            ? 1
            : rgb.sideStripMode === 'static'
              ? 2
              : 3;

      const packet = this.buildReport(
        MK75_COMMANDS.RGB_CONFIG,
        profileIdToIndex(profileSlot),
        hwMode,
        [rgb.brightness, rgb.speed, dirByte, r1, g1, b1, r2, g2, b2, sideModeByte, sr, sg, sb]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public writePerKeyColors(
    profileSlot: string | number,
    perKeyColors: Record<string, string>
  ): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      for (const [keyId, hex] of Object.entries(perKeyColors)) {
        const key = MK75_KEY_BY_ID[keyId];
        if (!key) continue;
        const [r, g, b] = hexToRgbBytes(hex);
        const packet = this.buildReport(
          MK75_COMMANDS.PER_KEY_RGB,
          profileIdToIndex(profileSlot),
          0x01,
          [key.row, key.col, r, g, b]
        );
        const res = await this.sendReportToHardware(packet);
        if (!res.ok) return res;
      }
      return { ok: true };
    });
  }

  public uploadMacro(profileSlot: string | number, macro: MacroDefinition): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const playbackByte = macro.playbackMode === 'once' ? 0 : macro.playbackMode === 'hold' ? 1 : 2;
      const payload: number[] = [macro.index, playbackByte, Math.min(14, macro.steps.length)];

      for (const step of macro.steps.slice(0, 14)) {
        const kc = getKeycodeDef(step.keycodeId);
        payload.push(
          step.action === 'down' ? 0x01 : 0x00,
          (kc.hidCode >> 8) & 0xff,
          kc.hidCode & 0xff,
          Math.min(255, Math.round(step.delayMs / 5))
        );
      }

      const packet = this.buildReport(
        MK75_COMMANDS.MACRO_UPLOAD,
        profileIdToIndex(profileSlot),
        macro.index,
        payload
      );
      return this.sendReportToHardware(packet);
    });
  }

  public writePerformanceConfig(
    profileSlot: string | number,
    perf: PerformanceConfig
  ): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const pollByte =
        perf.pollingRateHz === 1000 ? 0x04 : perf.pollingRateHz === 500 ? 0x03 : perf.pollingRateHz === 250 ? 0x02 : 0x01;
      const packet = this.buildReport(
        MK75_COMMANDS.PERF_POLLING,
        profileIdToIndex(profileSlot),
        0x00,
        [
          pollByte,
          (perf.pollingRateHz >> 8) & 0xff,
          perf.pollingRateHz & 0xff,
          perf.debounceMs,
          perf.winKeyLock ? 1 : 0,
          perf.nkro ? 1 : 0,
          perf.sleepTimerMin,
        ]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public syncFullProfileToDevice(
    profile: MK75Profile,
    macros: MacroDefinition[]
  ): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const ready = await this.verifyRoutesReadyBeforeWrite();
      if (!ready.ok) return ready;

      this.connectionState = 'syncing';
      this.notifyStatus();

      const finishError = (res: HidWriteResult): HidWriteResult => {
        if (this.isConnected()) this.connectionState = 'connected';
        this.notifyStatus();
        return res;
      };

      const slot = profile.slotIndex ?? 0;
      const layers: LayerId[] = ['winBase', 'winFn', 'macBase', 'macFn'];

      // 1. Write Keymap layers & 5-action Rotary Knob
      for (const lid of layers) {
        const layerMap = profile.layers[lid];
        for (const [keyId, keycodeId] of Object.entries(layerMap)) {
          const key = MK75_KEY_BY_ID[keyId];
          if (!key) continue;
          const kc = getKeycodeDef(keycodeId);
          const packet = this.buildReport(
            MK75_COMMANDS.KEYMAP_WRITE,
            profileIdToIndex(slot),
            LAYER_INDEX[lid],
            [key.row, key.col, (kc.hidCode >> 8) & 0xff, kc.hidCode & 0xff]
          );
          const res = await this.sendReportToHardware(packet, true);
          if (!res.ok) return finishError(res);
        }

        const knob = profile.knob[lid];
        const cw = getKeycodeDef(knob.cw).hidCode;
        const ccw = getKeycodeDef(knob.ccw).hidCode;
        const press = getKeycodeDef(knob.press).hidCode;
        const doubleClick = getKeycodeDef(knob.doubleClick).hidCode;
        const longPress = getKeycodeDef(knob.longPress).hidCode;
        const knobPacket = this.buildReport(
          MK75_COMMANDS.KNOB_WRITE,
          profileIdToIndex(slot),
          LAYER_INDEX[lid],
          [
            (cw >> 8) & 0xff,
            cw & 0xff,
            (ccw >> 8) & 0xff,
            ccw & 0xff,
            (press >> 8) & 0xff,
            press & 0xff,
            (longPress >> 8) & 0xff,
            longPress & 0xff,
            (doubleClick >> 8) & 0xff,
            doubleClick & 0xff,
          ]
        );
        const knobRes = await this.sendReportToHardware(knobPacket, true);
        if (!knobRes.ok) return finishError(knobRes);
      }

      // 2. Write RGB & Per-Key colors
      const modeObj = LIGHTING_MODES.find((m) => m.id === profile.rgb.mode);
      const hwMode = modeObj?.hwId ?? 0x01;
      const [r1, g1, b1] = hexToRgbBytes(profile.rgb.primaryColor);
      const [r2, g2, b2] = hexToRgbBytes(profile.rgb.secondaryColor);
      const [sr, sg, sb] = hexToRgbBytes(profile.rgb.sideStripColor);
      const dirByte =
        profile.rgb.direction === 'ltr'
          ? 0
          : profile.rgb.direction === 'rtl'
            ? 1
            : profile.rgb.direction === 'ttb'
              ? 2
              : 3;
      const sideModeByte =
        !profile.rgb.sideStripEnabled || profile.rgb.sideStripMode === 'off'
          ? 0
          : profile.rgb.sideStripMode === 'sync'
            ? 1
            : profile.rgb.sideStripMode === 'static'
              ? 2
              : 3;

      const rgbPacket = this.buildReport(
        MK75_COMMANDS.RGB_CONFIG,
        profileIdToIndex(slot),
        hwMode,
        [profile.rgb.brightness, profile.rgb.speed, dirByte, r1, g1, b1, r2, g2, b2, sideModeByte, sr, sg, sb]
      );
      const rgbRes = await this.sendReportToHardware(rgbPacket, true);
      if (!rgbRes.ok) return finishError(rgbRes);

      if (profile.rgb.mode === 'custom_per_key') {
        for (const [keyId, hex] of Object.entries(profile.rgb.perKeyColors)) {
          const key = MK75_KEY_BY_ID[keyId];
          if (!key) continue;
          const [r, g, b] = hexToRgbBytes(hex);
          const pkPacket = this.buildReport(
            MK75_COMMANDS.PER_KEY_RGB,
            profileIdToIndex(slot),
            0x01,
            [key.row, key.col, r, g, b]
          );
          const pkRes = await this.sendReportToHardware(pkPacket, true);
          if (!pkRes.ok) return finishError(pkRes);
        }
      }

      // 3. Write Performance settings
      const perf = profile.performance;
      const pollByte =
        perf.pollingRateHz === 1000 ? 0x04 : perf.pollingRateHz === 500 ? 0x03 : perf.pollingRateHz === 250 ? 0x02 : 0x01;
      const perfPacket = this.buildReport(
        MK75_COMMANDS.PERF_POLLING,
        profileIdToIndex(slot),
        0x00,
        [
          pollByte,
          (perf.pollingRateHz >> 8) & 0xff,
          perf.pollingRateHz & 0xff,
          perf.debounceMs,
          perf.winKeyLock ? 1 : 0,
          perf.nkro ? 1 : 0,
          perf.sleepTimerMin,
        ]
      );
      const perfRes = await this.sendReportToHardware(perfPacket, true);
      if (!perfRes.ok) return finishError(perfRes);

      // 4. Upload populated Macros
      for (const macro of macros) {
        if (macro.steps.length === 0) continue;
        const playbackByte = macro.playbackMode === 'once' ? 0 : macro.playbackMode === 'hold' ? 1 : 2;
        const payload: number[] = [macro.index, playbackByte, Math.min(14, macro.steps.length)];
        for (const step of macro.steps.slice(0, 14)) {
          const kc = getKeycodeDef(step.keycodeId);
          payload.push(
            step.action === 'down' ? 0x01 : 0x00,
            (kc.hidCode >> 8) & 0xff,
            kc.hidCode & 0xff,
            Math.min(255, Math.round(step.delayMs / 5))
          );
        }
        const mPacket = this.buildReport(
          MK75_COMMANDS.MACRO_UPLOAD,
          profileIdToIndex(slot),
          macro.index,
          payload
        );
        const mRes = await this.sendReportToHardware(mPacket, true);
        if (!mRes.ok) return finishError(mRes);
      }

      // 5. Commit onboard flash
      await sleep(30);
      const commitPacket = this.buildReport(
        MK75_COMMANDS.FLASH_COMMIT,
        profileIdToIndex(slot),
        0x01,
        [0x55, 0xaa]
      );
      const commitRes = await this.sendReportToHardware(commitPacket, true);
      if (!commitRes.ok) return finishError(commitRes);

      this.connectionState = 'connected';
      this.notifyStatus();
      return { ok: true };
    });
  }

  public commitFlash(profileSlot: string | number): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      await sleep(25);
      const packet = this.buildReport(
        MK75_COMMANDS.FLASH_COMMIT,
        profileIdToIndex(profileSlot),
        0x01,
        [0x55, 0xaa]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public switchProfile(profileSlot: string | number): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const packet = this.buildReport(
        MK75_COMMANDS.PROFILE_SWITCH,
        profileIdToIndex(profileSlot),
        0x00,
        [0x01]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public resetDeviceSlot(profileSlot: string | number): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const packet = this.buildReport(
        MK75_COMMANDS.FACTORY_RESET,
        profileIdToIndex(profileSlot),
        0x01,
        [0x52, 0x53, 0x54, 0x01]
      );
      return this.sendReportToHardware(packet);
    });
  }

  public factoryReset(profileSlot: string | number): Promise<HidWriteResult> {
    return this.enqueueIo(async () => {
      const packet = this.buildReport(
        MK75_COMMANDS.FACTORY_RESET,
        profileIdToIndex(profileSlot),
        0xff,
        [0xde, 0xad, 0xbe, 0xef]
      );
      return this.sendReportToHardware(packet);
    });
  }
}

function getSingletonHidService(): MK75HidService {
  const host = globalThis as Record<string, unknown>;
  if (!host[GLOBAL_SINGLETON_KEY]) {
    host[GLOBAL_SINGLETON_KEY] = new MK75HidService();
  }
  return host[GLOBAL_SINGLETON_KEY] as MK75HidService;
}

export const mk75HidService: MK75HidService = getSingletonHidService();
