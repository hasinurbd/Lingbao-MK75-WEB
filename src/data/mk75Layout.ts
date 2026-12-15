import {
  KeycodeDef,
  MK75KeyDef,
  MK75PersistedState,
  MK75Profile,
  MacroDefinition,
  ProfileIconId,
  RgbModeId,
} from '../types/mk75';

export const MK75_TOTAL_WIDTH_U = 16.25;
export const MK75_TOTAL_HEIGHT_U = 6.2;

export const LIGHTING_MODES: Array<{
  id: RgbModeId;
  name: string;
  hwId: number;
  description: string;
}> = [
  { id: 'static', name: 'Static', hwId: 0x01, description: 'Solid uniform illumination across all switches' },
  { id: 'rainbow_wave', name: 'Rainbow Wave', hwId: 0x02, description: 'Continuous directional RGB spectrum wave' },
  { id: 'breathing', name: 'Breathing', hwId: 0x03, description: 'Smooth rhythmic brightness pulse' },
  { id: 'reactive_ripple', name: 'Reactive Ripple', hwId: 0x04, description: 'Expanding color shockwave on each keypress' },
  { id: 'keypress_trail', name: 'Keypress Trail', hwId: 0x05, description: 'Per-key flash with smooth phosphor decay' },
  { id: 'spectrum_cycle', name: 'Spectrum Cycle', hwId: 0x06, description: 'Synchronized full-chassis hue rotation' },
  { id: 'raindrop', name: 'Raindrop', hwId: 0x07, description: 'Randomized vertical droplet shimmer' },
  { id: 'aurora', name: 'Aurora', hwId: 0x08, description: 'Organic northern-lights cyan & emerald waves' },
  { id: 'vertical_scan', name: 'Vertical Scan', hwId: 0x09, description: 'Sweeping laser scan bar across rows & columns' },
  { id: 'vortex', name: 'Vortex', hwId: 0x0a, description: 'Rotating angular color swirl from chassis center' },
  { id: 'sine_wave', name: 'Sine Wave', hwId: 0x0b, description: 'Harmonic dual-tone traveling sine crest' },
  { id: 'starlight', name: 'Starlight', hwId: 0x0c, description: 'Ambient twinkling highlights over dark base' },
  { id: 'neon_dual', name: 'Neon Dual', hwId: 0x0d, description: 'Split primary/secondary gradient crossfade' },
  { id: 'radar_sweep', name: 'Radar Sweep', hwId: 0x0e, description: 'Precision clockwise radar beam sweep' },
  { id: 'plasma_drift', name: 'Plasma Drift', hwId: 0x0f, description: 'Multi-harmonic interference plasma field' },
  { id: 'typewriter_burst', name: 'Typewriter Burst', hwId: 0x10, description: 'Row-wide energy pulse triggered by typing' },
  { id: 'custom_per_key', name: 'Custom Per-Key', hwId: 0x11, description: 'Paint individual switch colors directly' },
  { id: 'off', name: 'Off', hwId: 0x00, description: 'Disable all main matrix LEDs for battery saving' },
];

export const RGB_SWATCHES = [
  '#00E5FF',
  '#10B981',
  '#FFB020',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#EF4444',
  '#F97316',
  '#84CC16',
  '#14B8A6',
  '#E2E8F0',
  '#FFFFFF',
];

