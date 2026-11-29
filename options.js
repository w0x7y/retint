const COLOR_LABELS = {
  background: "Background", surface: "Buttons and inputs", selection: "Hover", border: "Borders",
  text: "Text", heading: "Headings", muted: "Muted text", link: "Links", visited: "Visited links",
};
const RADIUS_LABELS = { controls: "Buttons", panels: "Menus", code: "Code" };

const $ = (sel) => document.querySelector(sel);
const statusEl = $("#status");

function say(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Build the form fields from the config keys
for (const k of RADIUS_KEYS) {
  $("#radii").append(el("label", { className: "field" },
    el("span", { textContent: RADIUS_LABELS[k] }),
    el("input", { type: "number", id: `radius-${k}`, min: 0, max: 32, step: 1 })));
}
for (const k of COLOR_KEYS) {
  $("#colors").append(el("span", { textContent: COLOR_LABELS[k] }), ...["dark", "light"].map((s) =>
    el("label", { className: "swatch" },
      el("input", { type: "color", id: `${s}-${k}` }),
      el("span", { className: "sr", textContent: `${s} ${COLOR_LABELS[k]}` }),
      el("output", { id: `${s}-${k}-hex` }))));
}
for (const s of ["dark", "light"]) {
  const pane = $(`#pane-${s}`);
  pane.append($("#pane").content.cloneNode(true));
  pane.querySelector(".name").textContent = s === "dark" ? "Dark" : "Light";
}

function readForm() {
  const c = { font: $("#font").value, radius: {}, dark: {}, light: {} };
  for (const k of RADIUS_KEYS) c.radius[k] = Number($(`#radius-${k}`).value);
  for (const s of ["dark", "light"]) for (const k of COLOR_KEYS) c[s][k] = $(`#${s}-${k}`).value;
  return c;
}

// The page itself wears the config, plus one pane per scheme
function render(c) {
  $("#live").textContent = configCss(c);
  for (const s of ["dark", "light"]) {
    $(`#pane-${s}`).style.cssText = themeVars(c[s]) + ` color-scheme: ${s};`;
    for (const k of COLOR_KEYS) $(`#${s}-${k}-hex`).value = c[s][k];
  }
}

function fillForm(c) {
  $("#font").value = c.font;
  for (const k of RADIUS_KEYS) $(`#radius-${k}`).value = c.radius[k];
  for (const s of ["dark", "light"]) for (const k of COLOR_KEYS) $(`#${s}-${k}`).value = c[s][k];
  render(c);
}

async function save(raw, message) {
  try {
    const config = validateConfig(raw);
    await chrome.storage.local.set({ config });
    fillForm(config);
    say(message);
  } catch (e) {
    say(e.message, true);
  }
}

$("#form").addEventListener("input", () => {
  try { render(validateConfig(readForm())); } catch { /* shown on change */ }
});
$("#form").addEventListener("change", () => save(readForm(), "Saved"));
$("#form").addEventListener("submit", (e) => e.preventDefault());

$("#import").addEventListener("click", () => $("#file").click());
$("#file").addEventListener("change", async () => {
  const file = $("#file").files[0];
  $("#file").value = "";
  if (!file) return;
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { return say(`${file.name} isn't valid JSON`, true); }
  try { validateConfig(raw); } catch (e) { return say(e.message, true); }
  // keys the file leaves out keep their current values, so a colors-only theme keeps your font
  const now = readForm();
  save({
    ...now, ...raw,
    radius: { ...now.radius, ...raw.radius },
    dark: { ...now.dark, ...raw.dark },
    light: { ...now.light, ...raw.light },
  }, `Imported ${file.name}`);
});

$("#export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(validateConfig(readForm()), null, 2) + "\n"], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "retint-config.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  say("Exported");
});

$("#reset").addEventListener("click", () => {
  if (confirm("Reset to the defaults?")) {
    save(DEFAULTS, "Reset");
  }
});

$("#enable").addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "setEnabled", enabled: true });
  if (res?.enabled) {
    $("#off-banner").hidden = true;
    say("Retint is on. Reload open tabs to apply your theme.");
  }
});

let currentOff = [];

function renderOff(raw) {
  const sites = [...new Set((Array.isArray(raw) ? raw : []).map(normalizeHost).filter(Boolean))].sort();
  currentOff = sites;
  const list = $("#off-list");
  list.replaceChildren(...sites.map((site) => {
    const btn = el("button", { type: "button", textContent: "Remove", ariaLabel: `Remove ${site}` });
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const res = await chrome.runtime.sendMessage({ type: "toggleSite", host: site, removeOnly: true, reloadSite: true });
      if (res?.error) {
        btn.disabled = false;
        say(res.error, true);
      } else if (res) {
        renderOff(res.off);
        say(`Removed ${site}`);
      }
    });
    return el("li", {}, el("code", { textContent: site }), btn);
  }));
  list.hidden = sites.length === 0;
  $("#off-empty").hidden = sites.length > 0;
}

$("#add-site").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#site-input");
  const host = parseSiteInput(input.value);
  if (!host) return say("Enter a domain like github.com.", true);
  const existing = matchingOffHost(host, currentOff);
  if (existing) {
    input.value = "";
    return say(`${existing} is already excluded`);
  }
  const res = await chrome.runtime.sendMessage({ type: "toggleSite", host, addOnly: true, reloadSite: true });
  if (res?.error) return say(res.error, true);
  input.value = "";
  if (res) renderOff(res.off);
  say(`Excluded ${host}`);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.enabled) $("#off-banner").hidden = Boolean(changes.enabled.newValue);
  if (changes.off) renderOff(changes.off.newValue);
});

chrome.storage.local.get(["config", "enabled", "off"]).then(({ config, enabled = false, off = [] }) => {
  try { fillForm(validateConfig(config ?? {})); } catch { fillForm(validateConfig({})); }
  $("#off-banner").hidden = Boolean(enabled);
  renderOff(off);
});
