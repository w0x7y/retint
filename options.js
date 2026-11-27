const COLOR_LABELS = {
  background: "Page background", surface: "Buttons, inputs and code", selection: "Hover and selection",
  border: "Borders", text: "Text", heading: "Headings", muted: "Placeholder and secondary text",
  link: "Links", visited: "Visited links",
};
const RADIUS_LABELS = { controls: "Buttons and inputs", panels: "Menus, dialogs and code blocks", code: "Inline code" };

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
    await browser.storage.local.set({ config });
    fillForm(config);
    say(message);
  } catch (e) {
    say(e.message, true);
  }
}

$("#form").addEventListener("input", () => {
  try { render(validateConfig(readForm())); } catch { /* shown on change */ }
});
$("#form").addEventListener("change", () => save(readForm(), "Saved. Reload a tab to see it there."));
$("#form").addEventListener("submit", (e) => e.preventDefault());

$("#import").addEventListener("click", () => $("#file").click());
$("#file").addEventListener("change", async () => {
  const file = $("#file").files[0];
  $("#file").value = "";
  if (!file) return;
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { return say(`${file.name} isn't valid JSON.`, true); }
  save(raw, `Imported ${file.name}.`);
});

$("#export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(validateConfig(readForm()), null, 2) + "\n"], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "retint-config.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  say("Exported retint-config.json.");
});

$("#reset").addEventListener("click", () => {
  if (confirm("Replace your colors, font and corners with the defaults? Export first if you want to keep them.")) {
    save(DEFAULTS, "Reset to the defaults.");
  }
});

browser.storage.local.get("config").then(({ config }) => {
  try { fillForm(validateConfig(config ?? {})); } catch { fillForm(validateConfig({})); }
});
