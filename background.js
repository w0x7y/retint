// Registers the theme on every page when enabled, except hosts in storage.local "off".
// Starts disabled on a fresh install; popup.js and options.js toggle it via messages.
// Runs as a Chromium service worker and a Firefox event page.
if (typeof hostOf === "undefined" && typeof importScripts === "function") importScripts("theme.js");
const ID = "retint";

const isIp = (h) => /^(\d+\.){3}\d+$/.test(h) || h.startsWith("[");
const excludePattern = (h) => (isIp(h) ? `*://${h}/*` : `*://*.${h}/*`);
const normalizeOff = (off) => [...new Set((Array.isArray(off) ? off : []).map(normalizeHost).filter(Boolean))];

const getState = async () => {
  const { enabled = false, off = [] } = await chrome.storage.local.get(["enabled", "off"]);
  return { enabled: Boolean(enabled), off: normalizeOff(off) };
};

async function doRegister() {
  const { enabled, off } = await getState();
  await chrome.scripting.unregisterContentScripts({ ids: [ID] }).catch(() => {});
  if (!enabled) return;
  await chrome.scripting.registerContentScripts([{
    id: ID,
    matches: ["<all_urls>"],
    // Firefox rejects an empty excludeMatches
    ...(off.length && { excludeMatches: off.map(excludePattern) }),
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
  const siteOff = Boolean(matchingOffHost(host, off));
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
  return tabs;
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
    const host = normalizeHost(msg.host);
    if (!host) return getState();
    const { off } = await getState();
    const removing = off.filter((h) => hostMatches(host, h));
    if (msg.removeOnly && !removing.length) return getState();
    if (msg.addOnly && removing.length) return getState();
    const next = removing.length
      ? off.filter((h) => !hostMatches(host, h))
      : [...off.filter((h) => !hostMatches(h, host)), host];
    await chrome.storage.local.set({ off: next });
    await register();
    const tabs = await refreshBadges();
    if (msg.reloadTabId != null || msg.reloadSite) {
      const scopes = removing.length ? removing : [host];
      const reloaded = new Set();
      for (const tab of tabs) {
        if (tab.id == null) continue;
        if (tab.id === msg.reloadTabId || scopes.some((s) => hostMatches(hostOf(tab.url), s))) {
          reloaded.add(tab.id);
          Promise.resolve(chrome.tabs.reload(tab.id)).catch(() => {});
        }
      }
      if (msg.reloadTabId != null && !reloaded.has(msg.reloadTabId)) {
        Promise.resolve(chrome.tabs.reload(msg.reloadTabId)).catch(() => {});
      }
    }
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
