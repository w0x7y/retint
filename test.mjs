// node test.mjs: checks config validation, global/site toggles (with a mocked
// chrome.* API) and the background classifier.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const store = {};
const live = new Map(); // registered content scripts by id
const reloads = [];
const badges = { global: "", tabs: new Map() };
const tabs = [
  { id: 1, url: "https://www.youtube.com/watch?v=x" },
  { id: 2, url: "about:blank" },
  { id: 3, url: "https://github.com/" },
  { id: 4, url: "https://github.com/w0x7y/retint" },
  { id: 5, url: "https://docs.github.com/en/get-started" },
];
const on = {};
const event = (name) => ({ addListener: (f) => (on[name] = f) });
const ctx = vm.createContext({
  URL,
  chrome: {
    storage: {
      local: {
        get: async (k) => {
          const keys = Array.isArray(k) ? k : [k];
          return Object.fromEntries(keys.map((key) => [key, store[key]]));
        },
        set: async (o) => Object.assign(store, o),
      },
      onChanged: event("storage"),
    },
    scripting: {
      registerContentScripts: async ([s]) => {
        if (live.has(s.id)) throw new Error(`Duplicate script ID '${s.id}'`);
        live.set(s.id, s);
      },
      unregisterContentScripts: async ({ ids }) => {
        if (!ids.every((id) => live.has(id))) throw new Error("Nonexistent script ID");
        ids.forEach((id) => live.delete(id));
      },
      getRegisteredContentScripts: async ({ ids }) => ids.filter((id) => live.has(id)).map((id) => live.get(id)),
    },
    runtime: {
      onInstalled: event("installed"),
      onStartup: event("startup"),
      onMessage: event("message"),
    },
    action: {
      setBadgeText({ tabId, text }) {
        if (tabId == null) badges.global = text;
        else badges.tabs.set(tabId, text);
      },
      setTitle() {},
      setBadgeBackgroundColor() {},
    },
    tabs: {
      onUpdated: event("updated"),
      query: async () => tabs,
      reload: (id) => reloads.push(id),
    },
  },
});
vm.runInContext(read("theme.js") + read("background.js"), ctx);
const { validateConfig, configCss, DEFAULTS, hostOf, normalizeHost, parseSiteInput, hostMatches, matchingOffHost } = vm.runInContext(
  "({ validateConfig, configCss, DEFAULTS, hostOf, normalizeHost, parseSiteInput, hostMatches, matchingOffHost })",
  ctx,
);
const send = (msg) => new Promise((resolve) => {
  const asyncReply = on.message(msg, {}, resolve);
  if (!asyncReply) resolve(null);
});

