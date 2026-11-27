// Registers the theme on every page except the hosts in storage.local "off".
// The toolbar button adds or removes the current host and reloads the tab.
// Runs as a Chromium service worker and a Firefox event page.
const ID = "retint";

const hostOf = (url) => {
  try { return new URL(url).hostname; } catch { return ""; }
};

const getOff = async () => (await chrome.storage.local.get("off")).off || [];

async function doRegister() {
  const off = await getOff();
  await chrome.scripting.unregisterContentScripts({ ids: [ID] }).catch(() => {});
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

// one registration at a time, so two quick clicks can't race
let queue = Promise.resolve();
const register = () => (queue = queue.then(doRegister, doRegister));

// Registrations outlive the worker, so only register on install, on a
// browser start that lost them, and when the site list changes.
chrome.runtime.onInstalled.addListener(() => register());
chrome.runtime.onStartup.addListener(async () => {
  if (!(await chrome.scripting.getRegisteredContentScripts({ ids: [ID] })).length) register();
});

async function showState(tab) {
  const isOff = (await getOff()).includes(hostOf(tab.url));
  chrome.action.setBadgeText({ tabId: tab.id, text: isOff ? "off" : "" });
  chrome.action.setTitle({ tabId: tab.id, title: `Retint: ${isOff ? "off" : "on"} for this site` });
}

chrome.action.onClicked.addListener(async (tab) => {
  const host = hostOf(tab.url);
  if (!host) return;
  const off = await getOff();
  const next = off.includes(host) ? off.filter((h) => h !== host) : [...off, host];
  await chrome.storage.local.set({ off: next });
  await register();
  chrome.tabs.reload(tab.id);
});

chrome.tabs.onUpdated.addListener((id, info, tab) => {
  if (info.status === "loading") showState(tab);
});

chrome.action.setBadgeBackgroundColor({ color: "#3a3c42" });
