/**
 * Derivação da paleta de branding dinâmico.
 *
 * Converte as cores primária/secundária (hex, vindas do backend) em overrides
 * OKLCH dos tokens do global.css, seguindo as fórmulas documentadas em
 * REBRAND.md. O CSS gerado é injetado em uma tag <style id="branding-vars">
 * (nunca via style inline no <html>, que sobreporia o bloco .dark).
 */

const BRANDING_STORAGE_KEY = 'branding:v1';
const BRANDING_STYLE_ID = 'branding-vars';

/** Converte "#rrggbb" para { l, c, h } em OKLCH. */
export function hexToOklch(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;

  const toLinear = (c) =>
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const c = Math.sqrt(a * a + bb * bb);
  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;

  return { l: L, c, h };
}

function oklch({ l, c, h }, alpha) {
  const base = `${l.toFixed(4)} ${c.toFixed(4)} ${h.toFixed(1)}`;
  return alpha != null ? `oklch(${base} / ${alpha})` : `oklch(${base})`;
}

/**
 * Gera o CSS de override dos tokens de marca a partir das cores hex.
 * A secundária é usada em hover/gradientes; se ausente, cai na primária.
 */
export function deriveBrandCss(primaryHex, secondaryHex) {
  if (!primaryHex) return '';
  const p = hexToOklch(primaryHex);
  const s = hexToOklch(secondaryHex || primaryHex);
  const active = { ...s, l: Math.max(s.l - 0.09, 0) };

  // :root:root (e :root:root.dark) têm especificidade superior aos blocos
  // :root/.dark do global.css — o override vence independentemente da ordem
  // das <style> no <head> (em dev o Vite injeta o global.css DEPOIS da tag
  // anti-flash do index.html, que senão perderia por ordem no cascade).
  return `:root:root {
  --primary: ${oklch(p)};
  --primary-hover: ${oklch(s)};
  --primary-active: ${oklch(active)};
  --primary-soft: ${oklch({ l: 0.96, c: 0.04, h: p.h })};
  --primary-soft-hover: ${oklch({ l: 0.93, c: 0.06, h: p.h })};
  --accent: ${oklch({ l: 0.94, c: 0.04, h: p.h })};
  --ring: ${oklch(p, 0.35)};
  --border-focus: ${oklch(p)};
  --sidebar-primary: ${oklch(p)};
  --sidebar-ring: ${oklch(p, 0.35)};
  --shadow-glow: 0 0 0 1px ${oklch(p, 0.12)}, 0 4px 20px -4px ${oklch(s, 0.35)};
  --chart-1: ${oklch({ l: 0.85, c: 0.1, h: p.h })};
  --chart-2: ${oklch(p)};
  --chart-3: ${oklch(s)};
  --chart-4: ${oklch(active)};
  --chart-5: ${oklch({ l: 0.45, c: 0.15, h: s.h })};
}
:root:root.dark {
  --accent: oklch(0.34 0 0);
  --secondary: ${oklch({ l: 0.34, c: 0.03, h: p.h })};
  --primary-soft: ${oklch(s, 0.25)};
  --primary-soft-hover: ${oklch(s, 0.4)};
  --shadow-glow: 0 0 0 1px ${oklch(p, 0.25)}, 0 4px 24px -4px ${oklch(s, 0.45)};
}
.gc-avatar, .gc-msg[data-role="user"] .gc-msg-avatar {
  background: linear-gradient(135deg, ${oklch(p)}, ${oklch(s)});
}`;
}

/** Aplica (ou remove, com css vazio) a tag <style> de overrides. */
export function applyBrandCss(css) {
  let tag = document.getElementById(BRANDING_STYLE_ID);
  if (!css) {
    if (tag) tag.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('style');
    tag.id = BRANDING_STYLE_ID;
  }
  // appendChild move a tag para o fim do <head> mesmo quando já existe —
  // garante que fica depois de estilos injetados nesse meio-tempo (Vite dev/HMR)
  document.head.appendChild(tag);
  tag.textContent = css;
}

export function readBrandingCache() {
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeBrandingCache(data) {
  try {
    if (data) {
      localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(data));
    } else {
      localStorage.removeItem(BRANDING_STORAGE_KEY);
    }
  } catch {
    // localStorage indisponível (modo privado) — o branding é aplicado mesmo assim
  }
}
