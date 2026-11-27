# Retint

A Firefox extension that recolors every website with your own palette, font and rounded corners. It follows your system's light and dark mode, and the toolbar button turns it off for the site you're on.

A small script marks the elements that paint their own background, and the stylesheet gives those your page or surface color. Pure white and near-black boxes get the page color, and other grays get the surface color. Transparent layers stay transparent, so the overlays sites put on thumbnails, avatars and video don't cover them, and saturated brand colors such as buttons and badges keep their color. Text, links and borders get your colors everywhere. Images, video, canvas (like map tiles) and SVG keep their own colors. If a site still looks wrong, click the button and Retint stays off for that site.

## Use it

- **Toolbar button:** turns Retint off or back on for the current site and reloads the tab. An "off" badge shows when it's off.
- **Settings** (about:addons → Retint → Preferences): pick a font, corner sizes, and nine colors for dark mode and nine for light mode. The page previews both modes as you edit. Changes save right away and show up in a tab after you reload it.
- **Import / Export:** a config is a JSON file, so you can share a theme or keep it in your dotfiles. `presets/rime.json` is the [Rime](https://w0x7y.dev/rime/) theme with Maple Mono NF.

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
- `surface` colors buttons, inputs and code; `selection` is hover and text selection; `muted` is placeholders.
- Colors must be six-digit hex.

## Develop

```sh
node test.mjs                       # config, site toggle and background detection
npx web-ext run                     # try it in a fresh Firefox profile
npx web-ext lint                    # the checks addons.mozilla.org runs
npx web-ext build --ignore-files test.mjs presets README.md LICENSE .gitignore
```

To load it by hand, open `about:debugging`, choose This Firefox, then Load Temporary Add-on, and pick `manifest.json`.

## License

MIT. See [LICENSE](LICENSE).
