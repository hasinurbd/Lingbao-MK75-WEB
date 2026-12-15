import { MK75KeyDef, RgbConfig } from '../types/mk75';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface RippleEvent {
  nx: number;
  ny: number;
  row: number;
  startedAt: number;
  keyId: string;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0, g: 229, b: 255 };
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(1, s));
  const vn = Math.max(0, Math.min(1, v));
  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) [r1, g1, b1] = [c, x, 0];
  else if (hn < 120) [r1, g1, b1] = [x, c, 0];
  else if (hn < 180) [r1, g1, b1] = [0, c, x];
  else if (hn < 240) [r1, g1, b1] = [0, x, c];
  else if (hn < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function rgbToHsv({ r, g, b }: RgbColor): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function lerpColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * clamped),
    g: Math.round(a.g + (b.g - a.g) * clamped),
    b: Math.round(a.b + (b.b - a.b) * clamped),
  };
}

function dirCoord(nx: number, ny: number, direction: RgbConfig['direction']): number {
  if (direction === 'rtl') return 1 - nx;
  if (direction === 'ttb') return ny;
  if (direction === 'outward') {
    const dx = nx - 0.5;
    const dy = ny - 0.5;
    return Math.sqrt(dx * dx + dy * dy) * 1.414;
  }
  return nx;
}

