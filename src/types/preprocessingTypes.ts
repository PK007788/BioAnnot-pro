/**
 * Types and constants for the Image Enhancement & Preprocessing panel.
 * These are purely visual — they never touch annotation data.
 */

export interface PreprocessingState {
  // Sliders
  brightness: number;   // -1 to 1, default 0
  contrast: number;     // -100 to 100, default 0
  saturation: number;   // -2 to 2, default 0
  sharpness: number;    // 0 to 5, default 0
  gamma: number;        // 0.1 to 3.0, default 1.0
  opacity: number;      // 0 to 1, default 1

  // Toggles
  grayscale: boolean;
  invert: boolean;
  edgeEnhance: boolean;

  // One-shot flags (set true to trigger, then reset)
  histogramEq: boolean;
  clahe: boolean;
  autoEnhance: boolean;
}

export const DEFAULT_PREPROCESSING: PreprocessingState = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpness: 0,
  gamma: 1.0,
  opacity: 1,
  grayscale: false,
  invert: false,
  edgeEnhance: false,
  histogramEq: false,
  clahe: false,
  autoEnhance: false,
};

export type PresetMode = 'normal' | 'highContrast' | 'microscopy' | 'xray' | 'pathology';

export interface PresetDefinition {
  label: string;
  icon: string;
  description: string;
  state: Partial<PreprocessingState>;
}

export const PRESETS: Record<PresetMode, PresetDefinition> = {
  normal: {
    label: 'Normal',
    icon: '◎',
    description: 'Default view with no adjustments. Use this as your baseline for annotation.',
    state: { ...DEFAULT_PREPROCESSING },
  },
  highContrast: {
    label: 'High Contrast',
    icon: '◐',
    description: 'Enhanced contrast and sharpness to make boundaries and structures stand out clearly.',
    state: {
      brightness: 0.05,
      contrast: 40,
      saturation: 0.3,
      sharpness: 1.5,
      gamma: 1.0,
      opacity: 1,
      grayscale: false,
      invert: false,
      edgeEnhance: false,
    },
  },
  microscopy: {
    label: 'Microscopy',
    icon: '🔬',
    description: 'Optimized for stained tissue and cell samples with richer colors and slight sharpening.',
    state: {
      brightness: 0.08,
      contrast: 20,
      saturation: 0.8,
      sharpness: 1.0,
      gamma: 0.9,
      opacity: 1,
      grayscale: false,
      invert: false,
      edgeEnhance: false,
    },
  },
  xray: {
    label: 'X-Ray',
    icon: '☢',
    description: 'Inverted grayscale with gamma correction, ideal for analyzing radiographs and CT scans.',
    state: {
      brightness: 0.1,
      contrast: 30,
      saturation: 0,
      sharpness: 0.5,
      gamma: 1.4,
      opacity: 1,
      grayscale: true,
      invert: true,
      edgeEnhance: false,
    },
  },
  pathology: {
    label: 'Pathology',
    icon: '🧫',
    description: 'High contrast with edge enhancement for identifying tissue boundaries and cellular structures.',
    state: {
      brightness: 0,
      contrast: 35,
      saturation: 0.4,
      sharpness: 2.0,
      gamma: 0.85,
      opacity: 1,
      grayscale: false,
      invert: false,
      edgeEnhance: true,
    },
  },
};
