# Store listing text

Copy these into the store forms. The Edge text never mentions Chrome; Microsoft rejects listings that do.

## Name

Retint

## Summary

Used as the Mozilla summary (250 characters max) and the Edge short description.

> An extension that lets you recolor every website and change its properties.

## Description

Used for both stores. Edge needs at least 250 characters.

> Retint recolors every website with your own palette. Pick background, text and link colors for dark mode and for light mode, and Retint switches between them with your system's appearance. You can also set one font for every site and round the corners of buttons, menus and code blocks.
>
> - Turn it off for any site with one click on the toolbar button.
> - Settings preview both modes as you edit and reach open tabs right away.
> - Themes are JSON files you can import, export and share.
> - Images, video and brand colors keep their look; only backgrounds, text and borders change.
>
> Retint collects no data and makes no network requests. It's open source under the MIT license: https://github.com/w0x7y/retint

## Categories

- Mozilla: Appearance
- Edge: Productivity

## Search terms and tags

Edge allows up to seven search terms; Mozilla tags can reuse the same list.

recolor, theme, dark mode, custom colors, font, customization, website colors

## Notes for reviewers

> Retint needs access to all sites because it restyles whatever page the user visits. It makes no network requests and collects no data; settings stay in extension storage. Nothing is minified or bundled.
>
> To test: open any site and it takes the default palette. Click the toolbar button to turn Retint off for that site; click again to turn it back on. Open the extension's options to change colors, or click Import and pick presets/rime.json from the source repository.

## Permission reasons

- `storage`: saves the settings and the list of sites Retint is turned off for.
- `scripting`: registers the stylesheet and script that recolor pages.
- Access to all sites: Retint restyles every site the user visits.

## Images

- Icon: `icons/128.png` (Mozilla takes it from the package)
- Edge logo: `store/logo-300.png`
- Promo tile (Edge, optional): `store/promo-tile-440x280.png`
- Screenshots, 1280×800: everything in `screenshots/`
