// Theme config and site matching: defaults, validation, CSS generation and host rules.
// Loaded by background.js, popup.html, options.html, content.js and test.mjs.

const COLOR_KEYS = ["background", "surface", "selection", "border", "text", "heading", "muted", "link", "visited"];
const RADIUS_KEYS = ["controls", "panels", "code"];

const DEFAULTS = {
  font: "",
  radius: { controls: 8, panels: 10, code: 6 },
  dark: {
    background: "#1e1f22", surface: "#2a2b2f", selection: "#3a3c42", border: "#34363b",
    text: "#d4d5d8", heading: "#eeeff1", muted: "#9b9da3", link: "#8ab4f8", visited: "#c58af9",
  },
  light: {
    background: "#f6f6f7", surface: "#ebebed", selection: "#d9dadd", border: "#dddee1",
    text: "#2b2c30", heading: "#16171a", muted: "#5d5f66", link: "#1a5fd0", visited: "#7b3fc4",
  },
};

// Throws on anything a page could abuse: values end up inside CSS.
function validateConfig(input) {
  if (typeof input !== "object" || input === null) throw new Error("The config must be a JSON object.");
  const font = input.font ?? DEFAULTS.font;
  if (typeof font !== "string" || font.length > 100 || !/^[\p{L}\p{N} ._-]*$/u.test(font)) {
    throw new Error("font: use a font name made of letters, numbers, spaces, dots, dashes or underscores.");
  }
  const radius = {};
  for (const k of RADIUS_KEYS) {
    const v = input.radius?.[k] ?? DEFAULTS.radius[k];
    if (!Number.isInteger(v) || v < 0 || v > 32) throw new Error(`radius.${k}: use a whole number from 0 to 32.`);
    radius[k] = v;
  }
  const out = { font: font.trim(), radius };
  for (const scheme of ["dark", "light"]) {
    out[scheme] = {};
    for (const k of COLOR_KEYS) {
      const v = input[scheme]?.[k] ?? DEFAULTS[scheme][k];
      if (typeof v !== "string" || !/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`${scheme}.${k}: use a color like #1e1f22.`);
      out[scheme][k] = v.toLowerCase();
    }
  }
  return out;
}

function themeVars(colors) {
  return COLOR_KEYS.map((k) => `--rt-${k}: ${colors[k]};`).join(" ");
}

// The variables and font rule for a validated config; retint.css uses the variables.
function configCss(c) {
  const radii = RADIUS_KEYS.map((k) => `--rt-radius-${k}: ${c.radius[k]}px;`).join(" ");
  let css = `:root { ${themeVars(c.dark)} ${radii} color-scheme: dark !important; }\n`
    + `@media (prefers-color-scheme: light) { :root { ${themeVars(c.light)} color-scheme: light !important; } }\n`;
  if (c.font) {
    // icon fonts are spared so their glyphs keep working
    css += `*:not(:is([class*="icon" i], [class*="symbol" i], [class*="glyph" i], [class*="fa-"], .fa, .fas, .far, .fab, .material-icons, i:empty)) `
      + `{ font-family: "${c.font}", monospace, sans-serif !important; }\n`;
  }
  return css;
}

// Strip leading "www." when at least two labels remain, so www.youtube.com -> youtube.com.
function normalizeHost(host) {
  const h = typeof host === "string" ? host.trim().toLowerCase().replace(/\.+$/, "") : "";
  if (!h || /[\s/*]/.test(h) || h.startsWith(".") || h.includes("..")) return "";
  return h.replace(/^www\.(?=[^.]+\.)/, "");
}

function hostOf(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? normalizeHost(u.hostname) : "";
  } catch { return ""; }
}

// Accepts a domain ("github.com", "*.github.com") or URL ("https://github.com/foo").
function parseSiteInput(input) {
  const s = typeof input === "string" ? input.trim().replace(/^\*\./, "") : "";
  if (!s) return "";
  return hostOf(s.includes("://") ? s : `https://${s}`);
}

// True when host is the same site as entry or a subdomain of it.
function hostMatches(host, entry) {
  return Boolean(host && entry) && (host === entry || host.endsWith(`.${entry}`));
}

function matchingOffHost(host, off) {
  const target = normalizeHost(host);
  if (!target || !Array.isArray(off)) return "";
  for (const raw of off) {
    const entry = normalizeHost(raw);
    if (hostMatches(target, entry)) return entry;
  }
  return "";
}
