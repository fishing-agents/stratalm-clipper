# Third-party code

The extension's scripts bundle two npm packages. `THIRD_PARTY_LICENSES.txt`, which `pnpm build` writes into each build from
esbuild's metafile, holds the licence text, version and source of each and of every package they depend on (defuddle's
full bundle carries some of its dependencies, among them turndown, temml, mathml-to-latex and @xmldom/xmldom, all MIT). The
build fails when a bundled package is not listed here or has no licence file.

## defuddle

Source: <https://github.com/kepano/defuddle>, MIT, Copyright (c) 2025 Steph Ango (@kepano). Bundled as `defuddle/full` in
`content.js`; extracts the page's main content and converts it to Markdown.

## webextension-polyfill

Source: <https://github.com/mozilla/webextension-polyfill>, Mozilla Public License 2.0
(<https://mozilla.org/MPL/2.0/>), unmodified. Bundled in every script; its source form is at the link above.

## obsidian-clipper

Source: <https://github.com/obsidianmd/obsidian-clipper>, ported from commit 34cfba8. Adapted here:

| Here | From |
| --- | --- |
| `src/lib/file-name.ts` (`sanitizeFileName`) | `src/utils/string-utils.ts` (`sanitizeFileName`) |
| `src/tab.ts` (`openLink`) | `src/utils/obsidian-url.ts` (`openObsidianUrl`) |
| `src/popup.ts` (`copyHere`), `src/content.ts` (`copy`) | `src/utils/clipboard-utils.ts` (`copyToClipboard`) |
| `src/lib/clip.ts` (`clip`), `src/lib/link.ts` (`buildLink`) | `src/utils/obsidian-note-creator.ts` (`saveToObsidian`, `tryClipboardWrite`) |
| `src/content/extract.ts` (`cloneWithContext`) | `src/utils/highlighter.ts` (`serializeRangePreservingAncestors`) |

Departure from upstream: `sanitizeFileName` started from upstream's but now applies one rule on every OS, equal to StrataLM's
note-name rule (see `CLIP-FORMAT.md` §3): it replaces the forbidden characters with a space instead of removing them per
platform, removes leading dots, appends `_` to Windows device names, and cuts the name to at most 224 UTF-8 bytes on whole code
points instead of `slice(0, 245)`, which can split a surrogate pair (making `encodeURIComponent` throw) and exceed 255 bytes.

Departure from upstream: `cloneWithContext` wraps the selection's clone in its ancestors up to the farthest one the Markdown
needs (the outermost `pre`, the nearest `code`; a table when the range spans its rows; a list or `blockquote` when the range
spans its items) instead of up to a given block, and serializes through an inert `<template>`. The content script's `copy`
gives the page's selection, the focus and a text field's own selection back after the fallback, without scrolling, and
returns `false` instead of throwing when the page has no body.

```
MIT License

Copyright (c) 2024 Obsidian

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