export function computeKeyRgb(
  key: MK75KeyDef,
  rgb: RgbConfig,
  timeSec: number,
  ripples: RippleEvent[],
  keyLastPressAt: Record<string, number>,
  nowMs: number
): RgbColor {
  const bri = Math.max(0, Math.min(1, rgb.brightness / 100));
  if (rgb.mode === 'off' || bri <= 0.01) {
    return { r: 0, g: 0, b: 0 };
  }

  const primary = hexToRgb(rgb.primaryColor);
  const secondary = hexToRgb(rgb.secondaryColor);
  const spd = 0.45 + rgb.speed * 0.42;
  const t = timeSec * spd;
  const dCoord = dirCoord(key.nx, key.ny, rgb.direction);

  let out: RgbColor = primary;

  switch (rgb.mode) {
    case 'static': {
      out = primary;
      break;
    }
    case 'rainbow_wave': {
      const hue = (dCoord * 360 - t * 140) % 360;
      out = hsvToRgb(hue, 0.92, 1);
      break;
    }
    case 'breathing': {
      const wave = 0.12 + 0.88 * (0.5 + 0.5 * Math.sin(t * 2.2));
      out = { r: primary.r * wave, g: primary.g * wave, b: primary.b * wave };
      break;
    }
    case 'spectrum_cycle': {
      const hue = (t * 70) % 360;
      out = hsvToRgb(hue, 0.9, 1);
      break;
    }
    case 'reactive_ripple': {
      let energy = 0;
      for (const rip of ripples) {
        const age = (nowMs - rip.startedAt) / 1000;
        if (age < 0 || age > 1.35) continue;
        const dist = Math.hypot(key.nx - rip.nx, (key.ny - rip.ny) * 0.65);
        const radius = age * (0.65 + rgb.speed * 0.2);
        const ring = Math.exp(-Math.pow((dist - radius) * 9.5, 2)) * (1 - age / 1.35);
        energy = Math.max(energy, ring);
      }
      const idleWave = 0.06;
      const mix = Math.min(1, energy + idleWave);
      out = lerpColor({ r: primary.r * 0.15, g: primary.g * 0.15, b: primary.b * 0.15 }, primary, mix);
      if (energy > 0.35) {
        out = lerpColor(out, secondary, (energy - 0.35) * 1.2);
      }
      break;
    }
    case 'keypress_trail': {
      const last = keyLastPressAt[key.id] ?? 0;
      const age = (nowMs - last) / 1000;
      const glow = last > 0 && age < 1.1 ? Math.pow(1 - age / 1.1, 1.8) : 0;
      out = lerpColor({ r: 16, g: 20, b: 28 }, primary, Math.max(0.08, glow));
      break;
    }
    case 'raindrop': {
      const seed = (key.col * 17.3 + key.row * 31.7) % 10;
      const fall = ((t * 1.4 + seed * 0.37) % 2.4);
      const drop = Math.max(0, 1 - Math.abs(key.ny * 2.2 - fall) * 2.6);
      const dropCol = lerpColor(primary, secondary, (key.col % 3) * 0.35);
      out = {
        r: dropCol.r * (0.1 + drop * 0.9),
        g: dropCol.g * (0.1 + drop * 0.9),
        b: dropCol.b * (0.1 + drop * 0.9),
      };
      break;
    }
    case 'aurora': {
      const waveA = 0.5 + 0.5 * Math.sin(key.nx * 5.2 - t * 1.6 + Math.cos(key.ny * 3.1 + t * 0.8));
      const waveB = 0.5 + 0.5 * Math.cos(key.nx * 3.4 + key.ny * 2.7 + t * 1.1);
      const base = lerpColor(primary, secondary, waveA);
      const intensity = 0.35 + 0.65 * waveB;
      out = { r: base.r * intensity, g: base.g * intensity, b: base.b * intensity };
      break;
    }
    case 'vertical_scan': {
      const beam = ((t * 0.85) % 1.4) - 0.2;
      const dist = Math.abs((rgb.direction === 'ttb' ? key.ny : key.nx) - beam);
      const intensity = Math.max(0.08, Math.exp(-Math.pow(dist * 7.5, 2)));
      out = { r: primary.r * intensity, g: primary.g * intensity, b: primary.b * intensity };
      break;
    }
    case 'vortex': {
      const dx = key.nx - 0.5;
      const dy = (key.ny - 0.5) * 0.65;
      const angle = Math.atan2(dy, dx);
      const dist = Math.hypot(dx, dy);
      const hue = ((angle * 180) / Math.PI + dist * 220 - t * 160) % 360;
      out = hsvToRgb(hue, 0.9, 1);
      break;
    }
    case 'sine_wave': {
      const targetY = 0.5 + 0.38 * Math.sin(dCoord * 7.5 - t * 2.8);
      const dist = Math.abs(key.ny - targetY);
      const crest = Math.max(0.12, Math.exp(-Math.pow(dist * 4.5, 2)));
      const mixed = lerpColor(secondary, primary, crest);
      out = { r: mixed.r * crest, g: mixed.g * crest, b: mixed.b * crest };
      break;
    }
    case 'starlight': {
      const hash = Math.sin(key.row * 127.1 + key.col * 311.7) * 43758.5453;
      const phase = (hash - Math.floor(hash)) * Math.PI * 2;
      const twinkle = Math.pow(Math.max(0, Math.sin(t * 2.4 + phase)), 6);
      const baseMix = lerpColor(primary, secondary, (key.col % 4) * 0.25);
      out = {
        r: baseMix.r * (0.09 + twinkle * 0.91),
        g: baseMix.g * (0.09 + twinkle * 0.91),
        b: baseMix.b * (0.09 + twinkle * 0.91),
      };
      break;
    }
    case 'neon_dual': {
      const mix = 0.5 + 0.5 * Math.sin(dCoord * 4.2 - t * 1.9);
      out = lerpColor(primary, secondary, mix);
      break;
    }
    case 'radar_sweep': {
      const dx = key.nx - 0.5;
      const dy = key.ny - 0.5;
      const angle = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
      const beam = (t * 0.55) % 1;
      const diff = (beam - angle + 1) % 1;
      const tail = diff < 0.35 ? 1 - diff / 0.35 : 0.08;
      out = { r: primary.r * tail, g: primary.g * tail, b: primary.b * tail };
      break;
    }
    case 'plasma_drift': {
      const v1 = Math.sin(key.nx * 6 + t * 1.7);
      const v2 = Math.sin(key.ny * 6 - t * 1.4);
      const v3 = Math.sin((key.nx + key.ny) * 5 + t * 1.2);
      const hue = ((v1 + v2 + v3 + 3) / 6) * 300 + t * 40;
      out = hsvToRgb(hue, 0.88, 1);
      break;
    }
    case 'typewriter_burst': {
      let rowEnergy = 0;
      for (const rip of ripples) {
        const age = (nowMs - rip.startedAt) / 1000;
        if (age < 0 || age > 0.7 || rip.row !== key.row) continue;
        const dist = Math.abs(key.nx - rip.nx);
        const wave = Math.exp(-Math.pow((dist - age * 1.8) * 7, 2)) * (1 - age / 0.7);
        rowEnergy = Math.max(rowEnergy, wave);
      }
      out = lerpColor({ r: primary.r * 0.12, g: primary.g * 0.12, b: primary.b * 0.12 }, secondary, Math.min(1, rowEnergy));
      break;
    }
    case 'custom_per_key': {
      const customHex = rgb.perKeyColors[key.id];
      out = customHex ? hexToRgb(customHex) : { r: 24, g: 29, b: 40 };
      break;
    }
  }

  return {
    r: Math.round(out.r * bri),
    g: Math.round(out.g * bri),
    b: Math.round(out.b * bri),
  };
}

