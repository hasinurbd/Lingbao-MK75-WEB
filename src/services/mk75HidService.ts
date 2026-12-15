import {
  getKeycodeDef,
  LIGHTING_MODES,
  MK75_KEY_BY_ID,
} from '../data/mk75Layout';
import {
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

interface WebHIDCollectionInfo {
  usagePage?: number;
  usage?: number;
  featureReports?: Array<{ reportId?: number }>;
  outputReports?: Array<{ reportId?: number }>;
  inputReports?: Array<{ reportId?: number }>;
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
  };
}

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

type StatusListener = (status: DeviceDiagnostics) => void;

class MK75HidService {
  private device: WebHIDDevice | null = null;
  private statusListeners = new Set<StatusListener>();
  private connectionState: ConnectionState = 'disconnected';
  private autoDetected = false;
  private firmwareVersion: string | null = null;
  private firmwareSupported: boolean | null = null;
  private batteryPct: number | null = null;
  private batteryCharging: boolean | null = null;
  private batteryLastUpdated: string | null = null;
  private lastPingMs: number | null = null;
  private lastError: string | null = null;
  private errorCode: HidErrorCode | null = null;
  private boundInputListener: ((ev: { reportId: number; data: DataView }) => void) | null = null;
  private batteryPollTimer: number | null = null;

  constructor() {
    if (typeof navigator !== 'undefined') {
      const nav = navigator as NavigatorWithHID;
      nav.hid?.addEventListener('connect', (ev: { device?: WebHIDDevice }) => {
        if (ev.device && !this.device) {
          this.openAuthorizedDevice(ev.device, true).catch(() => {});
        }
      });
      nav.hid?.addEventListener('disconnect', (ev: { device?: WebHIDDevice }) => {
        if (this.device && ev.device === this.device) {
          this.detachDevice();
          this.connectionState = 'disconnected';
          this.lastError = 'Keyboard was physically disconnected.';
          this.errorCode = 'DISCONNECTED';
          this.notifyStatus();
        }
      });
    }
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'hid' in navigator;
  }

  public isConnected(): boolean {
    return Boolean(this.device && this.device.opened);
  }

  private hasWritableVendorCollection(dev: WebHIDDevice | null): boolean {
    if (!dev || !Array.isArray(dev.collections)) return false;
    return dev.collections.some(
      (c) =>
        (c.usagePage !== undefined && c.usagePage >= 0xff00) ||
        (c.featureReports?.length ?? 0) > 0 ||
        (c.outputReports?.length ?? 0) > 0
    );
  }

