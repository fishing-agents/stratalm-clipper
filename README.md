# StrataLM Clipper

A browser extension that clips the page you are reading, or your selection, into your [StrataLM](https://github.com/fishing-agents)
vault as a Markdown note: title, URL, author and date as properties; StrataLM downloads the note's images afterwards. Chrome,
Edge and other Chromium browsers 141 or later, and Firefox 140 or later.

## Install

Download `stratalm-clipper-chromium-v<version>.zip` or `stratalm-clipper-firefox-v<version>.zip` from the
[releases](https://github.com/fishing-agents/stratalm-clipper/releases) and unzip it.

- **Chrome, Edge, Brave:** open `chrome://extensions`, turn on *Developer mode*, *Load unpacked*, choose the unzipped folder.
- **Firefox:** until the extension is on addons.mozilla.org, open `about:debugging#/runtime/this-firefox`,
  *Load Temporary Add-on…*, choose `manifest.json` in the unzipped folder (it stays until Firefox restarts).

## First use

Open StrataLM with a vault. On Linux, StrataLM has no installer, so the system does not yet know `stratalm://` links: in
StrataLM open *Settings → General → Handle stratalm:// links* once. The browser asks once per site before handing a link to
StrataLM.

- The toolbar button opens the popup, which reads the page's title and selection: edit the title, pick the folder (default
  `Clippings`, remembered), *Article* or *Selection*, then *Clip*.
- Right-click: *Clip page to StrataLM*, or with a selection *Clip selection to StrataLM*.
- `Alt+Shift+S` clips at once (the selection when there is one); change it at `chrome://extensions/shortcuts` or in Firefox's
  *Manage Extension Shortcuts*.

Some Linux clipboards cannot be read by StrataLM; the note then travels inside the link, which holds up to 30,000 characters; a
longer clip is refused with a message.

## Options

- *Folder*: where clips go in the vault (default `Clippings`).
- *Open StrataLM after clipping*: off saves the clip in the background.
- *Vault*: the vault to clip into; empty means the vault open in StrataLM.

## Privacy

Nothing leaves your machine. The extension reads a page only after you open the popup on it or use the menu or the shortcut
(`activeTab`), puts the note on the clipboard and hands it to StrataLM through a `stratalm://` link. It has no host
permissions, makes no network requests and collects no data.

## Contract

The note and the `stratalm://` link are specified in [`CLIP-FORMAT.md`](CLIP-FORMAT.md), with example clips in
[`fixtures/`](fixtures).

## Build

Node 26 and pnpm:

```bash
pnpm install
pnpm build          # dist/chromium/ and dist/firefox/
pnpm test           # unit tests
pnpm exec playwright install chromium   # once
pnpm e2e            # the built extension in Chromium
pnpm release        # dist/stratalm-clipper-{chromium,firefox}-v<version>.zip
```

## License

[MIT](LICENSE). Parts are adapted from [obsidian-clipper](https://github.com/obsidianmd/obsidian-clipper), MIT, and the scripts
bundle defuddle (MIT) and webextension-polyfill (MPL-2.0); see [`THIRD_PARTY.md`](THIRD_PARTY.md). Each build carries the
licences of what it bundles in `THIRD_PARTY_LICENSES.txt`.
