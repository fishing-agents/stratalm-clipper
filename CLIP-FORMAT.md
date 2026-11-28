# StrataLM clip format, version 1

This is the contract between a clipper (this extension, or any program) and [StrataLM](https://github.com/fishing-agents):
how a clipper hands one web clip to the app. `fixtures/` holds examples that the extension's tests reproduce byte for byte and
that StrataLM's tests read.

## 1. The link

A clip is handed over by opening one link, which the operating system passes to StrataLM (and starts it when it is closed):

```
stratalm://new?file=<file>[&clipboard]&content=<content>[&silent=true][&vault=<vault>]
```

Parameters come in this order; every value is percent-encoded with JavaScript's `encodeURIComponent` (UTF-8).

| Parameter | Required | Meaning |
| --- | --- | --- |
| `file` | yes | The note's path in the vault, without `.md`, folders separated by `/` (encoded as `%2F`). The extension writes `<folder>/<title>` with each part cleaned by obsidian-clipper's `sanitizeFileName` (each part cut to at most 240 UTF-8 bytes on whole code points). |
| `clipboard` | no, no value | The note is on the system clipboard as plain text. |
| `content` | yes | The whole note, or (only with `clipboard`) the fallback message below. |
| `silent` | no | `true`: save without bringing StrataLM forward. |
| `vault` | no | The folder name of the vault the clip is for; StrataLM refuses the clip when another vault is open. Absent: the open vault. |

**The `content` rule.** With `clipboard`, `content` is the whole note when the whole link stays under 30,000 characters, else the
message `The clip was too long to send without the clipboard: see StrataLM's help for clipping on Linux`. Without a writable
clipboard, `clipboard` is left out and `content` is the whole note; a clipper must refuse a note whose link would reach 30,000
characters, showing that same message, rather than cut it.

## 2. The note

UTF-8 Markdown with YAML frontmatter. The keys, in this order:

| Key | Type | When |
| --- | --- | --- |
| `title` | string | always |
| `kind` | `text` | always |
| `source` | `url` | always |
| `refs` | list of one string: the page URL without its fragment | always |
| `author` | string | when known |
| `published` | string, RFC 3339 | when known |
| `clipped` | string, RFC 3339 in UTC (`Z`) | always |
| `clip` | `article` (the page's main content) or `selection` (what the user selected) | always |
| `clip-format` | the number `1` | always |

Strings are written as YAML double-quoted scalars; a reader must accept any valid YAML for them. The frontmatter is followed by
a blank line, `# <title>`, a blank line and the clip's Markdown; the note ends with one newline. Links and images in the Markdown
are absolute URLs; images stay remote (`![alt](https://…)`).

## 3. What StrataLM does with a clip

- **Which text is the note:** with `clipboard`, the clipboard's text when it is a clip (frontmatter with `source: url` and one URL
  in `refs`), else `content` when that is a clip, else `content` is shown as the error. Without `clipboard`, `content`.
- **Checks:** `clip-format` must be the number 1 (a greater one is refused with *Update StrataLM to save this clip*); `title` a
  string; `refs` one http(s) URL; `clip` `article` or `selection`. Unknown keys are kept.
- **Saving:** `clip-format` is removed; the note gets the vault's `id` and `lang` as any import does and is written at
  `<file>.md`, numbered ` (2)`, ` (3)`… on a clash, never over a file; folders are created; a path outside the vault is refused.
- **Duplicates:** an `article` clip whose URL is already the ref of a note is not written again; that note opens (silent: a
  message). A `selection` clip is always written.
- **Afterwards:** the note joins learning as an import; its `http(s)` images are downloaded into the vault and their links
  rewritten; an image that cannot be downloaded stays a link.
- **Trust:** a link can only add a new note to the open vault; it never overwrites, opens, deletes or runs anything.
- Any other action than `new`, or a missing `file`, shows *StrataLM cannot open this link*.

## 4. Versions

A change that an older StrataLM would read wrongly raises `clip-format`. Version 1 is this document.

## 5. Fixtures

- `fixtures/clips/article.md`: an article with author, published date, an image and a link (its page URL had the fragment
  `#why-it-matters`, removed in `refs`).
- `fixtures/clips/selection.md`: a selection, without author or date.
- `fixtures/clips/unicode.md`: a Chinese title and body; `published` keeps its `+08:00` offset.
- `fixtures/links.txt`: one link per line, each after a `#` comment saying what it shows: the clipboard with the fallback
  message, `content` with the whole note, `silent`, `vault`.