  public getDiagnostics(): DeviceDiagnostics {
    const dev = this.device;
    const connected = this.isConnected();
    const nameLower = (dev?.productName ?? '').toLowerCase();
    const transportLabel = !connected
      ? null
      : nameLower.includes('2.4') || nameLower.includes('dongle') || nameLower.includes('receiver')
        ? '2.4GHz'
        : 'USB-C';

    const collectionSummaries = (dev?.collections ?? []).map((c, idx) => {
      const up =
        c.usagePage !== undefined
          ? `0x${c.usagePage.toString(16).toUpperCase().padStart(4, '0')}`
          : '0x0000';
      const u =
        c.usage !== undefined
          ? `0x${c.usage.toString(16).toUpperCase().padStart(2, '0')}`
          : '0x00';
      return `#${idx + 1} UsagePage ${up} / Usage ${u} (IN:${c.inputReports?.length ?? 0} OUT:${c.outputReports?.length ?? 0} FEAT:${c.featureReports?.length ?? 0})`;
    });

    return {
      connected,
      connectionState: this.connectionState,
      autoDetected: this.autoDetected,
      deviceName: dev?.productName || null,
      vendorId: dev ? `0x${dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}` : null,
      productId: dev ? `0x${dev.productId.toString(16).toUpperCase().padStart(4, '0')}` : null,
      transportLabel,
      hasWritableVendorInterface: this.hasWritableVendorCollection(dev),
      firmwareVersion: this.firmwareVersion,
      firmwareSupported: this.firmwareSupported,
      batteryPct: this.batteryPct,
      batteryCharging: this.batteryCharging,
      batteryLastUpdated: this.batteryLastUpdated,
      collectionsCount: dev?.collections?.length ?? 0,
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

  private detachDevice(): void {
    if (this.batteryPollTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.batteryPollTimer);
      this.batteryPollTimer = null;
    }
    if (this.device && this.boundInputListener) {
      try {
        this.device.removeEventListener('inputreport', this.boundInputListener);
      } catch {
        // Ignore listener removal errors
      }
    }
    this.device = null;
    this.boundInputListener = null;
    this.autoDetected = false;
    this.firmwareVersion = null;
    this.firmwareSupported = null;
    this.batteryPct = null;
    this.batteryCharging = null;
    this.batteryLastUpdated = null;
    this.lastPingMs = null;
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
          this.lastError = `Firmware ${this.firmwareVersion} may require updated protocol support.`;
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

    // Format C: Standard HID Vendor / 2.4GHz Dongle Battery Report (reportId 0x08 or 0x0A or 0x04)
    if (
      (reportId === 0x08 || reportId === 0x0a || reportId === 0x04) &&
      bytes.length >= 4 &&
      bytes[0] === 0x8a
    ) {
      const pct = bytes[1];
      if (pct >= 1 && pct <= 100) {
        this.batteryPct = pct;
        this.batteryCharging = bytes[2] === 1 ? true : bytes[2] === 0 ? false : null;
        this.batteryLastUpdated = nowClock;
        this.notifyStatus();
      }
    }
  }

  private async openAuthorizedDevice(
    selected: WebHIDDevice,
    wasAutoDetected: boolean
  ): Promise<HidWriteResult> {
    this.connectionState = 'connecting';
    this.lastError = null;
    this.errorCode = null;
    this.notifyStatus();

    try {
      if (!selected.opened) {
        await selected.open();
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to open HID interface. Ensure no desktop keyboard utility is holding an exclusive lock.';
      this.connectionState = 'error';
      this.lastError = msg;
      this.errorCode = 'PERMISSION_REVOKED';
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: 'PERMISSION_REVOKED' };
    }

    const inputHandler = (ev: { reportId: number; data: DataView }) => {
      const len = ev.data.byteLength;
      if (len < 2) return;
      const bytes = new Uint8Array(Math.min(64, len));
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = ev.data.getUint8(i);
      }
      this.parseFirmwareStatusPacket(ev.reportId ?? 0, bytes);
    };

    selected.addEventListener('inputreport', inputHandler);
    this.device = selected;
    this.boundInputListener = inputHandler;
    this.autoDetected = wasAutoDetected;
    this.firmwareVersion = null;
    this.firmwareSupported = null;
    this.batteryPct = null;
    this.batteryCharging = null;
    this.batteryLastUpdated = null;

    if (!this.hasWritableVendorCollection(selected)) {
      this.connectionState = 'connected';
      this.lastError =
        'Connected HID interface is read-only or lacks vendor configuration reports (0xFF00). Re-pair selecting the vendor interface.';
      this.errorCode = 'UNSUPPORTED_INTERFACE';
      this.notifyStatus();
      return { ok: true };
    }

    this.connectionState = 'connected';
    this.notifyStatus();

    // Query firmware version + battery status from hardware
    await this.queryBatteryStatus(0);

    if (typeof window !== 'undefined') {
      if (this.batteryPollTimer !== null) {
        window.clearInterval(this.batteryPollTimer);
      }
      this.batteryPollTimer = window.setInterval(() => {
        if (this.isConnected() && this.hasWritableVendorCollection(this.device)) {
          this.queryBatteryStatus(0).catch(() => {});
        }
      }, 60000);
    }

    return { ok: true };
  }

  public async autoDetectAuthorizedDevice(): Promise<{ detected: boolean; deviceName?: string }> {
    if (!this.isSupported() || this.isConnected()) {
      return { detected: false };
    }
    try {
      const nav = navigator as NavigatorWithHID;
      const authorized = await nav.hid!.getDevices();
      if (!authorized || authorized.length === 0) {
        return { detected: false };
      }
      const preferred =
        authorized.find((d) => d.collections?.some((c) => (c.usagePage ?? 0) >= 0xff00)) ??
        authorized[0];
      const res = await this.openAuthorizedDevice(preferred, true);
      return res.ok ? { detected: true, deviceName: preferred.productName } : { detected: false };
    } catch {
      return { detected: false };
    }
  }

