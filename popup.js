const $ = (sel) => document.querySelector(sel);

const hostOf = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.hostname : "";
  } catch { return ""; }
};

let activeTab = null;
let host = "";

function render({ enabled, off }) {
  const siteOff = Boolean(host && off.includes(host));
  const pill = $("#pill");
  if (!enabled) {
    pill.textContent = "Off";
    pill.classList.remove("on");
  } else if (siteOff) {
    pill.textContent = "Off on site";
    pill.classList.remove("on");
  } else {
    pill.textContent = "On";
    pill.classList.add("on");
  }

  $("#hint").hidden = enabled;
  $("#settings").classList.toggle("primary", !enabled);

  $("#global").checked = enabled;
  $("#global-sub").textContent = enabled ? "Active on all sites" : "Off everywhere";

  const canToggleSite = Boolean(enabled && host);
  $("#site").disabled = !canToggleSite;
  $("#site").checked = Boolean(canToggleSite && !siteOff);
  $("#site-row").classList.toggle("disabled", !canToggleSite);
  $("#site-host").textContent = host || "Not available on this page";
}

function setBusy(busy) {
  $("#global").disabled = busy;
  if (busy) $("#site").disabled = true;
}

$("#global").addEventListener("change", async () => {
  const next = $("#global").checked;
  setBusy(true);
  try {
    const state = await chrome.runtime.sendMessage({
      type: "setEnabled",
      enabled: next,
      reloadTabId: host ? activeTab?.id : undefined,
    });
    if (state && !state.error) render(state);
  } finally {
    $("#global").disabled = false;
  }
});

$("#site").addEventListener("change", async () => {
  if (!host) return;
  setBusy(true);
  try {
    const state = await chrome.runtime.sendMessage({
      type: "toggleSite",
      host,
      reloadTabId: activeTab?.id,
    });
    if (state && !state.error) render(state);
  } finally {
    $("#global").disabled = false;
  }
});

$("#settings").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
  window.close();
});

Promise.all([
  chrome.storage.local.get(["config", "enabled", "off"]),
  chrome.tabs.query({ active: true, currentWindow: true }),
]).then(([{ config, enabled = false, off = [] }, [tab]]) => {
  let valid;
  try { valid = validateConfig(config ?? {}); } catch { valid = validateConfig({}); }
  $("#live").textContent = configCss(valid);
  activeTab = tab ?? null;
  host = hostOf(activeTab?.url);
  render({ enabled: Boolean(enabled), off });
});