export const KEYCODES: KeycodeDef[] = [
  // Basic & Alphanumeric
  { id: 'KC_ESC', label: 'Esc', hidCode: 0x0029, category: 'basic', description: 'Escape' },
  { id: 'KC_F1', label: 'F1', hidCode: 0x003a, category: 'basic', description: 'Function F1' },
  { id: 'KC_F2', label: 'F2', hidCode: 0x003b, category: 'basic', description: 'Function F2' },
  { id: 'KC_F3', label: 'F3', hidCode: 0x003c, category: 'basic', description: 'Function F3' },
  { id: 'KC_F4', label: 'F4', hidCode: 0x003d, category: 'basic', description: 'Function F4' },
  { id: 'KC_F5', label: 'F5', hidCode: 0x003e, category: 'basic', description: 'Function F5' },
  { id: 'KC_F6', label: 'F6', hidCode: 0x003f, category: 'basic', description: 'Function F6' },
  { id: 'KC_F7', label: 'F7', hidCode: 0x0040, category: 'basic', description: 'Function F7' },
  { id: 'KC_F8', label: 'F8', hidCode: 0x0041, category: 'basic', description: 'Function F8' },
  { id: 'KC_F9', label: 'F9', hidCode: 0x0042, category: 'basic', description: 'Function F9' },
  { id: 'KC_F10', label: 'F10', hidCode: 0x0043, category: 'basic', description: 'Function F10' },
  { id: 'KC_F11', label: 'F11', hidCode: 0x0044, category: 'basic', description: 'Function F11' },
  { id: 'KC_F12', label: 'F12', hidCode: 0x0045, category: 'basic', description: 'Function F12' },
  { id: 'KC_F13', label: 'F13', hidCode: 0x0068, category: 'basic', description: 'Function F13' },
  { id: 'KC_F14', label: 'F14', hidCode: 0x0069, category: 'basic', description: 'Function F14' },
  { id: 'KC_F15', label: 'F15', hidCode: 0x006a, category: 'basic', description: 'Function F15' },
  { id: 'KC_F16', label: 'F16', hidCode: 0x006b, category: 'basic', description: 'Function F16' },
  { id: 'KC_F17', label: 'F17', hidCode: 0x006c, category: 'basic', description: 'Function F17' },
  { id: 'KC_F18', label: 'F18', hidCode: 0x006d, category: 'basic', description: 'Function F18' },
  { id: 'KC_F19', label: 'F19', hidCode: 0x006e, category: 'basic', description: 'Function F19' },
  { id: 'KC_F20', label: 'F20', hidCode: 0x006f, category: 'basic', description: 'Function F20' },
  { id: 'KC_F21', label: 'F21', hidCode: 0x0070, category: 'basic', description: 'Function F21' },
  { id: 'KC_F22', label: 'F22', hidCode: 0x0071, category: 'basic', description: 'Function F22' },
  { id: 'KC_F23', label: 'F23', hidCode: 0x0072, category: 'basic', description: 'Function F23' },
  { id: 'KC_F24', label: 'F24', hidCode: 0x0073, category: 'basic', description: 'Function F24' },

  { id: 'KC_GRV', label: '` ~', hidCode: 0x0035, category: 'basic', description: 'Grave Accent / Tilde' },
  { id: 'KC_1', label: '1', subLabel: '!', hidCode: 0x001e, category: 'basic', description: 'Digit 1' },
  { id: 'KC_2', label: '2', subLabel: '@', hidCode: 0x001f, category: 'basic', description: 'Digit 2' },
  { id: 'KC_3', label: '3', subLabel: '#', hidCode: 0x0020, category: 'basic', description: 'Digit 3' },
  { id: 'KC_4', label: '4', subLabel: '$', hidCode: 0x0021, category: 'basic', description: 'Digit 4' },
  { id: 'KC_5', label: '5', subLabel: '%', hidCode: 0x0022, category: 'basic', description: 'Digit 5' },
  { id: 'KC_6', label: '6', subLabel: '^', hidCode: 0x0023, category: 'basic', description: 'Digit 6' },
  { id: 'KC_7', label: '7', subLabel: '&', hidCode: 0x0024, category: 'basic', description: 'Digit 7' },
  { id: 'KC_8', label: '8', subLabel: '*', hidCode: 0x0025, category: 'basic', description: 'Digit 8' },
  { id: 'KC_9', label: '9', subLabel: '(', hidCode: 0x0026, category: 'basic', description: 'Digit 9' },
  { id: 'KC_0', label: '0', subLabel: ')', hidCode: 0x0027, category: 'basic', description: 'Digit 0' },
  { id: 'KC_MINS', label: '-', subLabel: '_', hidCode: 0x002d, category: 'basic', description: 'Hyphen / Underscore' },
  { id: 'KC_EQL', label: '=', subLabel: '+', hidCode: 0x002e, category: 'basic', description: 'Equals / Plus' },
  { id: 'KC_BSPC', label: 'Bksp', hidCode: 0x002a, category: 'basic', description: 'Backspace' },

  { id: 'KC_TAB', label: 'Tab', hidCode: 0x002b, category: 'basic', description: 'Tab' },
  { id: 'KC_Q', label: 'Q', hidCode: 0x0014, category: 'basic', description: 'Letter Q' },
  { id: 'KC_W', label: 'W', hidCode: 0x001a, category: 'basic', description: 'Letter W' },
  { id: 'KC_E', label: 'E', hidCode: 0x0008, category: 'basic', description: 'Letter E' },
  { id: 'KC_R', label: 'R', hidCode: 0x0015, category: 'basic', description: 'Letter R' },
  { id: 'KC_T', label: 'T', hidCode: 0x0017, category: 'basic', description: 'Letter T' },
  { id: 'KC_Y', label: 'Y', hidCode: 0x001c, category: 'basic', description: 'Letter Y' },
  { id: 'KC_U', label: 'U', hidCode: 0x0018, category: 'basic', description: 'Letter U' },
  { id: 'KC_I', label: 'I', hidCode: 0x000c, category: 'basic', description: 'Letter I' },
  { id: 'KC_O', label: 'O', hidCode: 0x0012, category: 'basic', description: 'Letter O' },
  { id: 'KC_P', label: 'P', hidCode: 0x0013, category: 'basic', description: 'Letter P' },
  { id: 'KC_LBRC', label: '[', subLabel: '{', hidCode: 0x002f, category: 'basic', description: 'Left Bracket' },
  { id: 'KC_RBRC', label: ']', subLabel: '}', hidCode: 0x0030, category: 'basic', description: 'Right Bracket' },
  { id: 'KC_BSLS', label: '\\', subLabel: '|', hidCode: 0x0031, category: 'basic', description: 'Backslash / Pipe' },

  { id: 'KC_CAPS', label: 'Caps', hidCode: 0x0039, category: 'basic', description: 'Caps Lock' },
  { id: 'KC_A', label: 'A', hidCode: 0x0004, category: 'basic', description: 'Letter A' },
  { id: 'KC_S', label: 'S', hidCode: 0x0016, category: 'basic', description: 'Letter S' },
  { id: 'KC_D', label: 'D', hidCode: 0x0007, category: 'basic', description: 'Letter D' },
  { id: 'KC_F', label: 'F', hidCode: 0x0009, category: 'basic', description: 'Letter F' },
  { id: 'KC_G', label: 'G', hidCode: 0x000a, category: 'basic', description: 'Letter G' },
  { id: 'KC_H', label: 'H', hidCode: 0x000b, category: 'basic', description: 'Letter H' },
  { id: 'KC_J', label: 'J', hidCode: 0x000d, category: 'basic', description: 'Letter J' },
  { id: 'KC_K', label: 'K', hidCode: 0x000e, category: 'basic', description: 'Letter K' },
  { id: 'KC_L', label: 'L', hidCode: 0x000f, category: 'basic', description: 'Letter L' },
  { id: 'KC_SCLN', label: ';', subLabel: ':', hidCode: 0x0033, category: 'basic', description: 'Semicolon' },
  { id: 'KC_QUOT', label: "'", subLabel: '"', hidCode: 0x0034, category: 'basic', description: 'Apostrophe' },
  { id: 'KC_ENT', label: 'Enter', hidCode: 0x0028, category: 'basic', description: 'Return / Enter' },

  { id: 'KC_Z', label: 'Z', hidCode: 0x001d, category: 'basic', description: 'Letter Z' },
  { id: 'KC_X', label: 'X', hidCode: 0x001b, category: 'basic', description: 'Letter X' },
  { id: 'KC_C', label: 'C', hidCode: 0x0006, category: 'basic', description: 'Letter C' },
  { id: 'KC_V', label: 'V', hidCode: 0x0019, category: 'basic', description: 'Letter V' },
  { id: 'KC_B', label: 'B', hidCode: 0x0005, category: 'basic', description: 'Letter B' },
  { id: 'KC_N', label: 'N', hidCode: 0x0011, category: 'basic', description: 'Letter N' },
  { id: 'KC_M', label: 'M', hidCode: 0x0010, category: 'basic', description: 'Letter M' },
  { id: 'KC_COMM', label: ',', subLabel: '<', hidCode: 0x0036, category: 'basic', description: 'Comma' },
  { id: 'KC_DOT', label: '.', subLabel: '>', hidCode: 0x0037, category: 'basic', description: 'Period' },
  { id: 'KC_SLSH', label: '/', subLabel: '?', hidCode: 0x0038, category: 'basic', description: 'Forward Slash' },

  { id: 'KC_SPC', label: 'Space', hidCode: 0x002c, category: 'basic', description: 'Spacebar' },
  { id: 'KC_DEL', label: 'Del', hidCode: 0x004c, category: 'basic', description: 'Delete' },
  { id: 'KC_INS', label: 'Ins', hidCode: 0x0049, category: 'basic', description: 'Insert' },
  { id: 'KC_HOME', label: 'Home', hidCode: 0x004a, category: 'basic', description: 'Home' },
  { id: 'KC_END', label: 'End', hidCode: 0x004d, category: 'basic', description: 'End' },
  { id: 'KC_PGUP', label: 'PgUp', hidCode: 0x004b, category: 'basic', description: 'Page Up' },
  { id: 'KC_PGDN', label: 'PgDn', hidCode: 0x004e, category: 'basic', description: 'Page Down' },
  { id: 'KC_PSCR', label: 'PrtSc', hidCode: 0x0046, category: 'basic', description: 'Print Screen' },
  { id: 'KC_PAUS', label: 'Pause', hidCode: 0x0048, category: 'basic', description: 'Pause / Break' },
  { id: 'KC_UP', label: '↑', hidCode: 0x0052, category: 'basic', description: 'Up Arrow' },
  { id: 'KC_DOWN', label: '↓', hidCode: 0x0051, category: 'basic', description: 'Down Arrow' },
  { id: 'KC_LEFT', label: '←', hidCode: 0x0050, category: 'basic', description: 'Left Arrow' },
  { id: 'KC_RGHT', label: '→', hidCode: 0x004f, category: 'basic', description: 'Right Arrow' },

  // Modifiers & Combos
  { id: 'KC_LCTL', label: 'L-Ctrl', hidCode: 0x00e0, category: 'modifiers', description: 'Left Control' },
  { id: 'KC_LSFT', label: 'L-Shift', hidCode: 0x00e1, category: 'modifiers', description: 'Left Shift' },
  { id: 'KC_LALT', label: 'L-Alt', hidCode: 0x00e2, category: 'modifiers', description: 'Left Alt / Option' },
  { id: 'KC_LGUI', label: 'Win', hidCode: 0x00e3, category: 'modifiers', description: 'Left Windows / Command' },
  { id: 'KC_LCMD', label: '⌘ Cmd', hidCode: 0x00e3, category: 'modifiers', description: 'Mac Left Command' },
  { id: 'KC_LOPT', label: '⌥ Opt', hidCode: 0x00e2, category: 'modifiers', description: 'Mac Left Option' },
  { id: 'KC_RCTL', label: 'R-Ctrl', hidCode: 0x00e4, category: 'modifiers', description: 'Right Control' },
  { id: 'KC_RSFT', label: 'R-Shift', hidCode: 0x00e5, category: 'modifiers', description: 'Right Shift' },
  { id: 'KC_RALT', label: 'R-Alt', hidCode: 0x00e6, category: 'modifiers', description: 'Right Alt / Option' },
  { id: 'KC_ROPT', label: '⌥ R-Opt', hidCode: 0x00e6, category: 'modifiers', description: 'Mac Right Option' },
  { id: 'KC_RCMD', label: '⌘ R-Cmd', hidCode: 0x00e7, category: 'modifiers', description: 'Mac Right Command' },
  { id: 'KC_APP', label: 'Menu', hidCode: 0x0065, category: 'modifiers', description: 'Context Menu' },

  { id: 'CMB_COPY', label: 'Ctrl+C', hidCode: 0x0106, category: 'modifiers', description: 'Copy Selection' },
  { id: 'CMB_PASTE', label: 'Ctrl+V', hidCode: 0x0119, category: 'modifiers', description: 'Paste Clipboard' },
  { id: 'CMB_CUT', label: 'Ctrl+X', hidCode: 0x011b, category: 'modifiers', description: 'Cut Selection' },
  { id: 'CMB_UNDO', label: 'Ctrl+Z', hidCode: 0x011d, category: 'modifiers', description: 'Undo Action' },
  { id: 'CMB_SAVE', label: 'Ctrl+S', hidCode: 0x0116, category: 'modifiers', description: 'Save Document' },
  { id: 'CMB_ALTTAB', label: 'Alt+Tab', hidCode: 0x042b, category: 'modifiers', description: 'Switch Window' },
  { id: 'CMB_SNIP', label: 'Win+Sh+S', hidCode: 0x0a16, category: 'modifiers', description: 'Screen Snipping Tool' },
  { id: 'CMB_TASK', label: 'Ctrl+Sh+Esc', hidCode: 0x0329, category: 'modifiers', description: 'Open Task Manager' },

  // Media & System (USB HID Consumer Page 0x0C tagged as 0x20xx)
  { id: 'KC_VOLU', label: 'Vol +', hidCode: 0x20e9, category: 'media', description: 'Volume Up' },
  { id: 'KC_VOLD', label: 'Vol -', hidCode: 0x20ea, category: 'media', description: 'Volume Down' },
  { id: 'KC_MUTE', label: 'Mute', hidCode: 0x20e2, category: 'media', description: 'Mute Audio' },
  { id: 'KC_MPLY', label: 'Play/Pause', hidCode: 0x20cd, category: 'media', description: 'Media Play / Pause' },
  { id: 'KC_MNXT', label: 'Next', hidCode: 0x20b5, category: 'media', description: 'Next Track' },
  { id: 'KC_MPRV', label: 'Prev', hidCode: 0x20b6, category: 'media', description: 'Previous Track' },
  { id: 'KC_MSTP', label: 'Stop', hidCode: 0x20b7, category: 'media', description: 'Stop Playback' },
  { id: 'KC_BRIU', label: 'Scr Bri+', hidCode: 0x206f, category: 'media', description: 'Display Brightness Up' },
  { id: 'KC_BRID', label: 'Scr Bri-', hidCode: 0x2070, category: 'media', description: 'Display Brightness Down' },
  { id: 'KC_CALC', label: 'Calc', hidCode: 0x2192, category: 'media', description: 'Launch Calculator' },
  { id: 'KC_MAIL', label: 'Mail', hidCode: 0x218a, category: 'media', description: 'Launch Mail Client' },
  { id: 'KC_MYCM', label: 'Explorer', hidCode: 0x2194, category: 'media', description: 'Open File Explorer' },
  { id: 'KC_WSCH', label: 'Search', hidCode: 0x2221, category: 'media', description: 'System Search' },

  // MK75 Shortcuts
  { id: 'MK_BAT', label: 'BatChk', hidCode: 0x6001, category: 'mk75', description: 'MK75 Battery Level Indicator (Fn+B)' },
  { id: 'MK_WINL', label: 'WinLock', hidCode: 0x6002, category: 'mk75', description: 'MK75 Toggle Win-Key Lock' },
  { id: 'MK_USB', label: 'USB Mode', hidCode: 0x6003, category: 'mk75', description: 'Switch to Wired USB-C Mode' },
  { id: 'MK_24G', label: '2.4G Mode', hidCode: 0x6004, category: 'mk75', description: 'Switch to 2.4GHz Wireless Dongle' },
  { id: 'MK_BT1', label: 'BT 1', hidCode: 0x6005, category: 'mk75', description: 'Bluetooth Channel 1' },
  { id: 'MK_BT2', label: 'BT 2', hidCode: 0x6006, category: 'mk75', description: 'Bluetooth Channel 2' },
  { id: 'MK_BT3', label: 'BT 3', hidCode: 0x6007, category: 'mk75', description: 'Bluetooth Channel 3' },
  { id: 'MK_RGBM', label: 'RGB Mode', hidCode: 0x6010, category: 'mk75', description: 'Cycle Backlight Mode' },
  { id: 'MK_RGBC', label: 'RGB Color', hidCode: 0x6011, category: 'mk75', description: 'Cycle Backlight Color' },
  { id: 'MK_RGBU', label: 'RGB Bri+', hidCode: 0x6012, category: 'mk75', description: 'Backlight Brightness Up' },
  { id: 'MK_RGBD', label: 'RGB Bri-', hidCode: 0x6013, category: 'mk75', description: 'Backlight Brightness Down' },
  { id: 'MK_SPDU', label: 'RGB Spd+', hidCode: 0x6014, category: 'mk75', description: 'Animation Speed Up' },
  { id: 'MK_SPDD', label: 'RGB Spd-', hidCode: 0x6015, category: 'mk75', description: 'Animation Speed Down' },
  { id: 'MK_SIDE', label: 'Side RGB', hidCode: 0x6016, category: 'mk75', description: 'Cycle Dual Side Light Strips' },
  { id: 'MK_RST', label: 'Factory', hidCode: 0x60ff, category: 'mk75', description: 'Hold 3s to Factory Reset Keyboard' },

  // Layers & Macros
  { id: 'MO_1', label: 'Fn / MO(1)', hidCode: 0x5201, category: 'layers', description: 'Momentary Fn Layer 1' },
  { id: 'TG_1', label: 'TG(1)', hidCode: 0x5301, category: 'layers', description: 'Toggle Fn Layer 1' },
  { id: 'MO_3', label: 'Mac Fn', hidCode: 0x5203, category: 'layers', description: 'Momentary Mac Fn Layer' },
  { id: 'DF_WIN', label: 'Win Mode', hidCode: 0x5400, category: 'layers', description: 'Switch Default Base to Windows' },
  { id: 'DF_MAC', label: 'Mac Mode', hidCode: 0x5402, category: 'layers', description: 'Switch Default Base to macOS' },
  { id: 'MACRO_1', label: 'Macro 1', hidCode: 0x7001, category: 'layers', description: 'Trigger Macro 1' },
  { id: 'MACRO_2', label: 'Macro 2', hidCode: 0x7002, category: 'layers', description: 'Trigger Macro 2' },
  { id: 'MACRO_3', label: 'Macro 3', hidCode: 0x7003, category: 'layers', description: 'Trigger Macro 3' },
  { id: 'MACRO_4', label: 'Macro 4', hidCode: 0x7004, category: 'layers', description: 'Trigger Macro 4' },
  { id: 'MACRO_5', label: 'Macro 5', hidCode: 0x7005, category: 'layers', description: 'Trigger Macro 5' },
  { id: 'MACRO_6', label: 'Macro 6', hidCode: 0x7006, category: 'layers', description: 'Trigger Macro 6' },
  { id: 'MACRO_7', label: 'Macro 7', hidCode: 0x7007, category: 'layers', description: 'Trigger Macro 7' },
  { id: 'MACRO_8', label: 'Macro 8', hidCode: 0x7008, category: 'layers', description: 'Trigger Macro 8' },
  { id: 'KC_NO', label: 'Disabled', hidCode: 0x0000, category: 'layers', description: 'No Operation (KC_NO)' },
  { id: 'KC_TRNS', label: '▽ Trans', hidCode: 0x0001, category: 'layers', description: 'Pass Through to Base Layer' },
];