  public async connect(): Promise<{ ok: boolean; error?: string; errorCode?: HidErrorCode; deviceName?: string }> {
    if (!this.isSupported()) {
      const msg = 'WebHID is not supported in this browser. Use desktop Chrome or Edge over HTTPS.';
      this.connectionState = 'error';
      this.lastError = msg;
      this.errorCode = 'UNSUPPORTED_BROWSER';
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: 'UNSUPPORTED_BROWSER' };
    }

    this.connectionState = 'connecting';
    this.lastError = null;
    this.errorCode = null;
    this.notifyStatus();

    try {
      const nav = navigator as NavigatorWithHID;
      const devices = await nav.hid!.requestDevice({
        filters: [
          { usagePage: 0xff00 },
          { usagePage: 0x0001, usage: 0x06 },
        ],
      });

      if (!devices || devices.length === 0) {
        this.connectionState = 'disconnected';
        this.notifyStatus();
        return { ok: false, error: 'Device selection cancelled.', errorCode: 'CANCELLED' };
      }

      const selected = devices[0];
      const res = await this.openAuthorizedDevice(selected, false);
      if (!res.ok) {
        return { ok: false, error: res.error, errorCode: res.errorCode };
      }
      return { ok: true, deviceName: selected.productName || 'Lingbao MK75' };
    } catch (err) {
      let code: HidErrorCode = 'WRITE_FAILED';
      let message = 'Unable to connect to keyboard.';

      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
          code = 'PERMISSION_REVOKED';
          message =
            'Browser WebHID permission was denied or revoked. Allow HID access in your browser site permissions and try again.';
        } else {
          message = err.message;
        }
      } else if (err instanceof Error) {
        message = err.message;
      }

      this.connectionState = 'error';
      this.lastError = message;
      this.errorCode = code;
      this.notifyStatus();
      return { ok: false, error: message, errorCode: code };
    }
  }

  public async disconnect(): Promise<void> {
    if (this.device) {
      try {
        if (this.device.opened) {
          await this.device.close();
        }
      } catch {
        // Ignore close errors
      }
    }
    this.detachDevice();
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

  private async sendReportToHardware(packet: Uint8Array<ArrayBuffer>): Promise<HidWriteResult> {
    if (!this.device || !this.device.opened) {
      this.connectionState = 'disconnected';
      this.lastError = 'No keyboard connected. Connect your MK75 before writing to device.';
      this.errorCode = 'DISCONNECTED';
      this.notifyStatus();
      return {
        ok: false,
        error: this.lastError,
        errorCode: 'DISCONNECTED',
      };
    }

    if (!this.hasWritableVendorCollection(this.device)) {
      const msg =
        'The paired HID interface does not expose a writable vendor/feature report (0xFF00). Reconnect and choose the configuration interface.';
      this.lastError = msg;
      this.errorCode = 'UNSUPPORTED_INTERFACE';
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: 'UNSUPPORTED_INTERFACE' };
    }

    const vendorFeature = this.device.collections.find(
      (c) => (c.featureReports?.length ?? 0) > 0
    );
    const vendorOutput = this.device.collections.find(
      (c) => (c.outputReports?.length ?? 0) > 0
    );

    try {
      if (vendorFeature) {
        const rid = vendorFeature.featureReports?.[0]?.reportId ?? 0x08;
        await this.device.sendFeatureReport(rid, packet);
      } else if (vendorOutput) {
        const rid = vendorOutput.outputReports?.[0]?.reportId ?? 0x00;
        await this.device.sendReport(rid, packet);
      } else {
        await this.device.sendFeatureReport(0x08, packet);
      }
      this.lastError = null;
      this.errorCode = null;
      return { ok: true };
    } catch (err) {
      let code: HidErrorCode = 'WRITE_FAILED';
      let msg = 'Failed to write report to keyboard.';

      if (err instanceof DOMException) {
        if (err.name === 'NetworkError' || err.name === 'InvalidStateError') {
          code = 'DISCONNECTED';
          msg = 'Keyboard disconnected during write. Reconnect and retry saving.';
          this.detachDevice();
          this.connectionState = 'error';
        } else if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
          code = 'PERMISSION_REVOKED';
          msg = 'HID write permission was revoked by the browser.';
          this.connectionState = 'error';
        } else {
          msg = err.message;
        }
      } else if (err instanceof Error) {
        msg = err.message;
      }

      this.lastError = msg;
      this.errorCode = code;
      this.notifyStatus();
      return { ok: false, error: msg, errorCode: code };
    }
  }

  private async tryReadFeatureReportResponse(): Promise<void> {
    if (!this.device || !this.device.opened || typeof this.device.receiveFeatureReport !== 'function') {
      return;
    }
    const vendorFeature = this.device.collections.find((c) => (c.featureReports?.length ?? 0) > 0);
    if (!vendorFeature) return;
    const rid = vendorFeature.featureReports?.[0]?.reportId ?? 0x08;
    try {
      const view = await this.device.receiveFeatureReport(rid);
      if (view && view.byteLength >= 2) {
        const bytes = new Uint8Array(Math.min(64, view.byteLength));
        for (let i = 0; i < bytes.length; i++) {
          bytes[i] = view.getUint8(i);
        }
        this.parseFirmwareStatusPacket(rid, bytes);
      }
    } catch {
      // Some firmwares return status exclusively via inputreport instead of receiveFeatureReport
    }
  }

  public async queryDeviceInfo(profileIdx = 0): Promise<HidWriteResult> {
    const start = performance.now();
    const packet = this.buildReport(MK75_COMMANDS.DEVICE_INFO, profileIdx, 0x00, [0x01]);
    const res = await this.sendReportToHardware(packet);
    if (res.ok) {
      this.lastPingMs = Number((performance.now() - start).toFixed(1));
      await this.tryReadFeatureReportResponse();
      this.notifyStatus();
    }
    return res;
  }

  public async queryBatteryStatus(profileIdx = 0): Promise<HidWriteResult> {
    const infoRes = await this.queryDeviceInfo(profileIdx);
    if (!infoRes.ok) return infoRes;

    const batPacket = this.buildReport(MK75_COMMANDS.BATTERY_STATUS, profileIdx, 0x00, [0x01]);
    const batRes = await this.sendReportToHardware(batPacket);
    if (batRes.ok) {
      await this.tryReadFeatureReportResponse();
      this.notifyStatus();
    }
    return batRes;
  }

  public async writeKeyBinding(
    profileSlot: string | number,
    layer: LayerId,
    keyId: string,
    keycodeId: string
  ): Promise<HidWriteResult> {
    const key = MK75_KEY_BY_ID[keyId];
    const kc = getKeycodeDef(keycodeId);
    if (!key) return { ok: false, error: 'Unknown switch key ID.', errorCode: 'WRITE_FAILED' };
    const packet = this.buildReport(
      MK75_COMMANDS.KEYMAP_WRITE,
      profileIdToIndex(profileSlot),
      LAYER_INDEX[layer],
      [key.row, key.col, (kc.hidCode >> 8) & 0xff, kc.hidCode & 0xff]
    );
    return this.sendReportToHardware(packet);
  }

  public async writeKnobBinding(
    profileSlot: string | number,
    layer: LayerId,
    knob: KnobBinding
  ): Promise<HidWriteResult> {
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
  }

  public async writeRgbConfig(profileSlot: string | number, rgb: RgbConfig): Promise<HidWriteResult> {
    const modeObj = LIGHTING_MODES.find((m) => m.id === rgb.mode);
    const hwMode = modeObj?.hwId ?? 0x01;
    const [r1, g1, b1] = hexToRgbBytes(rgb.primaryColor);
    const [r2, g2, b2] = hexToRgbBytes(rgb.secondaryColor);
    const [sr, sg, sb] = hexToRgbBytes(rgb.sideStripColor);
    const dirByte = rgb.direction === 'ltr' ? 0 : rgb.direction === 'rtl' ? 1 : rgb.direction === 'ttb' ? 2 : 3;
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
  }

  public async writePerKeyColors(
    profileSlot: string | number,
    perKeyColors: Record<string, string>
  ): Promise<HidWriteResult> {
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
  }

  public async uploadMacro(profileSlot: string | number, macro: MacroDefinition): Promise<HidWriteResult> {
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
  }

  public async writePerformanceConfig(
    profileSlot: string | number,
    perf: PerformanceConfig
  ): Promise<HidWriteResult> {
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
  }

  public async syncFullProfileToDevice(
    profile: MK75Profile,
    macros: MacroDefinition[]
  ): Promise<HidWriteResult> {
    if (!this.isConnected()) {
      return {
        ok: false,
        error: 'Keyboard is not connected. Connect MK75 first.',
        errorCode: 'DISCONNECTED',
      };
    }

    this.connectionState = 'syncing';
    this.notifyStatus();

    const finishError = (res: HidWriteResult): HidWriteResult => {
      if (this.isConnected()) this.connectionState = 'connected';
      this.notifyStatus();
      return res;
    };

    const slot = profile.slotIndex ?? 0;

    // 1. Write Keymap layers & 4-action Rotary Knob
    const layers: LayerId[] = ['winBase', 'winFn', 'macBase', 'macFn'];
    for (const lid of layers) {
      const layerMap = profile.layers[lid];
      for (const [keyId, keycodeId] of Object.entries(layerMap)) {
        const res = await this.writeKeyBinding(slot, lid, keyId, keycodeId);
        if (!res.ok) return finishError(res);
      }
      const knobRes = await this.writeKnobBinding(slot, lid, profile.knob[lid]);
      if (!knobRes.ok) return finishError(knobRes);
    }

    // 2. Write RGB & Per-Key
    const rgbRes = await this.writeRgbConfig(slot, profile.rgb);
    if (!rgbRes.ok) return finishError(rgbRes);

    if (profile.rgb.mode === 'custom_per_key') {
      const pkRes = await this.writePerKeyColors(slot, profile.rgb.perKeyColors);
      if (!pkRes.ok) return finishError(pkRes);
    }

    // 3. Write Performance
    const perfRes = await this.writePerformanceConfig(slot, profile.performance);
    if (!perfRes.ok) return finishError(perfRes);

    // 4. Upload populated Macros
    for (const m of macros) {
      if (m.steps.length > 0) {
        const mRes = await this.uploadMacro(slot, m);
        if (!mRes.ok) return finishError(mRes);
      }
    }

    // 5. Commit EEPROM flash
    const commitPacket = this.buildReport(
      MK75_COMMANDS.FLASH_COMMIT,
      profileIdToIndex(slot),
      0x01,
      [0x55, 0xaa]
    );
    const commitRes = await this.sendReportToHardware(commitPacket);
    if (!commitRes.ok) return finishError(commitRes);

    this.connectionState = 'connected';
    this.notifyStatus();
    return { ok: true };
  }

  public async commitFlash(profileSlot: string | number): Promise<HidWriteResult> {
    const packet = this.buildReport(
      MK75_COMMANDS.FLASH_COMMIT,
      profileIdToIndex(profileSlot),
      0x01,
      [0x55, 0xaa]
    );
    return this.sendReportToHardware(packet);
  }

  public async switchProfile(profileSlot: string | number): Promise<HidWriteResult> {
    const packet = this.buildReport(
      MK75_COMMANDS.PROFILE_SWITCH,
      profileIdToIndex(profileSlot),
      0x00,
      [0x01]
    );
    return this.sendReportToHardware(packet);
  }

  public async resetDeviceSlot(profileSlot: string | number): Promise<HidWriteResult> {
    const packet = this.buildReport(
      MK75_COMMANDS.FACTORY_RESET,
      profileIdToIndex(profileSlot),
      0x01,
      [0x52, 0x53, 0x54, 0x01]
    );
    return this.sendReportToHardware(packet);
  }

  public async factoryReset(profileSlot: string | number): Promise<HidWriteResult> {
    const packet = this.buildReport(
      MK75_COMMANDS.FACTORY_RESET,
      profileIdToIndex(profileSlot),
      0xff,
      [0xde, 0xad, 0xbe, 0xef]
    );
    return this.sendReportToHardware(packet);
  }
}

export const mk75HidService = new MK75HidService();
