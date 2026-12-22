import * as THREE from 'three';
import languages from '../data/languages.json';

const FALLBACK_STACK =
  '"Noto Sans", "Segoe UI", "Nirmala UI", "Malgun Gothic", "Yu Mincho", "Microsoft YaHei", "Arial Unicode MS", sans-serif';

/**
 * Waits for declared web fonts to finish loading before generating Canvas atlases
 * (bounded by a timeout so offline environments still render immediately).
 */
export async function ensureFontsLoaded(timeoutMs = 2400) {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Graceful fallback to system script fonts
  }
}

/**
 * Dynamically shelf-packs all 117 multilingual phrases into one or more
 * high-DPI Canvas 2D texture atlases with generous anti-bleed padding,
 * accurate glyph measurement, mipmaps, and per-phrase UV + aspect metadata.
 */
export function createTextAtlas(maxTextureSize = 4096) {
  const atlasW = maxTextureSize >= 4096 ? 4096 : Math.min(maxTextureSize, 2048);
  const atlasH = maxTextureSize >= 4096 ? 2048 : Math.min(maxTextureSize, 2048);
  const pad = atlasW >= 4096 ? 16 : 10;
  const baseFontPx = atlasW >= 4096 ? 76 : 48;
  const minFontPx = 22;
  const maxBoxW = Math.floor(atlasW * 0.24);

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Unable to initialize 2D canvas for text measurement.');

  const entries = languages.map((lang, idx) => {
    const fontFamily = lang.font ? `"${lang.font}", ${FALLBACK_STACK}` : FALLBACK_STACK;
    let fontPx = baseFontPx;
    mCtx.font = `600 ${fontPx}px ${fontFamily}`;
    let metrics = mCtx.measureText(lang.text);

    if (metrics.width > maxBoxW && metrics.width > 0) {
      fontPx = Math.max(minFontPx, Math.floor(baseFontPx * (maxBoxW / metrics.width)));
      mCtx.font = `600 ${fontPx}px ${fontFamily}`;
      metrics = mCtx.measureText(lang.text);
    }

    const ascent = metrics.actualBoundingBoxAscent || fontPx * 0.85;
    const descent = metrics.actualBoundingBoxDescent || fontPx * 0.32;
    const boxW = Math.ceil(Math.max(metrics.width * 1.12, fontPx * 1.15)) + pad * 2;
    const boxH = Math.ceil(Math.max(ascent + descent * 1.18, fontPx * 1.28)) + pad * 2;

    return { lang, idx, fontFamily, fontPx, boxW, boxH };
  });

  const sorted = [...entries].sort((a, b) => b.boxH - a.boxH || b.boxW - a.boxW);

  const uvRects = new Float32Array(languages.length * 4);
  const aspects = new Float32Array(languages.length);
  const atlasIndices = new Uint8Array(languages.length);
  const pages = [];

  let cursorX = pad;
  let cursorY = pad;
  let shelfH = 0;

  const newPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = atlasW;
    canvas.height = atlasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire atlas 2D context.');
    ctx.clearRect(0, 0, atlasW, atlasH);
    const page = { canvas, ctx, index: pages.length };
    pages.push(page);
    cursorX = pad;
    cursorY = pad;
    shelfH = 0;
    return page;
  };

  let page = newPage();

  for (const item of sorted) {
    if (cursorX + item.boxW + pad > atlasW) {
      cursorX = pad;
      cursorY += shelfH + pad;
      shelfH = 0;
    }
    if (cursorY + item.boxH + pad > atlasH) {
      page = newPage();
    }

    const { ctx } = page;
    const drawX = cursorX;
    const drawY = cursorY;
    const cx = drawX + item.boxW * 0.5;
    const cy = drawY + item.boxH * 0.52;

    ctx.font = `600 ${item.fontPx}px ${item.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = item.lang.direction === 'rtl' ? 'rtl' : 'ltr';

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.78)';
    ctx.shadowBlur = Math.max(4, item.fontPx * 0.14);
    ctx.fillText(item.lang.text, cx, cy);
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    ctx.fillText(item.lang.text, cx, cy);

    const inset = pad * 0.45;
    const uvX = drawX + inset;
    const uvY = drawY + inset;
    const uvW = item.boxW - inset * 2;
    const uvH = item.boxH - inset * 2;

    uvRects[item.idx * 4 + 0] = uvX / atlasW;
    uvRects[item.idx * 4 + 1] = 1.0 - (uvY + uvH) / atlasH;
    uvRects[item.idx * 4 + 2] = uvW / atlasW;
    uvRects[item.idx * 4 + 3] = uvH / atlasH;
    aspects[item.idx] = Math.min(Math.max(uvW / uvH, 1.1), 5.2);
    atlasIndices[item.idx] = page.index;

    cursorX += item.boxW + pad;
    shelfH = Math.max(shelfH, item.boxH);
  }

  const textures = pages.map((p) => {
    const tex = new THREE.CanvasTexture(p.canvas);
    tex.flipY = true;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  });

  return {
    texture: textures[0],
    textures,
    atlasCount: textures.length,
    atlasIndices,
    uvRects,
    aspects,
  };
}
