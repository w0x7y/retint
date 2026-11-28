// Registers the theme on every page when enabled, except hosts in storage.local "off".
// Starts disabled on a fresh install; popup.js and options.js toggle it via messages.
// Runs as a Chromium service worker and a Firefox event page.
const ID = "retint";

const hostOf = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.hostname : "";
  } catch { return ""; }
};

const getState = async () => {
  const { enabled = false, off = [] } = await chrome.storage.local.get(["enabled", "off"]);
  return { enabled: Boolean(enabled), off };
};

async function doRegister() {
  const { enabled, off } = await getState();
  await chrome.scripting.unregisterContentScripts({ ids: [ID] }).catch(() => {});
  if (!enabled) return;
  await chrome.scripting.registerContentScripts([{
    id: ID,
    matches: ["<all_urls>"],
    // Firefox rejects an empty excludeMatches
    ...(off.length && { excludeMatches: off.map((h) => `*://${h}/*`) }),
    css: ["retint.css"],
    js: ["theme.js", "content.js"],
    allFrames: true,
    runAt: "document_start",
  }]);
}

// one registration at a time, so rapid toggles can't race
let queue = Promise.resolve();
const register = () => (queue = queue.then(doRegister, doRegister));

function showState(tab, enabled, off) {
  if (tab.id == null) return;
  const host = hostOf(tab.url);
  const siteOff = Boolean(host && off.includes(host));
  const isOff = !enabled || siteOff;
  chrome.action.setBadgeText({ tabId: tab.id, text: isOff ? "off" : "" });
  const title = !enabled ? "Retint: off" : `Retint: ${siteOff ? "off" : "on"} for this site`;
  chrome.action.setTitle({ tabId: tab.id, title });
}

async function refreshBadges() {
  const { enabled, off } = await getState();
  chrome.action.setBadgeText({ text: enabled ? "" : "off" });
  chrome.action.setTitle({ title: enabled ? "Retint" : "Retint: off" });
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) showState(tab, enabled, off);
}

// Registrations outlive the worker, so only register on install, on a
// browser start that lost them, and when enabled or the site list changes.
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details?.reason === "update") {
    const { enabled } = await chrome.storage.local.get("enabled");
    if (enabled === undefined) await chrome.storage.local.set({ enabled: true });
  }
  await register();
  await refreshBadges();
});

chrome.runtime.onStartup.addListener(async () => {
  const { enabled } = await getState();
  const hasScript = (await chrome.scripting.getRegisteredContentScripts({ ids: [ID] })).length > 0;
  if (enabled !== hasScript) await register();
  await refreshBadges();
});

async function handleMessage(msg) {
  if (msg?.type === "setEnabled") {
    await chrome.storage.local.set({ enabled: Boolean(msg.enabled) });
    await register();
    await refreshBadges();
    if (msg.reloadTabId != null) chrome.tabs.reload(msg.reloadTabId);
    return getState();
  }
  if (msg?.type === "toggleSite") {
    const host = typeof msg.host === "string" ? msg.host.trim() : "";
    if (!host) return getState();
    const { off } = await getState();
    const next = off.includes(host) ? off.filter((h) => h !== host) : [...off, host];
    await chrome.storage.local.set({ off: next });
    await register();
    await refreshBadges();
    if (msg.reloadTabId != null) chrome.tabs.reload(msg.reloadTabId);
    return getState();
  }
  return null;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "setEnabled" && msg?.type !== "toggleSite") return false;
  handleMessage(msg).then(sendResponse, (e) => sendResponse({ error: e.message }));
  return true;
});

chrome.tabs.onUpdated.addListener(async (id, info, tab) => {
  if (info.status !== "loading") return;
  const { enabled, off } = await getState();
  showState(tab, enabled, off);
});

chrome.action.setBadgeBackgroundColor({ color: "#3a3c42" });
