# Retint

An extension that lets you recolor every website and change its properties. It works in Firefox and Chromium-based browsers (Chrome, Edge, Brave, Vivaldi).

![Wikipedia before (left) and with the Rime preset (right)](screenshots/1-before-after.png)

| | |
|---|---|
| ![YouTube with the Rime preset](screenshots/2-youtube.png) | ![GitHub with the Rime preset](screenshots/3-github.png) |
| ![DuckDuckGo in light mode](screenshots/4-duckduckgo-light.png) | ![The settings page](screenshots/5-settings.png) |

## Install

Retint isn't on the browser stores yet. Until it is, download `retint-<version>.zip` from the [releases](../../releases) or build it yourself (see [Develop](#develop)).

**Chromium browsers:** unzip it, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the unzipped folder.

**Firefox:** an unsigned build only installs where `xpinstall.signatures.required` can be set to `false` in `about:config` (Firefox Developer Edition, Nightly, LibreWolf). Then open `about:addons`, click the gear menu, choose **Install Add-on From File** and pick the zip.

## Use it

- **Toolbar button:** turns Retint off or back on for the current site and reloads the tab. An "off" badge shows when it's off.
- **Settings:** a font, corner sizes, and nine colors each for dark and light mode, with a live preview of both. Open them from the extension's **Options** (Chromium: right-click the toolbar button) or **Preferences** (Firefox: `about:addons` → Retint). Changes save right away and reach open tabs without a reload.
- **Import and Export:** a theme is a JSON file you can share or keep in your dotfiles. [`presets/rime.json`](presets/rime.json) is the [Rime](https://w0x7y.dev/rime/) colorscheme with Maple Mono NF, and the Rime repo has [a config for every Rime variant](https://github.com/w0x7y/rime/tree/main/general/retint).

## How it works

A small script marks the elements that paint their own background, and the stylesheet gives those your page or surface color. Transparent layers stay transparent, so the overlays sites put on thumbnails, avatars and video don't cover them. Saturated brand colors, such as buttons and badges, keep their color. Gray fade gradients (the "show more" fades and the shadows at the edges of scrolling rows) are removed, because they fade into the site's original background. Text, links and borders take your colors everywhere; images, video, canvas and SVG keep their own.

It's a heuristic, so some sites will still look wrong. Turn Retint off for those with the toolbar button.

## Config format

Every key is optional. On import, a key the file leaves out keeps its current value, so a theme can set colors only and leave your font alone.

```json
{
  "font": "Maple Mono NF",
  "radius": { "controls": 8, "panels": 10, "code": 6 },
  "dark":  { "background": "#23272e", "surface": "#2b3038", "selection": "#3a404b", "border": "#333842",
             "text": "#c3ccd9", "heading": "#dce2eb", "muted": "#9aa4b6", "link": "#7aa4e4", "visited": "#bb98d6" },
  "light": { "background": "#eef1f5", "surface": "#e3e7ee", "selection": "#d2d8e2", "border": "#dbe0e8",
             "text": "#363d4a", "heading": "#272d37", "muted": "#566073", "link": "#2e62c0", "visited": "#7650c4" }
}
```

- `font`: an installed font's name. Leave it empty to keep each site's fonts.
- `radius`: corner sizes in pixels, 0 to 32. `controls` are buttons and inputs, `panels` are menus, dialogs and code blocks, `code` is inline code.
- `surface` colors buttons, inputs and code; `selection` is hover and text selection; `muted` is placeholders and secondary text.
- Colors are six-digit hex.

## Develop

```sh
node test.mjs      # config, site toggle and background detection
npx web-ext run    # try it in a fresh Firefox profile
npx web-ext lint   # the checks addons.mozilla.org runs
npx web-ext build --ignore-files test.mjs presets screenshots store README.md LICENSE .gitignore
```

The same zip works in both browsers. The linter's one warning, that `background.service_worker` is unsupported, is expected: Chromium runs the service worker and Firefox runs `background.scripts`.

To load it without installing: in Firefox open `about:debugging` → This Firefox → **Load Temporary Add-on** and pick `manifest.json`; in Chromium use **Load unpacked** on the repository folder.

## License

MIT. See [LICENSE](LICENSE).