export function computeSideStripGradient(
  rgb: RgbConfig,
  timeSec: number,
  side: 'left' | 'right'
): string {
  if (!rgb.sideStripEnabled || rgb.sideStripMode === 'off') {
    return 'linear-gradient(180deg, #1B1F29 0%, #1B1F29 100%)';
  }

  const bri = Math.max(0.15, rgb.brightness / 100);
  if (rgb.sideStripMode === 'static') {
    const c = hexToRgb(rgb.sideStripColor);
    const col = `rgba(${c.r}, ${c.g}, ${c.b}, ${(0.85 * bri).toFixed(2)})`;
    return `linear-gradient(180deg, ${col} 0%, ${col} 100%)`;
  }

  if (rgb.sideStripMode === 'neon_flow') {
    const t = timeSec * (0.6 + rgb.speed * 0.35);
    const h1 = ((t * 90 + (side === 'right' ? 90 : 0)) % 360 + 360) % 360;
    const h2 = (h1 + 85) % 360;
    const h3 = (h1 + 170) % 360;
    const c1 = hsvToRgb(h1, 0.95, bri);
    const c2 = hsvToRgb(h2, 0.95, bri);
    const c3 = hsvToRgb(h3, 0.95, bri);
    return `linear-gradient(180deg, rgb(${c1.r},${c1.g},${c1.b}) 0%, rgb(${c2.r},${c2.g},${c2.b}) 50%, rgb(${c3.r},${c3.g},${c3.b}) 100%)`;
  }

  // Sync with main lighting mode
  if (rgb.mode === 'off') {
    return 'linear-gradient(180deg, #1B1F29 0%, #1B1F29 100%)';
  }
  const t = timeSec * (0.5 + rgb.speed * 0.35);
  if (rgb.mode === 'rainbow_wave' || rgb.mode === 'spectrum_cycle' || rgb.mode === 'vortex' || rgb.mode === 'plasma_drift') {
    const offset = side === 'right' ? 140 : 0;
    const c1 = hsvToRgb((t * 100 + offset) % 360, 0.9, bri);
    const c2 = hsvToRgb((t * 100 + offset + 65) % 360, 0.9, bri);
    return `linear-gradient(180deg, rgb(${c1.r},${c1.g},${c1.b}) 0%, rgb(${c2.r},${c2.g},${c2.b}) 100%)`;
  }

  const p = hexToRgb(rgb.primaryColor);
  const s = hexToRgb(rgb.secondaryColor);
  const mix = 0.5 + 0.5 * Math.sin(t * 1.8 + (side === 'right' ? Math.PI : 0));
  const cTop = lerpColor(p, s, mix);
  const cBot = lerpColor(s, p, mix);
  return `linear-gradient(180deg, rgba(${cTop.r},${cTop.g},${cTop.b},${bri.toFixed(2)}) 0%, rgba(${cBot.r},${cBot.g},${cBot.b},${bri.toFixed(2)}) 100%)`;
}