export const KEYCODE_MAP: Record<string, KeycodeDef> = Object.fromEntries(
  KEYCODES.map((k) => [k.id, k])
);

export function getKeycodeDef(id: string | undefined): KeycodeDef {
  if (id && KEYCODE_MAP[id]) return KEYCODE_MAP[id];
  return KEYCODE_MAP['KC_NO'];
}

interface RawKeyInput {
  id: string;
  browserCode: string;
  row: number;
  col: number;
  xU: number;
  yU: number;
  widthU: number;
  winBase: string;
  winFn?: string;
  macBase?: string;
  macFn?: string;
}

function buildKey(input: RawKeyInput): MK75KeyDef {
  const centerX = input.xU + input.widthU / 2;
  const centerY = input.yU + 0.5;
  return {
    id: input.id,
    browserCode: input.browserCode,
    row: input.row,
    col: input.col,
    xU: input.xU,
    yU: input.yU,
    widthU: input.widthU,
    nx: Math.min(1, Math.max(0, centerX / MK75_TOTAL_WIDTH_U)),
    ny: Math.min(1, Math.max(0, centerY / MK75_TOTAL_HEIGHT_U)),
    defaultWinBase: input.winBase,
    defaultWinFn: input.winFn ?? 'KC_TRNS',
    defaultMacBase: input.macBase ?? input.winBase,
    defaultMacFn: input.macFn ?? input.winFn ?? 'KC_TRNS',
  };
}

