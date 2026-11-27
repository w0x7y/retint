# Retint

A Firefox extension that recolors every website with your own palette, font and rounded corners. It follows your system's light and dark mode, and one click turns it off for the site you're on.

![Wikipedia before (left) and with the Rime preset (right)](screenshots/1-before-after.png)

| | |
|---|---|
| ![YouTube with the Rime preset](screenshots/2-youtube.png) | ![GitHub with the Rime preset](screenshots/3-github.png) |
| ![DuckDuckGo in light mode](screenshots/4-duckduckgo-light.png) | ![The settings page](screenshots/5-settings.png) |

## Install

Retint isn't on addons.mozilla.org yet. Until it is:

1. Download `retint-<version>.zip` from the [releases](../../releases), or build it yourself (see [Develop](#develop)).
2. Firefox only installs signed add-ons, so for an unsigned build set `xpinstall.signatures.required` to `false` in `about:config`. This works in Firefox Developer Edition, Nightly and LibreWolf; regular Firefox ignores it.
3. Open `about:addons`, click the gear menu, choose **Install Add-on From File** and pick the zip.

## Use it

- **Toolbar button:** turns Retint off or back on for the current site and reloads the tab. An "off" badge shows when it's off.
- **Settings** (`about:addons` → Retint → Preferences): a font, corner sizes, and nine colors each for dark and light mode, with a live preview of both. Changes save right away and show up in a tab after you reload it.
- **Import and Export:** a theme is a JSON file you can share or keep in your dotfiles. [`presets/rime.json`](presets/rime.json) is the [Rime](https://w0x7y.dev/rime/) colorscheme with Maple Mono NF.

## How it works

A small script marks the elements that paint their own background, and the stylesheet gives those your page or surface color. Transparent layers stay transparent, so the overlays sites put on thumbnails, avatars and video don't cover them. Saturated brand colors, such as buttons and badges, keep their color. Gray fade gradients (the "show more" fades and the shadows at the edges of scrolling rows) are removed, because they fade into the site's original background. Text, links and borders take your colors everywhere; images, video, canvas and SVG keep their own.

It's a heuristic, so some sites will still look wrong. Turn Retint off for those with the toolbar button.

## Config format

Every key is optional; a missing key keeps its default.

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
npx web-ext build --ignore-files test.mjs presets screenshots README.md LICENSE .gitignore
```

To load it without installing, open `about:debugging`, choose This Firefox, then Load Temporary Add-on, and pick `manifest.json`.

## License

MIT. See [LICENSE](LICENSE).