// Config: defaults fill gaps, the Rime preset passes, anything that could inject CSS throws
assert.equal(JSON.stringify(validateConfig({})), JSON.stringify(DEFAULTS));
const rime = validateConfig(JSON.parse(read("presets/rime.json")));
assert.match(configCss(rime), /--rt-background: #23272e;/);
assert.match(configCss(rime), /font-family: "Maple Mono NF"/);
assert.doesNotMatch(configCss(DEFAULTS), /font-family/);
assert.throws(() => validateConfig({ font: 'x"; } body { display: none' }), /font/);
assert.throws(() => validateConfig({ dark: { link: "red; }" } }), /dark\.link/);
assert.throws(() => validateConfig({ radius: { panels: 99 } }), /radius\.panels/);
assert.throws(() => validateConfig(null), /JSON object/);

// hostOf & matching: only http/https tabs get a normalized host
assert.equal(hostOf("https://www.youtube.com/watch?v=x"), "youtube.com");
assert.equal(hostOf("https://github.com/w0x7y/retint"), "github.com");
assert.equal(hostOf("https://docs.github.com/en"), "docs.github.com");
assert.equal(hostOf("https://www.com/"), "www.com");
assert.equal(hostOf("http://localhost:3000/app"), "localhost");
assert.equal(hostOf("http://127.0.0.1:8080/"), "127.0.0.1");
assert.equal(hostOf("chrome://extensions"), "");
assert.equal(hostOf("moz-extension://abc/options.html"), "");
assert.equal(hostOf("about:blank"), "");
assert.equal(normalizeHost("  GitHub.COM. "), "github.com");
assert.equal(normalizeHost("bad/host"), "");
assert.equal(normalizeHost(".github.com"), "");
assert.equal(parseSiteInput("github.com"), "github.com");
assert.equal(parseSiteInput("https://www.youtube.com/watch?v=x"), "youtube.com");
assert.equal(parseSiteInput("*.github.com/*"), "github.com");
assert.equal(parseSiteInput("127.0.0.1:8080"), "127.0.0.1");
assert.equal(parseSiteInput("chrome://extensions"), "");
assert.equal(parseSiteInput("not a domain"), "");
assert.equal(hostMatches("docs.github.com", "github.com"), true);
assert.equal(hostMatches("notgithub.com", "github.com"), false);
assert.equal(matchingOffHost("m.youtube.com", ["www.youtube.com"]), "youtube.com");

// Fresh install starts disabled globally with no script registered
await on.installed({ reason: "install" });
assert.equal(live.has("retint"), false);
assert.equal(badges.global, "off");
assert.equal(badges.tabs.get(1), "off");
await on.startup(); // stays disabled on startup
assert.equal(live.has("retint"), false);

// Global enable registers once and reloads the active web tab
let state = await send({ type: "setEnabled", enabled: true, reloadTabId: 1 });
assert.equal(state.enabled, true);
assert.equal(live.get("retint").excludeMatches, undefined);
assert.deepEqual([...live.get("retint").js], ["theme.js", "content.js"]);
assert.equal(badges.global, "");
assert.equal(badges.tabs.get(1), "");
await on.startup(); // already registered: must not register twice

// Site toggle drives wildcard excludeMatches, updates badges and reloads all tabs on that site
reloads.length = 0;
state = await send({ type: "toggleSite", host: "github.com", reloadTabId: 3 });
assert.deepEqual([...state.off], ["github.com"]);
assert.deepEqual([...live.get("retint").excludeMatches], ["*://*.github.com/*"]);
assert.equal(badges.tabs.get(1), "");
assert.equal(badges.tabs.get(3), "off");
assert.equal(badges.tabs.get(4), "off");
assert.equal(badges.tabs.get(5), "off");
assert.deepEqual([...reloads], [3, 4, 5]);

// Turning back on from a subdomain removes the parent entry and reloads all matching tabs
reloads.length = 0;
state = await send({ type: "toggleSite", host: "docs.github.com", reloadTabId: 5 });
assert.deepEqual([...state.off], []);
assert.equal(live.get("retint").excludeMatches, undefined);
assert.equal(badges.tabs.get(3), "");
assert.equal(badges.tabs.get(4), "");
assert.equal(badges.tabs.get(5), "");
assert.deepEqual([...reloads], [3, 4, 5]);

// Turning off a parent domain subsumes narrower subdomain entries; IPs avoid invalid *. wildcards
await send({ type: "toggleSite", host: "docs.github.com" });
state = await send({ type: "toggleSite", host: "github.com" });
assert.deepEqual([...state.off], ["github.com"]);
state = await send({ type: "toggleSite", host: "127.0.0.1" });
assert.deepEqual([...live.get("retint").excludeMatches], ["*://*.github.com/*", "*://127.0.0.1/*"]);
// Removing from Settings (removeOnly + reloadSite) reloads matching tabs and is idempotent
reloads.length = 0;
state = await send({ type: "toggleSite", host: "github.com", removeOnly: true, reloadSite: true });
assert.deepEqual([...state.off], ["127.0.0.1"]);
assert.deepEqual([...reloads], [3, 4, 5]);
state = await send({ type: "toggleSite", host: "github.com", removeOnly: true, reloadSite: true });
assert.deepEqual([...state.off], ["127.0.0.1"]);
assert.deepEqual([...reloads], [3, 4, 5]);
// Adding from Settings (addOnly + reloadSite) reloads matching tabs and is idempotent
reloads.length = 0;
state = await send({ type: "toggleSite", host: "github.com", addOnly: true, reloadSite: true });
assert.deepEqual([...state.off], ["127.0.0.1", "github.com"]);
assert.deepEqual([...reloads], [3, 4, 5]);
state = await send({ type: "toggleSite", host: "docs.github.com", addOnly: true, reloadSite: true });
assert.deepEqual([...state.off], ["127.0.0.1", "github.com"]);
assert.deepEqual([...reloads], [3, 4, 5]);
await send({ type: "toggleSite", host: "github.com" });
await send({ type: "toggleSite", host: "127.0.0.1" });

// Legacy www.* entries normalize cleanly and match the whole site
reloads.length = 0;
state = await send({ type: "toggleSite", host: "www.youtube.com", reloadTabId: 1 });
assert.deepEqual([...state.off], ["youtube.com"]);
assert.deepEqual([...live.get("retint").excludeMatches], ["*://*.youtube.com/*"]);
assert.equal(badges.tabs.get(1), "off");
assert.deepEqual([...reloads], [1]);

// Global disable unregisters the script and sets the off badge without losing off-sites
state = await send({ type: "setEnabled", enabled: false, reloadTabId: 1 });
assert.equal(state.enabled, false);
assert.deepEqual([...state.off], ["youtube.com"]);
assert.equal(live.has("retint"), false);
assert.equal(badges.global, "off");
assert.deepEqual([...reloads], [1, 1]);

// Browser start restores registration when enabled
await send({ type: "setEnabled", enabled: true });
live.clear();
await on.startup();
assert.ok(live.has("retint"));

// Upgrading from an older version (no stored enabled key) preserves enabled state
delete store.enabled;
live.clear();
await on.installed({ reason: "update" });
assert.equal(store.enabled, true);
assert.ok(live.has("retint"));

// Background classification: only opaque, non-brand, non-icon backgrounds get recolored
vm.runInContext(read("content.js"), ctx);
const bgKind = vm.runInContext("bgKind", ctx);
assert.equal(bgKind("rgba(0, 0, 0, 0)", "none"), null);
assert.equal(bgKind("rgba(0, 0, 0, 0.1)", "none"), null);
assert.equal(bgKind("rgb(255, 255, 255)", "none"), "page");
assert.equal(bgKind("rgb(15, 15, 15)", "none"), "page");
assert.equal(bgKind("rgb(246, 248, 250)", "none"), "surface");
assert.equal(bgKind("rgb(39, 39, 39)", "none"), "surface");
assert.equal(bgKind("rgb(255, 0, 0)", "none"), null);
assert.equal(bgKind("rgb(96, 96, 96)", 'url("icon.svg")'), null);
assert.equal(bgKind("oklch(0.5 0.1 200)", "none"), "surface");
const isFade = vm.runInContext("isFade", ctx);
assert.equal(isFade("linear-gradient(rgba(31, 31, 31, 0), rgb(31, 31, 31))"), true);
assert.equal(isFade("linear-gradient(to right, rgb(255, 255, 255) 50%, rgba(255, 255, 255, 0))"), true);
assert.equal(isFade("linear-gradient(90deg, rgb(66, 133, 244), rgb(234, 67, 53))"), false);
assert.equal(isFade('url("a.png"), linear-gradient(rgb(0, 0, 0), rgb(0, 0, 0))'), false);
assert.equal(isFade("none"), false);

console.log("ok");