// Physical 75% Exploded Lingbao MK75 Key Matrix (82 switches + Top-Right Rotary Encoder)
export const MK75_KEYS: MK75KeyDef[] = [
  // Row 0: Function Row (y = 0)
  buildKey({ id: 'K_ESC', browserCode: 'Escape', row: 0, col: 0, xU: 0, yU: 0, widthU: 1, winBase: 'KC_ESC', winFn: 'MK_RST', macFn: 'MK_RST' }),
  buildKey({ id: 'K_F1', browserCode: 'F1', row: 0, col: 1, xU: 1.25, yU: 0, widthU: 1, winBase: 'KC_F1', winFn: 'KC_BRID', macBase: 'KC_BRID', macFn: 'KC_F1' }),
  buildKey({ id: 'K_F2', browserCode: 'F2', row: 0, col: 2, xU: 2.25, yU: 0, widthU: 1, winBase: 'KC_F2', winFn: 'KC_BRIU', macBase: 'KC_BRIU', macFn: 'KC_F2' }),
  buildKey({ id: 'K_F3', browserCode: 'F3', row: 0, col: 3, xU: 3.25, yU: 0, widthU: 1, winBase: 'KC_F3', winFn: 'CMB_ALTTAB', macBase: 'CMB_ALTTAB', macFn: 'KC_F3' }),
  buildKey({ id: 'K_F4', browserCode: 'F4', row: 0, col: 4, xU: 4.25, yU: 0, widthU: 1, winBase: 'KC_F4', winFn: 'KC_WSCH', macBase: 'KC_WSCH', macFn: 'KC_F4' }),
  buildKey({ id: 'K_F5', browserCode: 'F5', row: 0, col: 5, xU: 5.5, yU: 0, widthU: 1, winBase: 'KC_F5', winFn: 'MK_RGBD', macBase: 'MK_RGBD', macFn: 'KC_F5' }),
  buildKey({ id: 'K_F6', browserCode: 'F6', row: 0, col: 6, xU: 6.5, yU: 0, widthU: 1, winBase: 'KC_F6', winFn: 'MK_RGBU', macBase: 'MK_RGBU', macFn: 'KC_F6' }),
  buildKey({ id: 'K_F7', browserCode: 'F7', row: 0, col: 7, xU: 7.5, yU: 0, widthU: 1, winBase: 'KC_F7', winFn: 'KC_MPRV', macBase: 'KC_MPRV', macFn: 'KC_F7' }),
  buildKey({ id: 'K_F8', browserCode: 'F8', row: 0, col: 8, xU: 8.5, yU: 0, widthU: 1, winBase: 'KC_F8', winFn: 'KC_MPLY', macBase: 'KC_MPLY', macFn: 'KC_F8' }),
  buildKey({ id: 'K_F9', browserCode: 'F9', row: 0, col: 9, xU: 9.75, yU: 0, widthU: 1, winBase: 'KC_F9', winFn: 'KC_MNXT', macBase: 'KC_MNXT', macFn: 'KC_F9' }),
  buildKey({ id: 'K_F10', browserCode: 'F10', row: 0, col: 10, xU: 10.75, yU: 0, widthU: 1, winBase: 'KC_F10', winFn: 'KC_MUTE', macBase: 'KC_MUTE', macFn: 'KC_F10' }),
  buildKey({ id: 'K_F11', browserCode: 'F11', row: 0, col: 11, xU: 11.75, yU: 0, widthU: 1, winBase: 'KC_F11', winFn: 'KC_VOLD', macBase: 'KC_VOLD', macFn: 'KC_F11' }),
  buildKey({ id: 'K_F12', browserCode: 'F12', row: 0, col: 12, xU: 12.75, yU: 0, widthU: 1, winBase: 'KC_F12', winFn: 'KC_VOLU', macBase: 'KC_VOLU', macFn: 'KC_F12' }),
  buildKey({ id: 'K_DEL', browserCode: 'Delete', row: 0, col: 13, xU: 14.0, yU: 0, widthU: 1, winBase: 'KC_DEL', winFn: 'KC_INS', macFn: 'KC_INS' }),
  // Top-right 15.25..16.25 at Row 0 is the Rotary Encoder Knob

  // Row 1: Number Row (y = 1.2)
  buildKey({ id: 'K_GRV', browserCode: 'Backquote', row: 1, col: 0, xU: 0, yU: 1.2, widthU: 1, winBase: 'KC_GRV', winFn: 'MK_SIDE' }),
  buildKey({ id: 'K_1', browserCode: 'Digit1', row: 1, col: 1, xU: 1, yU: 1.2, widthU: 1, winBase: 'KC_1', winFn: 'MK_BT1' }),
  buildKey({ id: 'K_2', browserCode: 'Digit2', row: 1, col: 2, xU: 2, yU: 1.2, widthU: 1, winBase: 'KC_2', winFn: 'MK_BT2' }),
  buildKey({ id: 'K_3', browserCode: 'Digit3', row: 1, col: 3, xU: 3, yU: 1.2, widthU: 1, winBase: 'KC_3', winFn: 'MK_BT3' }),
  buildKey({ id: 'K_4', browserCode: 'Digit4', row: 1, col: 4, xU: 4, yU: 1.2, widthU: 1, winBase: 'KC_4', winFn: 'MK_24G' }),
  buildKey({ id: 'K_5', browserCode: 'Digit5', row: 1, col: 5, xU: 5, yU: 1.2, widthU: 1, winBase: 'KC_5', winFn: 'MK_USB' }),
  buildKey({ id: 'K_6', browserCode: 'Digit6', row: 1, col: 6, xU: 6, yU: 1.2, widthU: 1, winBase: 'KC_6' }),
  buildKey({ id: 'K_7', browserCode: 'Digit7', row: 1, col: 7, xU: 7, yU: 1.2, widthU: 1, winBase: 'KC_7' }),
  buildKey({ id: 'K_8', browserCode: 'Digit8', row: 1, col: 8, xU: 8, yU: 1.2, widthU: 1, winBase: 'KC_8' }),
  buildKey({ id: 'K_9', browserCode: 'Digit9', row: 1, col: 9, xU: 9, yU: 1.2, widthU: 1, winBase: 'KC_9' }),
  buildKey({ id: 'K_0', browserCode: 'Digit0', row: 1, col: 10, xU: 10, yU: 1.2, widthU: 1, winBase: 'KC_0' }),
  buildKey({ id: 'K_MINS', browserCode: 'Minus', row: 1, col: 11, xU: 11, yU: 1.2, widthU: 1, winBase: 'KC_MINS' }),
  buildKey({ id: 'K_EQL', browserCode: 'Equal', row: 1, col: 12, xU: 12, yU: 1.2, widthU: 1, winBase: 'KC_EQL' }),
  buildKey({ id: 'K_BSPC', browserCode: 'Backspace', row: 1, col: 13, xU: 13, yU: 1.2, widthU: 2, winBase: 'KC_BSPC' }),
  buildKey({ id: 'K_HOME', browserCode: 'Home', row: 1, col: 14, xU: 15.25, yU: 1.2, widthU: 1, winBase: 'KC_HOME', winFn: 'KC_PSCR' }),

  // Row 2: QWERTY Row (y = 2.2)
  buildKey({ id: 'K_TAB', browserCode: 'Tab', row: 2, col: 0, xU: 0, yU: 2.2, widthU: 1.5, winBase: 'KC_TAB' }),
  buildKey({ id: 'K_Q', browserCode: 'KeyQ', row: 2, col: 1, xU: 1.5, yU: 2.2, widthU: 1, winBase: 'KC_Q', winFn: 'DF_WIN' }),
  buildKey({ id: 'K_W', browserCode: 'KeyW', row: 2, col: 2, xU: 2.5, yU: 2.2, widthU: 1, winBase: 'KC_W', winFn: 'DF_MAC' }),
  buildKey({ id: 'K_E', browserCode: 'KeyE', row: 2, col: 3, xU: 3.5, yU: 2.2, widthU: 1, winBase: 'KC_E', winFn: 'KC_MYCM' }),
  buildKey({ id: 'K_R', browserCode: 'KeyR', row: 2, col: 4, xU: 4.5, yU: 2.2, widthU: 1, winBase: 'KC_R' }),
  buildKey({ id: 'K_T', browserCode: 'KeyT', row: 2, col: 5, xU: 5.5, yU: 2.2, widthU: 1, winBase: 'KC_T' }),
  buildKey({ id: 'K_Y', browserCode: 'KeyY', row: 2, col: 6, xU: 6.5, yU: 2.2, widthU: 1, winBase: 'KC_Y' }),
  buildKey({ id: 'K_U', browserCode: 'KeyU', row: 2, col: 7, xU: 7.5, yU: 2.2, widthU: 1, winBase: 'KC_U' }),
  buildKey({ id: 'K_I', browserCode: 'KeyI', row: 2, col: 8, xU: 8.5, yU: 2.2, widthU: 1, winBase: 'KC_I' }),
  buildKey({ id: 'K_O', browserCode: 'KeyO', row: 2, col: 9, xU: 9.5, yU: 2.2, widthU: 1, winBase: 'KC_O' }),
  buildKey({ id: 'K_P', browserCode: 'KeyP', row: 2, col: 10, xU: 10.5, yU: 2.2, widthU: 1, winBase: 'KC_P', winFn: 'KC_PSCR' }),
  buildKey({ id: 'K_LBRC', browserCode: 'BracketLeft', row: 2, col: 11, xU: 11.5, yU: 2.2, widthU: 1, winBase: 'KC_LBRC' }),
  buildKey({ id: 'K_RBRC', browserCode: 'BracketRight', row: 2, col: 12, xU: 12.5, yU: 2.2, widthU: 1, winBase: 'KC_RBRC' }),
  buildKey({ id: 'K_BSLS', browserCode: 'Backslash', row: 2, col: 13, xU: 13.5, yU: 2.2, widthU: 1.5, winBase: 'KC_BSLS', winFn: 'MK_RGBM' }),
  buildKey({ id: 'K_PGUP', browserCode: 'PageUp', row: 2, col: 14, xU: 15.25, yU: 2.2, widthU: 1, winBase: 'KC_PGUP', winFn: 'KC_PAUS' }),

  // Row 3: Home Row (y = 3.2)
  buildKey({ id: 'K_CAPS', browserCode: 'CapsLock', row: 3, col: 0, xU: 0, yU: 3.2, widthU: 1.75, winBase: 'KC_CAPS' }),
  buildKey({ id: 'K_A', browserCode: 'KeyA', row: 3, col: 1, xU: 1.75, yU: 3.2, widthU: 1, winBase: 'KC_A' }),
  buildKey({ id: 'K_S', browserCode: 'KeyS', row: 3, col: 2, xU: 2.75, yU: 3.2, widthU: 1, winBase: 'KC_S' }),
  buildKey({ id: 'K_D', browserCode: 'KeyD', row: 3, col: 3, xU: 3.75, yU: 3.2, widthU: 1, winBase: 'KC_D' }),
  buildKey({ id: 'K_F', browserCode: 'KeyF', row: 3, col: 4, xU: 4.75, yU: 3.2, widthU: 1, winBase: 'KC_F' }),
  buildKey({ id: 'K_G', browserCode: 'KeyG', row: 3, col: 5, xU: 5.75, yU: 3.2, widthU: 1, winBase: 'KC_G' }),
  buildKey({ id: 'K_H', browserCode: 'KeyH', row: 3, col: 6, xU: 6.75, yU: 3.2, widthU: 1, winBase: 'KC_H' }),
  buildKey({ id: 'K_J', browserCode: 'KeyJ', row: 3, col: 7, xU: 7.75, yU: 3.2, widthU: 1, winBase: 'KC_J' }),
  buildKey({ id: 'K_K', browserCode: 'KeyK', row: 3, col: 8, xU: 8.75, yU: 3.2, widthU: 1, winBase: 'KC_K' }),
  buildKey({ id: 'K_L', browserCode: 'KeyL', row: 3, col: 9, xU: 9.75, yU: 3.2, widthU: 1, winBase: 'KC_L' }),
  buildKey({ id: 'K_SCLN', browserCode: 'Semicolon', row: 3, col: 10, xU: 10.75, yU: 3.2, widthU: 1, winBase: 'KC_SCLN' }),
  buildKey({ id: 'K_QUOT', browserCode: 'Quote', row: 3, col: 11, xU: 11.75, yU: 3.2, widthU: 1, winBase: 'KC_QUOT' }),
  buildKey({ id: 'K_ENT', browserCode: 'Enter', row: 3, col: 13, xU: 12.75, yU: 3.2, widthU: 2.25, winBase: 'KC_ENT', winFn: 'MK_RGBC' }),
  buildKey({ id: 'K_PGDN', browserCode: 'PageDown', row: 3, col: 14, xU: 15.25, yU: 3.2, widthU: 1, winBase: 'KC_PGDN' }),

  // Row 4: Shift Row (y = 4.2)
  buildKey({ id: 'K_LSFT', browserCode: 'ShiftLeft', row: 4, col: 0, xU: 0, yU: 4.2, widthU: 2.25, winBase: 'KC_LSFT' }),
  buildKey({ id: 'K_Z', browserCode: 'KeyZ', row: 4, col: 1, xU: 2.25, yU: 4.2, widthU: 1, winBase: 'KC_Z' }),
  buildKey({ id: 'K_X', browserCode: 'KeyX', row: 4, col: 2, xU: 3.25, yU: 4.2, widthU: 1, winBase: 'KC_X' }),
  buildKey({ id: 'K_C', browserCode: 'KeyC', row: 4, col: 3, xU: 4.25, yU: 4.2, widthU: 1, winBase: 'KC_C', winFn: 'KC_CALC' }),
  buildKey({ id: 'K_V', browserCode: 'KeyV', row: 4, col: 4, xU: 5.25, yU: 4.2, widthU: 1, winBase: 'KC_V' }),
  buildKey({ id: 'K_B', browserCode: 'KeyB', row: 4, col: 5, xU: 6.25, yU: 4.2, widthU: 1, winBase: 'KC_B', winFn: 'MK_BAT', macFn: 'MK_BAT' }),
  buildKey({ id: 'K_N', browserCode: 'KeyN', row: 4, col: 6, xU: 7.25, yU: 4.2, widthU: 1, winBase: 'KC_N' }),
  buildKey({ id: 'K_M', browserCode: 'KeyM', row: 4, col: 7, xU: 8.25, yU: 4.2, widthU: 1, winBase: 'KC_M' }),
  buildKey({ id: 'K_COMM', browserCode: 'Comma', row: 4, col: 8, xU: 9.25, yU: 4.2, widthU: 1, winBase: 'KC_COMM' }),
  buildKey({ id: 'K_DOT', browserCode: 'Period', row: 4, col: 9, xU: 10.25, yU: 4.2, widthU: 1, winBase: 'KC_DOT' }),
  buildKey({ id: 'K_SLSH', browserCode: 'Slash', row: 4, col: 10, xU: 11.25, yU: 4.2, widthU: 1, winBase: 'KC_SLSH' }),
  buildKey({ id: 'K_RSFT', browserCode: 'ShiftRight', row: 4, col: 11, xU: 12.25, yU: 4.2, widthU: 1.75, winBase: 'KC_RSFT' }),
  buildKey({ id: 'K_UP', browserCode: 'ArrowUp', row: 4, col: 13, xU: 14.25, yU: 4.2, widthU: 1, winBase: 'KC_UP', winFn: 'MK_RGBU' }),
  buildKey({ id: 'K_END', browserCode: 'End', row: 4, col: 14, xU: 15.25, yU: 4.2, widthU: 1, winBase: 'KC_END' }),

  // Row 5: Bottom Row (y = 5.2)
  buildKey({ id: 'K_LCTL', browserCode: 'ControlLeft', row: 5, col: 0, xU: 0, yU: 5.2, widthU: 1.25, winBase: 'KC_LCTL' }),
  buildKey({ id: 'K_LWIN', browserCode: 'MetaLeft', row: 5, col: 1, xU: 1.25, yU: 5.2, widthU: 1.25, winBase: 'KC_LGUI', winFn: 'MK_WINL', macBase: 'KC_LOPT' }),
  buildKey({ id: 'K_LALT', browserCode: 'AltLeft', row: 5, col: 2, xU: 2.5, yU: 5.2, widthU: 1.25, winBase: 'KC_LALT', macBase: 'KC_LCMD' }),
  buildKey({ id: 'K_SPC', browserCode: 'Space', row: 5, col: 5, xU: 3.75, yU: 5.2, widthU: 6.25, winBase: 'KC_SPC' }),
  buildKey({ id: 'K_RALT', browserCode: 'AltRight', row: 5, col: 8, xU: 10.0, yU: 5.2, widthU: 1, winBase: 'KC_RALT', macBase: 'KC_RCMD' }),
  buildKey({ id: 'K_FN', browserCode: 'ContextMenu', row: 5, col: 9, xU: 11.0, yU: 5.2, widthU: 1, winBase: 'MO_1', winFn: 'MO_1', macBase: 'MO_3', macFn: 'MO_3' }),
  buildKey({ id: 'K_RCTL', browserCode: 'ControlRight', row: 5, col: 10, xU: 12.0, yU: 5.2, widthU: 1, winBase: 'KC_RCTL' }),
  buildKey({ id: 'K_LEFT', browserCode: 'ArrowLeft', row: 5, col: 12, xU: 13.25, yU: 5.2, widthU: 1, winBase: 'KC_LEFT', winFn: 'MK_SPDD' }),
  buildKey({ id: 'K_DOWN', browserCode: 'ArrowDown', row: 5, col: 13, xU: 14.25, yU: 5.2, widthU: 1, winBase: 'KC_DOWN', winFn: 'MK_RGBD' }),
  buildKey({ id: 'K_RGHT', browserCode: 'ArrowRight', row: 5, col: 14, xU: 15.25, yU: 5.2, widthU: 1, winBase: 'KC_RGHT', winFn: 'MK_SPDU' }),
];

