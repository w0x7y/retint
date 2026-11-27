// node test.mjs: checks config validation and the toolbar toggle with a mocked browser API.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const store = {};
const regs = [];
const reloads = [];
let onClick;
const ctx = vm.createContext({
  URL,
  browser: {
    storage: {
      local: { get: async (k) => ({ [k]: store[k] }), set: async (o) => Object.assign(store, o) },
      onChanged: { addListener() {} },
    },
    contentScripts: {
      register: async (o) => {
        const r = { o, live: true, unregister: async () => { r.live = false; } };
        regs.push(r);
        return r;
      },
    },
    browserAction: { onClicked: { addListener: (f) => (onClick = f) }, setBadgeText() {}, setTitle() {}, setBadgeBackgroundColor() {} },
    tabs: { onUpdated: { addListener() {} }, reload: (id) => reloads.push(id) },
  },
});
vm.runInContext(read("theme.js") + read("background.js"), ctx);
const { validateConfig, configCss, DEFAULTS } = vm.runInContext("({ validateConfig, configCss, DEFAULTS })", ctx);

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

// Toggle: off-list drives excludeMatches, one live registration, ignores non-web tabs
await new Promise((r) => setTimeout(r, 10));
assert.equal(regs.at(-1).o.excludeMatches, undefined);
await onClick({ id: 1, url: "https://www.youtube.com/watch?v=x" });
assert.deepEqual([...store.off], ["www.youtube.com"]);
assert.deepEqual([...regs.at(-1).o.excludeMatches], ["*://www.youtube.com/*"]);
assert.equal(regs.filter((r) => r.live).length, 1);
await onClick({ id: 1, url: "https://www.youtube.com/" });
assert.deepEqual([...store.off], []);
await onClick({ id: 2, url: "about:blank" });
assert.deepEqual([...reloads], [1, 1]);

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

// A saved config reaches the injected CSS
store.config = rime;
await vm.runInContext("register()", ctx);
assert.match(regs.at(-1).o.css[0].code, /#23272e/);
console.log("ok");
