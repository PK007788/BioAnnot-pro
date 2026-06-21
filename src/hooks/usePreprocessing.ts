import { useState, useCallback, useRef, useEffect } from 'react';
import Konva from 'konva';
import type { PreprocessingState, PresetMode } from '../types/preprocessingTypes';
import { DEFAULT_PREPROCESSING, PRESETS } from '../types/preprocessingTypes';
import {
  Sharpen,
  GammaCorrection,
  EdgeEnhance,
  HistogramEqualization,
  CLAHE,
} from '../utils/konvaFilters';

/**
 * Hook that manages image preprocessing state and computes the Konva
 * filters array + config attributes for the KonvaImage node.
 *
 * Includes state throttling to ensure smooth slider dragging.
 */
export function usePreprocessing() {
  const [state, setState] = useState<PreprocessingState>({ ...DEFAULT_PREPROCESSING });
  const [activePreset, setActivePreset] = useState<PresetMode>('normal');

  // Track one-shot revision counter so the image node re-caches
  const oneShotRevRef = useRef(0);
  const [oneShotRev, setOneShotRev] = useState(0);

  // ── Throttled State for expensive Konva rendering ──────────────────────────
  const [throttledState, setThrottledState] = useState<PreprocessingState>({ ...DEFAULT_PREPROCESSING });
  const lastUpdateTimeRef = useRef(0);
  const pendingUpdateRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forceImmediateRef = useRef(false);

  useEffect(() => {
    const update = () => {
      setThrottledState(state);
      lastUpdateTimeRef.current = Date.now();
      pendingUpdateRef.current = null;
      forceImmediateRef.current = false;
    };

    if (pendingUpdateRef.current) {
      clearTimeout(pendingUpdateRef.current);
      pendingUpdateRef.current = null;
    }

    if (forceImmediateRef.current) {
      update();
      return;
    }

    const elapsed = Date.now() - lastUpdateTimeRef.current;
    if (elapsed >= 50) {
      update();
    } else {
      pendingUpdateRef.current = setTimeout(update, 50 - elapsed);
    }

    return () => {
      if (pendingUpdateRef.current) clearTimeout(pendingUpdateRef.current);
    };
  }, [state]);

  // ── Individual updaters ────────────────────────────────────────────────────

  const set = useCallback(<K extends keyof PreprocessingState>(key: K, value: PreprocessingState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
    setActivePreset('normal'); // deselect preset when manually tweaking
  }, []);

  const setBrightness = useCallback((v: number) => set('brightness', v), [set]);
  const setContrast   = useCallback((v: number) => set('contrast', v), [set]);
  const setSaturation = useCallback((v: number) => set('saturation', v), [set]);
  const setSharpness  = useCallback((v: number) => set('sharpness', v), [set]);
  const setGamma      = useCallback((v: number) => set('gamma', v), [set]);
  const setOpacity    = useCallback((v: number) => set('opacity', v), [set]);
  const setGrayscale  = useCallback((v: boolean) => set('grayscale', v), [set]);
  const setInvert     = useCallback((v: boolean) => set('invert', v), [set]);
  const setEdgeEnhance = useCallback((v: boolean) => set('edgeEnhance', v), [set]);

  // ── One-shot operations ───────────────────────────────────────────────────

  const triggerHistogramEq = useCallback(() => {
    forceImmediateRef.current = true;
    setState((prev) => ({ ...prev, histogramEq: true }));
    oneShotRevRef.current++;
    setOneShotRev(oneShotRevRef.current);
  }, []);

  const triggerCLAHE = useCallback(() => {
    forceImmediateRef.current = true;
    setState((prev) => ({ ...prev, clahe: true }));
    oneShotRevRef.current++;
    setOneShotRev(oneShotRevRef.current);
  }, []);

  const triggerAutoEnhance = useCallback(() => {
    forceImmediateRef.current = true;
    setState({
      ...DEFAULT_PREPROCESSING,
      brightness: 0.05,
      contrast: 25,
      saturation: 0.3,
      sharpness: 1.0,
      gamma: 0.95,
      opacity: 1,
      grayscale: false,
      invert: false,
      edgeEnhance: false,
      histogramEq: false,
      clahe: false,
      autoEnhance: false,
    });
    setActivePreset('normal');
  }, []);

  // ── Reset ──────────────────────────────────────────────────────────────────

  const reset = useCallback(() => {
    forceImmediateRef.current = true;
    setState({ ...DEFAULT_PREPROCESSING });
    setActivePreset('normal');
    oneShotRevRef.current++;
    setOneShotRev(oneShotRevRef.current);
  }, []);

  // ── Presets ────────────────────────────────────────────────────────────────

  const applyPreset = useCallback((name: PresetMode) => {
    forceImmediateRef.current = true;
    const preset = PRESETS[name];
    setState({
      ...DEFAULT_PREPROCESSING,
      ...preset.state,
      histogramEq: false,
      clahe: false,
      autoEnhance: false,
    });
    setActivePreset(name);
    oneShotRevRef.current++;
    setOneShotRev(oneShotRevRef.current);
  }, []);

  // ── Compute Konva filters array ───────────────────────────────────────────

  const filters: Array<(imageData: ImageData) => void> = [];

  // Built-in Konva filters
  if (throttledState.brightness !== 0) filters.push(Konva.Filters.Brighten);
  if (throttledState.contrast !== 0)   filters.push(Konva.Filters.Contrast);
  if (throttledState.saturation !== 0) filters.push(Konva.Filters.HSL);
  if (throttledState.grayscale)        filters.push(Konva.Filters.Grayscale);
  if (throttledState.invert)           filters.push(Konva.Filters.Invert);

  // Custom filters
  if (throttledState.sharpness > 0)    filters.push(Sharpen as unknown as (imageData: ImageData) => void);
  if (Math.abs(throttledState.gamma - 1.0) > 0.01) filters.push(GammaCorrection as unknown as (imageData: ImageData) => void);
  if (throttledState.edgeEnhance)      filters.push(EdgeEnhance as unknown as (imageData: ImageData) => void);
  if (throttledState.histogramEq)      filters.push(HistogramEqualization);
  if (throttledState.clahe)            filters.push(CLAHE);

  // ── Config attributes to spread onto the KonvaImage node ───────────────

  const filterAttrs = {
    brightness: throttledState.brightness,
    contrast: throttledState.contrast,
    saturation: throttledState.saturation,
    sharpenAmount: throttledState.sharpness,
    gammaValue: throttledState.gamma,
    opacity: throttledState.opacity,
  };

  const hasFilters = filters.length > 0;

  return {
    state,
    activePreset,
    filters,
    filterAttrs,
    hasFilters,
    oneShotRev,
    // Setters
    setBrightness,
    setContrast,
    setSaturation,
    setSharpness,
    setGamma,
    setOpacity,
    setGrayscale,
    setInvert,
    setEdgeEnhance,
    triggerHistogramEq,
    triggerCLAHE,
    triggerAutoEnhance,
    reset,
    applyPreset,
  };
}

export type UsePreprocessingReturn = ReturnType<typeof usePreprocessing>;