export const MK75_KEY_BY_ID: Record<string, MK75KeyDef> = Object.fromEntries(
  MK75_KEYS.map((k) => [k.id, k])
);

export const MK75_KEY_BY_BROWSER_CODE: Record<string, MK75KeyDef> = Object.fromEntries(
  MK75_KEYS.map((k) => [k.browserCode, k])
);

export function createDefaultLayerMap(layer: 'winBase' | 'winFn' | 'macBase' | 'macFn'): Record<string, string> {
  const map: Record<string, string> = {};
  for (const key of MK75_KEYS) {
    if (layer === 'winBase') map[key.id] = key.defaultWinBase;
    else if (layer === 'winFn') map[key.id] = key.defaultWinFn;
    else if (layer === 'macBase') map[key.id] = key.defaultMacBase;
    else map[key.id] = key.defaultMacFn;
  }
  return map;
}

export function createDefaultProfile(
  id: string,
  name: string,
  primaryColor = '#00E5FF',
  slotIndex: 0 | 1 | 2 = 0,
  description = 'Custom 75% layout, lighting, and rotary encoder configuration',
  icon: ProfileIconId = 'layers'
): MK75Profile {
  return {
    id,
    name,
    description,
    icon,
    slotIndex,
    updatedAt: new Date().toISOString(),
    layers: {
      winBase: createDefaultLayerMap('winBase'),
      winFn: createDefaultLayerMap('winFn'),
      macBase: createDefaultLayerMap('macBase'),
      macFn: createDefaultLayerMap('macFn'),
    },
    knob: {
      winBase: {
        cw: 'KC_VOLU',
        ccw: 'KC_VOLD',
        press: 'KC_MUTE',
        doubleClick: 'KC_MNXT',
        longPress: 'KC_MPLY',
      },
      winFn: {
        cw: 'MK_RGBU',
        ccw: 'MK_RGBD',
        press: 'MK_RGBM',
        doubleClick: 'MK_RGBC',
        longPress: 'MK_SIDE',
      },
      macBase: {
        cw: 'KC_VOLU',
        ccw: 'KC_VOLD',
        press: 'KC_MPLY',
        doubleClick: 'KC_MNXT',
        longPress: 'KC_MUTE',
      },
      macFn: {
        cw: 'KC_BRIU',
        ccw: 'KC_BRID',
        press: 'MK_RGBM',
        doubleClick: 'MK_RGBC',
        longPress: 'MK_SIDE',
      },
    },
    rgb: {
      mode: 'aurora',
      primaryColor,
      secondaryColor: '#10B981',
      brightness: 85,
      speed: 3,
      direction: 'ltr',
      perKeyColors: {
        K_W: '#00E5FF',
        K_A: '#00E5FF',
        K_S: '#00E5FF',
        K_D: '#00E5FF',
        K_ESC: '#FFB020',
        K_ENT: '#10B981',
        K_SPC: '#00E5FF',
      },
      sideStripEnabled: true,
      sideStripMode: 'sync',
      sideStripColor: primaryColor,
    },
    performance: {
      pollingRateHz: 1000,
      debounceMs: 4,
      winKeyLock: false,
      nkro: true,
      sleepTimerMin: 5,
    },
  };
}

