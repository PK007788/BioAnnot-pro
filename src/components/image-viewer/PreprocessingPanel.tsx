import type { UsePreprocessingReturn } from '../../hooks/usePreprocessing';
import type { PresetMode } from '../../types/preprocessingTypes';
import { PRESETS } from '../../types/preprocessingTypes';
import './PreprocessingPanel.css';

interface PreprocessingPanelProps {
  pp: UsePreprocessingReturn;
  open: boolean;
  onToggle: () => void;
}

const PRESET_KEYS: PresetMode[] = ['normal', 'highContrast', 'microscopy', 'xray', 'pathology'];

export function PreprocessingPanel({ pp, open, onToggle }: PreprocessingPanelProps) {
  return (
    <>
      {/* Toggle button — always visible on the stage area */}
      <button
        type="button"
        className={`pp-toggle-btn ${open ? 'active' : ''}`}
        onClick={onToggle}
        title="Image Enhancement Panel"
      >
        <span className="pp-toggle-icon">⚙</span>
        Enhance
        {pp.hasFilters && <span className="pp-active-dot" />}
      </button>

      {/* Collapsible panel */}
      <div className={`pp-panel ${open ? 'open' : ''}`}>
        <div className="pp-panel-header">
          <h3 className="pp-panel-title">Image Enhancement</h3>
          <p className="pp-panel-subtitle">Adjust visual rendering only — annotations stay aligned</p>
        </div>

        <div className="pp-panel-body">
          {/* ── Presets ── */}
          <span className="pp-section-label">Presets</span>
          <div className="pp-presets-grid">
            {PRESET_KEYS.map((key) => {
              const preset = PRESETS[key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`pp-preset-card ${pp.activePreset === key ? 'active' : ''}`}
                  onClick={() => pp.applyPreset(key)}
                  title={preset.description}
                >
                  <span className="pp-preset-icon">{preset.icon}</span>
                  <span className="pp-preset-label">{preset.label}</span>
                  <span className="pp-preset-desc">{preset.description}</span>
                </button>
              );
            })}
          </div>

          <hr className="pp-divider" />

          {/* ── Sliders ── */}
          <span className="pp-section-label">Adjustments</span>

          <SliderControl
            label="Brightness"
            value={pp.state.brightness}
            min={-1} max={1} step={0.01}
            displayValue={pp.state.brightness > 0 ? `+${pp.state.brightness.toFixed(2)}` : pp.state.brightness.toFixed(2)}
            description="Adjusts overall image lightness. Higher values make the image brighter, lower values make it darker. Useful for images that are too dark or washed out."
            onChange={pp.setBrightness}
          />

          <SliderControl
            label="Contrast"
            value={pp.state.contrast}
            min={-100} max={100} step={1}
            displayValue={pp.state.contrast > 0 ? `+${pp.state.contrast}` : String(pp.state.contrast)}
            description="Controls the difference between dark and bright regions. Higher contrast makes structures stand out more clearly in biomedical images."
            onChange={pp.setContrast}
          />

          <SliderControl
            label="Saturation"
            value={pp.state.saturation}
            min={-2} max={2} step={0.01}
            displayValue={pp.state.saturation > 0 ? `+${pp.state.saturation.toFixed(2)}` : pp.state.saturation.toFixed(2)}
            description="Controls color intensity. Higher saturation produces richer colors for stained samples, while lower saturation helps focus on structural features."
            onChange={pp.setSaturation}
          />

          <SliderControl
            label="Sharpness"
            value={pp.state.sharpness}
            min={0} max={5} step={0.1}
            displayValue={pp.state.sharpness.toFixed(1)}
            description="Enhances image details and edges using an unsharp mask. Useful for highlighting fine cellular structures and tissue boundaries."
            onChange={pp.setSharpness}
          />

          <SliderControl
            label="Gamma"
            value={pp.state.gamma}
            min={0.1} max={3.0} step={0.01}
            displayValue={pp.state.gamma.toFixed(2)}
            description="Adjusts image luminance non-linearly. Values below 1.0 brighten dark regions, values above 1.0 darken bright regions — useful for revealing hidden details."
            onChange={pp.setGamma}
          />

          <SliderControl
            label="Opacity"
            value={pp.state.opacity}
            min={0} max={1} step={0.01}
            displayValue={`${Math.round(pp.state.opacity * 100)}%`}
            description="Controls image transparency without affecting annotations. Lower opacity lets the background show through for reference comparison."
            onChange={pp.setOpacity}
          />

          <hr className="pp-divider" />

          {/* ── Toggles ── */}
          <span className="pp-section-label">Filters</span>

          <ToggleControl
            label="Grayscale"
            checked={pp.state.grayscale}
            description="Converts the image into shades of gray. Removes color distractions to focus on tissue morphology and structural patterns."
            onChange={pp.setGrayscale}
          />

          <ToggleControl
            label="Invert Colors"
            checked={pp.state.invert}
            description="Reverses image colors (negative). Helps visualize certain structures in X-rays, fluorescence, and dark-field microscopy images."
            onChange={pp.setInvert}
          />

          <ToggleControl
            label="Edge Enhancement"
            checked={pp.state.edgeEnhance}
            description="Highlights object boundaries using Sobel edge detection. Useful for identifying cell membranes, tissue boundaries, and structural contours."
            onChange={pp.setEdgeEnhance}
          />

          <hr className="pp-divider" />

          {/* ── One-shot actions ── */}
          <span className="pp-section-label">Advanced Processing</span>

          <div className="pp-actions">
            <button type="button" className="pp-action-btn" onClick={pp.triggerHistogramEq}>
              <span className="pp-btn-icon">📊</span>
              <span className="pp-btn-text">
                <span className="pp-btn-label">Histogram Equalization</span>
                <span className="pp-btn-desc">Improves global contrast by redistributing intensity values. Makes features visible across the full brightness range.</span>
              </span>
            </button>

            <button type="button" className="pp-action-btn" onClick={pp.triggerCLAHE}>
              <span className="pp-btn-icon">🔲</span>
              <span className="pp-btn-text">
                <span className="pp-btn-label">CLAHE</span>
                <span className="pp-btn-desc">Adaptive local contrast enhancement without excessive noise amplification. The gold standard in medical image processing.</span>
              </span>
            </button>

            <button type="button" className="pp-action-btn" onClick={pp.triggerAutoEnhance}>
              <span className="pp-btn-icon">✨</span>
              <span className="pp-btn-text">
                <span className="pp-btn-label">Auto Enhance</span>
                <span className="pp-btn-desc">Applies recommended brightness, contrast, saturation, and sharpness adjustments for improved visibility.</span>
              </span>
            </button>
          </div>

          <hr className="pp-divider" />

          {/* ── Reset ── */}
          <button type="button" className="pp-reset-btn" onClick={pp.reset}>
            ↺ Reset All Enhancements
          </button>
          <p style={{ fontSize: '0.58rem', color: 'var(--text)', opacity: 0.45, textAlign: 'center', marginTop: '0.25rem' }}>
            Restores all image settings to their original values instantly.
          </p>
        </div>
      </div>
    </>
  );
}

/* ── Slider sub-component ─────────────────────────────────────────────── */

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  description,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  description: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="pp-control">
      <div className="pp-control-header">
        <span className="pp-control-label">{label}</span>
        <span className="pp-control-value">{displayValue}</span>
      </div>
      <input
        type="range"
        className="pp-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <p className="pp-control-desc">{description}</p>
    </div>
  );
}

/* ── Toggle sub-component ─────────────────────────────────────────────── */

function ToggleControl({
  label,
  checked,
  description,
  onChange,
}: {
  label: string;
  checked: boolean;
  description: string;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="pp-toggle-row">
      <div className="pp-toggle-info">
        <span className="pp-toggle-label">{label}</span>
        <p className="pp-toggle-desc">{description}</p>
      </div>
      <label className="pp-toggle-switch">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="pp-toggle-track" />
      </label>
    </div>
  );
}
