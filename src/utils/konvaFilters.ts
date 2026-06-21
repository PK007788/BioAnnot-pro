/**
 * Custom Konva-compatible image filters for biomedical preprocessing.
 *
 * Each filter follows the Konva custom filter signature:
 *   function(imageData: ImageData): void
 *
 * Filters modify pixel data in-place on the ImageData object.
 * They are applied via Konva's node.filters([...]) + node.cache() pipeline.
 */

// ── Sharpen ────────────────────────────────────────────────────────────────────
// 3×3 unsharp-mask convolution.  `amount` is read from the Konva node via
// `this.getAttr('sharpenAmount')` — defaults to 1 if not set.

export function Sharpen(this: { getAttr: (key: string) => number | undefined }, imageData: ImageData): void {
  const amount = this.getAttr('sharpenAmount') ?? 1;
  if (amount <= 0) return;

  const { data, width, height } = imageData;
  const src = new Uint8ClampedArray(data);

  // Kernel weights for unsharp mask (center-weighted)
  const k = amount;
  const w0 = -k / 8;       // surrounding pixels
  const w1 = 1 + k;        // center pixel

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          src[idx + c] * w1 +
          src[((y - 1) * width + x) * 4 + c] * w0 +
          src[((y + 1) * width + x) * 4 + c] * w0 +
          src[(y * width + x - 1) * 4 + c] * w0 +
          src[(y * width + x + 1) * 4 + c] * w0 +
          src[((y - 1) * width + x - 1) * 4 + c] * w0 +
          src[((y - 1) * width + x + 1) * 4 + c] * w0 +
          src[((y + 1) * width + x - 1) * 4 + c] * w0 +
          src[((y + 1) * width + x + 1) * 4 + c] * w0;
        data[idx + c] = val;
      }
    }
  }
}

// ── Gamma ──────────────────────────────────────────────────────────────────────
// Per-channel gamma correction: out = 255 * (in / 255) ^ (1 / gamma)
// Read from `this.getAttr('gammaValue')`.

export function GammaCorrection(this: { getAttr: (key: string) => number | undefined }, imageData: ImageData): void {
  const gamma = this.getAttr('gammaValue') ?? 1.0;
  if (Math.abs(gamma - 1.0) < 0.01) return;

  const invGamma = 1.0 / gamma;
  const { data } = imageData;

  // Build lookup table for performance
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    lut[i] = Math.round(255 * Math.pow(i / 255, invGamma));
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i]     = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }
}

// ── Edge Enhancement ───────────────────────────────────────────────────────────
// Sobel operator computing gradient magnitude from Gx and Gy convolutions.
// Result is blended with original based on edge intensity.

export function EdgeEnhance(this: { getAttr: (key: string) => number | undefined }, imageData: ImageData): void {
  const { data, width, height } = imageData;
  const src = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;

      // Compute luminance for Sobel
      const getL = (px: number, py: number) => {
        const i = (py * width + px) * 4;
        return 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
      };

      // Sobel kernels
      const gx =
        -getL(x - 1, y - 1) + getL(x + 1, y - 1) +
        -2 * getL(x - 1, y) + 2 * getL(x + 1, y) +
        -getL(x - 1, y + 1) + getL(x + 1, y + 1);

      const gy =
        -getL(x - 1, y - 1) - 2 * getL(x, y - 1) - getL(x + 1, y - 1) +
         getL(x - 1, y + 1) + 2 * getL(x, y + 1) + getL(x + 1, y + 1);

      const edge = Math.min(255, Math.sqrt(gx * gx + gy * gy));

      // Blend: boost edges on original
      const blend = 0.7;
      for (let c = 0; c < 3; c++) {
        data[idx + c] = Math.min(255, src[idx + c] + edge * blend);
      }
    }
  }
}

// ── Histogram Equalization ─────────────────────────────────────────────────────
// Global histogram equalization on the luminance channel.