export function createDefaultMacros(): MacroDefinition[] {
  return [
    {
      id: 'MACRO_1',
      index: 1,
      name: 'Git Status & Log',
      playbackMode: 'once',
      steps: [
        { id: 'm1_1', keycodeId: 'KC_G', action: 'down', delayMs: 25 },
        { id: 'm1_2', keycodeId: 'KC_G', action: 'up', delayMs: 20 },
        { id: 'm1_3', keycodeId: 'KC_I', action: 'down', delayMs: 25 },
        { id: 'm1_4', keycodeId: 'KC_I', action: 'up', delayMs: 20 },
        { id: 'm1_5', keycodeId: 'KC_T', action: 'down', delayMs: 25 },
        { id: 'm1_6', keycodeId: 'KC_T', action: 'up', delayMs: 40 },
        { id: 'm1_7', keycodeId: 'KC_ENT', action: 'down', delayMs: 30 },
        { id: 'm1_8', keycodeId: 'KC_ENT', action: 'up', delayMs: 0 },
      ],
    },
    {
      id: 'MACRO_2',
      index: 2,
      name: 'Quick Screenshot',
      playbackMode: 'once',
      steps: [
        { id: 'm2_1', keycodeId: 'KC_LGUI', action: 'down', delayMs: 15 },
        { id: 'm2_2', keycodeId: 'KC_LSFT', action: 'down', delayMs: 15 },
        { id: 'm2_3', keycodeId: 'KC_S', action: 'down', delayMs: 30 },
        { id: 'm2_4', keycodeId: 'KC_S', action: 'up', delayMs: 15 },
        { id: 'm2_5', keycodeId: 'KC_LSFT', action: 'up', delayMs: 15 },
        { id: 'm2_6', keycodeId: 'KC_LGUI', action: 'up', delayMs: 0 },
      ],
    },
    { id: 'MACRO_3', index: 3, name: 'Macro 3', playbackMode: 'once', steps: [] },
    { id: 'MACRO_4', index: 4, name: 'Macro 4', playbackMode: 'once', steps: [] },
    { id: 'MACRO_5', index: 5, name: 'Macro 5', playbackMode: 'once', steps: [] },
    { id: 'MACRO_6', index: 6, name: 'Macro 6', playbackMode: 'once', steps: [] },
    { id: 'MACRO_7', index: 7, name: 'Macro 7', playbackMode: 'once', steps: [] },
    { id: 'MACRO_8', index: 8, name: 'Macro 8', playbackMode: 'once', steps: [] },
  ];
}

export function createDefaultState(): MK75PersistedState {
  const p1 = createDefaultProfile('profile_1', 'Profile 1', '#00E5FF');
  const p2 = createDefaultProfile('profile_2', 'Profile 2', '#FFB020');
  p2.rgb.mode = 'reactive_ripple';
  p2.rgb.sideStripColor = '#FFB020';
  p2.performance.winKeyLock = true;
  p2.performance.debounceMs = 2;

  const p3 = createDefaultProfile('profile_3', 'Profile 3', '#10B981');
  p3.rgb.mode = 'custom_per_key';
  p3.rgb.sideStripColor = '#10B981';

  return {
    activeProfileId: 'profile_1',
    activeLayer: 'winBase',
    profiles: [p1, p2, p3],
    macros: createDefaultMacros(),
  };
}
