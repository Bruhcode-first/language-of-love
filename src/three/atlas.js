// Draw all 117 phrases once into a single texture. Every quad samples its own cell.

export const ATLAS_FONT = '"Cormorant Garamond", "Noto Serif", "Noto Sans", serif';

export async function loadAtlasFonts() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`600 80px ${ATLAS_FONT}`, 'I love you Волим те Σ αγαπώ'),
        document.fonts.load('400 16px "Inter"'),
        document.fonts.load('400 16px "JetBrains Mono"'),
      ]).then(() => document.fonts.ready),
      new Promise((r) => setTimeout(r, 4000)), // never hang on slow networks
    ]);
  } catch {
    /* fall back to system fonts */
  }
}

/**
 * @param {{text:string}[]} langs
 * @param {number} maxTextureSize
 * @returns {{canvas: HTMLCanvasElement, rects: Float32Array, aspects: number[]}}
 */
export function buildAtlas(langs, maxTextureSize) {
  const size = maxTextureSize >= 4096 ? 4096 : 2048;
  const cols = 4;
  const rows = Math.ceil(langs.length / cols);
  const cellW = size / cols;
  const cellH = Math.floor(size / Math.max(rows, 32));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const rects = new Float32Array(langs.length * 4);
  const aspects = [];
  const pad = cellH * 0.08;
  langs.forEach((l, i) => {
    const x0 = (i % cols) * cellW;
    const y0 = Math.floor(i / cols) * cellH;
    let fontPx = cellH * 0.66;
    ctx.font = `600 ${fontPx}px ${ATLAS_FONT}`;
    let w = ctx.measureText(l.text).width;
    const maxW = cellW - pad * 2;
    if (w > maxW) {
      fontPx *= maxW / w;
      ctx.font = `600 ${fontPx}px ${ATLAS_FONT}`;
      w = ctx.measureText(l.text).width;
    }
    ctx.fillText(l.text, x0 + pad, y0 + cellH / 2);
    const drawnW = Math.min(cellW, w + pad * 2);
    // texture is flipped on upload, so v runs from the bottom
    rects.set([x0 / size, 1 - (y0 + cellH) / size, drawnW / size, cellH / size], i * 4);
    aspects.push(drawnW / cellH);
  });
  return { canvas, rects, aspects };
}
