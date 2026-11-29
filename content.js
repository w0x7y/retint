// Marks the elements that paint their own background, so retint.css recolors
// only those. Transparent layers (the ones sites stack over thumbnails, avatars
// and video) stay transparent instead of covering what is under them.
const ATTR = "data-rt-bg";
const FADE = "data-rt-fade"; // the element's own gradient
const PSEUDO_FADE = "data-rt-pseudo-fade"; // "before", "after" or both

// lightness and saturation (0..1) of an "rgb(...)" / "rgba(...)" string
function tone(color) {
  const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), sum = max + min;
  return { a, light: sum / 510, sat: max === min ? 0 : (max - min) / (255 - Math.abs(sum - 255)) };
}
const isBrand = ({ a, light, sat }) => a >= 0.6 && sat > 0.45 && light > 0.15 && light < 0.85;

// "page", "surface" or null (leave the element alone) for a computed style
function bgKind(bg, mask) {
  if (mask && mask !== "none") return null; // icon drawn with background-color + mask
  if (!bg.startsWith("rgb")) return "surface"; // shortcut: oklch() etc. are rare, so they just get the surface color
  const t = tone(bg);
  if (t.a < 0.6) return null; // transparent, or a faint tint over something else
  if (isBrand(t)) return null; // brand colors and badges keep their color
  return t.light > 0.985 || t.light < 0.08 ? "page" : "surface";
}

// A gray-only gradient (a "show more" fade, a scroll-edge shadow) fades into the
// site's own background color, which shows as a dark or white smear on ours.
function isFade(image) {
  if (!image.includes("gradient") || image.includes("url(")) return false;
  return !(image.match(/rgba?\([^)]*\)/g) || []).some((c) => isBrand(tone(c)));
}

function mark(elements) {
  // three passes so the browser recalculates styles once, not per element
  for (const el of elements) {
    el.removeAttribute(ATTR);
    el.removeAttribute(FADE);
  }
  const found = elements.map((el) => {
    const s = getComputedStyle(el);
    return [bgKind(s.backgroundColor, s.maskImage), isFade(s.backgroundImage)];
  });
  elements.forEach((el, i) => {
    const [kind, fade] = found[i];
    if (kind) el.setAttribute(ATTR, kind);
    if (fade) el.setAttribute(FADE, "");
  });
  for (const el of elements) pseudoQueue.add(el);
  pseudoIdle ||= requestIdleCallback(markPseudo);
}

// Scroll-edge fades usually live on ::before / ::after. Reading those styles
// triples the cost of a scan, so it runs in idle time, a slice at a time.
const pseudoQueue = new Set();
let pseudoIdle = 0;
function markPseudo(deadline) {
  pseudoIdle = 0;
  while (pseudoQueue.size && deadline.timeRemaining() > 2) {
    const batch = [];
    for (const el of pseudoQueue) {
      pseudoQueue.delete(el);
      if (el.isConnected) batch.push(el);
      if (batch.length === 200) break;
    }
    for (const el of batch) el.removeAttribute(PSEUDO_FADE);
    const found = batch.map((el) => ["before", "after"]
      .filter((p) => isFade(getComputedStyle(el, `::${p}`).backgroundImage)).join(" "));
    batch.forEach((el, i) => found[i] && el.setAttribute(PSEUDO_FADE, found[i]));
  }
  if (pseudoQueue.size) pseudoIdle = requestIdleCallback(markPseudo);
}

// at most once per frame; rAF still runs before the paint
let queued = 0;
const markAll = () => {
  queued ||= requestAnimationFrame(() => {
    queued = 0;
    mark([...document.querySelectorAll("body *")]);
  });
};

if (typeof document !== "undefined") {
  // The config's variables and font rule; retint.css applies them.
  // Updates live when the settings page saves.
  const configStyle = document.createElement("style");
  const applyConfig = (raw) => {
    let config;
    try { config = validateConfig(raw ?? {}); } catch { config = validateConfig({}); }
    configStyle.textContent = configCss(config);
  };
  chrome.storage.local.get("config").then(({ config }) => {
    applyConfig(config);
    document.documentElement.append(configStyle);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.config) applyConfig(changes.config.newValue);
  });

  new MutationObserver((mutations) => {
    const todo = new Set();
    for (const m of mutations) {
      if (m.type === "attributes") {
        // a class change on html or body can restyle the whole page (site theme switches)
        if (m.target === document.documentElement || m.target === document.body) return markAll();
        todo.add(m.target);
      } else {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.localName === "style" || n.localName === "link") markAll();
          todo.add(n);
          for (const el of n.querySelectorAll("*")) todo.add(el);
        }
      }
    }
    // runs before the next paint, so new elements never show their original colors
    // html and body always get the page color from retint.css
    mark([...todo].filter((el) => el.isConnected && el !== document.body && el !== document.documentElement));
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });

  // stylesheets that arrive after their elements change backgrounds without a DOM mutation
  document.addEventListener("load", (e) => {
    if (e.target.localName === "link" || e.target.localName === "style") markAll();
  }, true);
  document.addEventListener("DOMContentLoaded", markAll);
  window.addEventListener("load", markAll);
  // Reload a bfcache-restored page if Retint was turned off while it was cached
  window.addEventListener("pageshow", async (e) => {
    if (!e.persisted) return;
    const { enabled = false, off = [] } = await chrome.storage.local.get(["enabled", "off"]);
    if (!enabled || matchingOffHost(location.hostname, off)) location.reload();
  });
}