export function HistogramEqualization(_imageData: ImageData): void {
  const { data } = _imageData;
  const total = data.length / 4;

  // Build histogram for luminance
  const hist = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    const l = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    hist[l]++;
  }

  // Compute CDF
  const cdf = new Float64Array(256);
  cdf[0] = hist[0];
  for (let i = 1; i < 256; i++) {
    cdf[i] = cdf[i - 1] + hist[i];
  }

  // Find CDF min (first non-zero)
  let cdfMin = 0;
  for (let i = 0; i < 256; i++) {
    if (cdf[i] > 0) { cdfMin = cdf[i]; break; }
  }

  // Build equalization LUT
  const lut = new Uint8Array(256);
  const denom = total - cdfMin;
  if (denom > 0) {
    for (let i = 0; i < 256; i++) {
      lut[i] = Math.round(((cdf[i] - cdfMin) / denom) * 255);
    }
  }

  // Apply: scale each channel proportionally to luminance change
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const newL = lut[l];
    if (l > 0) {
      const ratio = newL / l;
      data[i]     = Math.min(255, Math.round(r * ratio));
      data[i + 1] = Math.min(255, Math.round(g * ratio));
      data[i + 2] = Math.min(255, Math.round(b * ratio));
    } else if (newL > 0) {
      data[i] = data[i + 1] = data[i + 2] = newL;
    }
  }
}

// ── CLAHE ──────────────────────────────────────────────────────────────────────
// Contrast-Limited Adaptive Histogram Equalization.
// Uses 8×8 grid of tiles with bilinear interpolation between tile mappings.

export function CLAHE(_imageData: ImageData): void {
  const { data, width, height } = _imageData;
  const tilesX = 8;
  const tilesY = 8;
  const clipLimit = 3.0;

  const tileW = Math.floor(width / tilesX);
  const tileH = Math.floor(height / tilesY);
  if (tileW < 2 || tileH < 2) return;

  // Build per-tile LUTs
  const luts: Uint8Array[][] = [];

  for (let ty = 0; ty < tilesY; ty++) {
    luts[ty] = [];
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = tx * tileW;
      const y0 = ty * tileH;
      const x1 = tx === tilesX - 1 ? width : x0 + tileW;
      const y1 = ty === tilesY - 1 ? height : y0 + tileH;

      const tilePixels = (x1 - x0) * (y1 - y0);
      const hist = new Uint32Array(256);

      // Build tile histogram
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          const l = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
          hist[l]++;
        }
      }

      // Clip histogram
      const maxClip = Math.max(1, Math.round(clipLimit * tilePixels / 256));
      let excess = 0;
      for (let i = 0; i < 256; i++) {
        if (hist[i] > maxClip) {
          excess += hist[i] - maxClip;
          hist[i] = maxClip;
        }
      }
      const redistrib = Math.floor(excess / 256);
      for (let i = 0; i < 256; i++) {
        hist[i] += redistrib;
      }

      // CDF → LUT
      const cdf = new Float64Array(256);
      cdf[0] = hist[0];
      for (let i = 1; i < 256; i++) cdf[i] = cdf[i - 1] + hist[i];

      let cdfMin = 0;
      for (let i = 0; i < 256; i++) { if (cdf[i] > 0) { cdfMin = cdf[i]; break; } }

      const lut = new Uint8Array(256);
      const denom = tilePixels - cdfMin;
      if (denom > 0) {
        for (let i = 0; i < 256; i++) {
          lut[i] = Math.round(((cdf[i] - cdfMin) / denom) * 255);
        }
      }
      luts[ty][tx] = lut;
    }
  }

  // Apply with bilinear interpolation between tile centers
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

      // Determine which tile centers this pixel is between
      const fx = (x / tileW) - 0.5;
      const fy = (y / tileH) - 0.5;
      const tx0 = Math.max(0, Math.min(tilesX - 1, Math.floor(fx)));
      const ty0 = Math.max(0, Math.min(tilesY - 1, Math.floor(fy)));
      const tx1 = Math.min(tilesX - 1, tx0 + 1);
      const ty1 = Math.min(tilesY - 1, ty0 + 1);

      const ax = Math.max(0, Math.min(1, fx - tx0));
      const ay = Math.max(0, Math.min(1, fy - ty0));

      // Bilinear interpolation of mapped values
      const v00 = luts[ty0][tx0][l];
      const v10 = luts[ty0][tx1][l];
      const v01 = luts[ty1][tx0][l];
      const v11 = luts[ty1][tx1][l];

      const top = v00 * (1 - ax) + v10 * ax;
      const bot = v01 * (1 - ax) + v11 * ax;
      const newL = top * (1 - ay) + bot * ay;

      if (l > 0) {
        const ratio = newL / l;
        data[idx]     = Math.min(255, Math.round(r * ratio));
        data[idx + 1] = Math.min(255, Math.round(g * ratio));
        data[idx + 2] = Math.min(255, Math.round(b * ratio));
      } else if (newL > 0) {
        data[idx] = data[idx + 1] = data[idx + 2] = Math.round(newL);
      }
    }
  }
}
