// Injects the theme on every page except the hosts in storage.local "off".
// The toolbar button adds or removes the current host and reloads the tab.
let registered;
let queue = Promise.resolve();

const hostOf = (url) => {
  try { return new URL(url).hostname; } catch { return ""; }
};

const getOff = async () => (await browser.storage.local.get("off")).off || [];

async function loadConfig() {
  const { config } = await browser.storage.local.get("config");
  try { return validateConfig(config ?? {}); } catch { return validateConfig({}); }
}

async function doRegister() {
  const [off, config] = await Promise.all([getOff(), loadConfig()]);
  await registered?.unregister();
  registered = await browser.contentScripts.register({
    matches: ["<all_urls>"],
    // Firefox rejects an empty excludeMatches
    ...(off.length && { excludeMatches: off.map((h) => `*://${h}/*`) }),
    css: [{ code: configCss(config) }, { file: "retint.css" }],
    js: [{ file: "content.js" }],
    allFrames: true,
    matchAboutBlank: true,
    runAt: "document_start",
  });
}

// one registration at a time, so a click and a settings change can't race
const register = () => (queue = queue.then(doRegister, doRegister));

async function showState(tab) {
  const isOff = (await getOff()).includes(hostOf(tab.url));
  browser.browserAction.setBadgeText({ tabId: tab.id, text: isOff ? "off" : "" });
  browser.browserAction.setTitle({ tabId: tab.id, title: `Retint: ${isOff ? "off" : "on"} for this site` });
}

browser.browserAction.onClicked.addListener(async (tab) => {
  const host = hostOf(tab.url);
  if (!host) return;
  const off = await getOff();
  const next = off.includes(host) ? off.filter((h) => h !== host) : [...off, host];
  await browser.storage.local.set({ off: next });
  await register();
  browser.tabs.reload(tab.id);
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.config) register();
});

browser.tabs.onUpdated.addListener((id, info, tab) => {
  if (info.status === "loading") showState(tab);
});

browser.browserAction.setBadgeBackgroundColor({ color: "#3a3c42" });
register();
