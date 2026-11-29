# Retint

An extension that lets you recolor every website and change its properties. It works in Firefox and Chromium-based browsers (Chrome, Edge, Brave, Vivaldi).

![Wikipedia before (left) and with the Rime preset (right)](screenshots/1-before-after.png)

| | |
|---|---|
| ![YouTube with the Rime preset](screenshots/2-youtube.png) | ![GitHub with the Rime preset](screenshots/3-github.png) |
| ![DuckDuckGo in light mode](screenshots/4-duckduckgo-light.png) | ![The settings page](screenshots/5-settings.png) |

## Install

Retint isn't on the browser stores yet. Download the latest `retint-<version>.zip` (or `.xpi` for Firefox) from [Releases](../../releases), or build it from source (see [Develop](#develop)).

### Chromium browsers (Chrome, Edge, Brave, Vivaldi)

1. Unzip `retint-<version>.zip` into a permanent folder. Keep that folder on disk, because the browser reads the extension from it.
2. Open the extensions page (`chrome://extensions`, `edge://extensions`, `brave://extensions`, or `vivaldi://extensions`).
3. Turn on **Developer mode** in the corner of the page.
4. Click **Load unpacked** and select the unzipped folder that contains `manifest.json`.
5. Pin Retint to your toolbar so you can open its popup and settings easily.

### Firefox and Firefox forks

Standard release Firefox from Mozilla ignores the unsigned add-on setting, so permanent installation requires Firefox Developer Edition, Firefox Nightly, an unbranded or distro build (such as Gentoo's), or a fork like LibreWolf, Floorp, or Waterfox. If you're on standard Firefox and only want to test it, skip to [Temporary install](#temporary-install-standard-firefox).

1. Disable add-on signature enforcement:
   - Open `about:config` in the address bar and accept the warning.
   - Search for `xpinstall.signatures.required` and toggle it to `false`.
2. **If `about:config` shows `false` but the browser still rejects the add-on** (this happens on macOS and on Linux, including Gentoo), set the preference manually in `user.js`:
   1. Open `about:profiles` (or `about:support`) and find the **Root Directory** (or **Profile Directory**) for your active profile.
   2. Open or create a file named `user.js` inside that profile directory.
   3. Add this line and save:
      ```js
      user_pref("xpinstall.signatures.required", false);
      ```
   4. Quit the browser completely and reopen it so it loads `user.js`.
3. Install the extension:
   - Open `about:addons`.
   - Click the gear icon, choose **Install Add-on From File...**, and select the downloaded `.xpi` or `.zip` file.
   - Confirm the permissions prompt.

### Temporary install (standard Firefox)

1. Unzip `retint-<version>.zip` (or clone this repository).
2. Open `about:debugging`, click **This Firefox**, then click **Load Temporary Add-on...**.
3. Select `manifest.json`. The extension stays loaded until you close Firefox.

## Use it

Retint starts **disabled** after install so it won't recolor every website before you've configured a theme.

- **Toolbar popup:** click the Retint icon in the toolbar to disable or enable Retint for the current site (every page and subdomain on that site, reloading all open tabs for it), turn it off or on globally, or open **Settings**. An "off" badge appears on the icon when Retint is disabled globally or for the current site.
- **Settings:** opens with a quick walkthrough at the top for building your own theme, plus how to import the ready-made Rime preset. Pick a font, corner sizes, and nine colors each for dark and light mode, with live previews of both, and view or remove excluded sites at the bottom. Changes save right away and reach open tabs without a reload once Retint is enabled.
- **Import and export:** a theme is a JSON file you can share or keep in your dotfiles. [`presets/rime.json`](presets/rime.json) is the [Rime](https://w0x7y.dev/rime/) colorscheme with Maple Mono NF, and the Rime repo has [a config for every Rime variant](https://github.com/w0x7y/rime/tree/main/general/retint). Download any Rime JSON file and click **Import** in Settings to load it.

## How it works

A small script marks the elements that paint their own background, and the stylesheet gives those your page or surface color. Transparent layers stay transparent, so the overlays sites put on thumbnails, avatars and video don't cover them. Saturated brand colors, such as buttons and badges, keep their color. Gray fade gradients (the "show more" fades and the shadows at the edges of scrolling rows) are removed, because they fade into the site's original background. Text, links and borders take your colors everywhere; images, video, canvas and SVG keep their own.

It's a heuristic, so some sites will still look wrong. Turn Retint off for those from the toolbar popup.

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
node test.mjs      # config, toggles and background detection
npx web-ext run    # try it in a fresh Firefox profile
npx web-ext lint   # the checks addons.mozilla.org runs
npx web-ext build --ignore-files test.mjs presets screenshots store README.md LICENSE .gitignore
```

The same zip works in both browsers. The linter's one warning, that `background.service_worker` is unsupported, is expected: Chromium runs the service worker and Firefox runs `background.scripts`.

## License

MIT. See [LICENSE](LICENSE).
