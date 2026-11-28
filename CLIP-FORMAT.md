# StrataLM clip format, version 1

This is the contract between a clipper (this extension, or any program) and [StrataLM](https://github.com/fishing-agents):
how a clipper hands one web clip to the app. `fixtures/` holds examples that the extension's tests reproduce byte for byte and
that StrataLM's tests read.

## 1. The link

A clip is handed over by opening one link, which the operating system passes to StrataLM (and starts it when it is closed):

```
stratalm://new?file=<file>&clipped=<clipped>[&clipboard]&content=<content>[&silent=true][&vault=<vault>]
```

A clipper writes the parameters in this order; a reader takes them in any order and ignores parameters it does not know. Every
value is percent-encoded with JavaScript's `encodeURIComponent` (UTF-8).

| Parameter | Required | Meaning |
| --- | --- | --- |
| `file` | yes | The note's path in the vault, without `.md`, segments separated by `/` (encoded as `%2F`). It must follow the rule in §3, *The `file` rule*. |
| `clipped` | yes | The note's `clipped` value, exactly as in its frontmatter. |
| `clipboard` | no | The note is on the system clipboard as plain text. It counts when present, with or without a value. |
| `content` | yes | The whole note, or (only with `clipboard`) the fallback message below. |
| `silent` | no | Only the value `true` counts: save without bringing StrataLM forward. Any other value is the same as leaving it out. |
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
| `refs` | list of one string: the page URL without its fragment, user name and password | always |
| `author` | string | when known |
| `published` | string, RFC 3339 | when known |
| `clipped` | string, RFC 3339 in UTC (`Z`) | always |
| `clip` | `article` (the page's main content) or `selection` (what the user selected) | always |
| `clip-format` | the number `1` | always |

Strings are written as YAML double-quoted scalars; a reader must accept any valid YAML for them. `title` and `author` are one
line: each run of white space, line breaks included, becomes one space. The frontmatter is followed by a blank line,
`# <title>`, a blank line and the clip's Markdown, without leading blank lines or trailing white space; lines end with LF and the
note ends with one newline. Links and images in the Markdown are absolute URLs; images stay remote (`![alt](https://…)`).
`published` is an RFC 3339 date-time or a date alone (`2026-11-20`), kept as the page gives it, time zone included; a clipper
leaves it out when the page's date is in any other form.

## 3. What StrataLM does with a clip

- **Which text is the note:** `content` when it is a clip (frontmatter with `source: url` and one URL in `refs`). Otherwise,
  with `clipboard`, the clipboard's text when it is a clip whose `clipped` equals the link's `clipped`, so a stale clip left on
  the clipboard is never saved. Otherwise nothing is saved: a `content` that is the fallback message (§1) is shown as the
  message, any other `content` shows *StrataLM cannot open this link* (never the page's words).
- **Checks:** `clip-format` of the chosen text must be the number 1 (a greater one is refused with *Update StrataLM to save
  this clip*); `title` a string; `source` `url`; `refs` one http(s) URL; `clipped` a string; `clip` `article` or
  `selection`; every value flat (a string, number, boolean, null or a list of them), else the clip is refused with *<key> is
  not a flat property*.
- **Saving:** `clip-format` is removed, and so is every frontmatter key StrataLM knows (the clip keys above excepted) and
  every key that is a whole number, so a clip cannot set them: a kept key is one StrataLM does not know and is not a whole
  number. The note gets the vault's `id` and `lang` as any import does and is written at `<file>.md`, numbered ` (2)`,
  ` (3)`… on a clash, never over a file; folders are created.
- **The `file` rule:** `file` has no control character (U+0000–U+001F, U+007F); each `/`-separated segment, taken in
  Unicode NFC and trimmed, is not empty, contains none of `/ \ : * ? " < > | # ^ [ ]` and does not start with `.`; no folder
  segment (any segment but the last) is `node_modules` or ends in `.tmp` in any case; when there are folders, the first,
  taken in Unicode NFKC without its trailing dots and spaces and in any case, is not `decks`, `reviews`, `marks`, `learning`,
  `media`, `threads` or `Prompts` (so `Decks/x`, `Prompts./x` and `Prompts /x` are refused); and the note's folder is not
  inside a Hugo site of the vault. So an absolute path and a `..` segment break it. A `file` that breaks the rule is refused
  with *StrataLM cannot save a clip at <file>*, and nothing is written.
- **How this extension makes `file`:** for the folder setting's segments and the title alike, it removes control characters,
  takes NFC, replaces each of `/ \ : * ? " < > | # ^ [ ]` with a space, folds white space to one space, removes leading white
  space and dots, cuts to at most 224 UTF-8 bytes on whole code points (StrataLM writes through a temporary name 21 bytes
  longer than `<name>`), removes trailing dots and white space, then appends `_` to a Windows device name (`CON`, `PRN`,
  `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, in any case, before any extension: `CON_`, `lpt9_.txt`), and writes `Untitled`
  when no visible character is left. A folder segment `node_modules` or ending in `.tmp` (any case), or a first folder that
  the rule above reads as a data folder or `Prompts`, gets a trailing `_`. The result follows the rule on every operating
  system; the Hugo-site refusal depends on the vault.
- **Duplicates:** an `article` clip whose URL is already the ref of a note is not written again; that note opens (silent: a
  message). A `selection` clip is always written.
- **Afterwards:** the note joins learning as an import; its `http(s)` images are downloaded into the vault and their links
  rewritten; an image that cannot be downloaded stays a link.
- **Trust:** a link can only add a new note to the open vault; it never overwrites, opens, deletes or runs anything.
- Any other action than `new`, or a missing or empty `file` or `clipped`, shows *StrataLM cannot open this link*.

## 4. Versions

A change that an older StrataLM would read wrongly raises `clip-format`; a change it handles as it is (a new flat frontmatter
key, which it keeps unless §3 drops it, or a new optional link parameter, which it ignores) keeps the version. Version 1 is
this document.

## 5. Fixtures

- `fixtures/clips/article.md`: an article with author, published date, an image and a link (its page URL had the fragment
  `#why-it-matters`, removed in `refs`).
- `fixtures/clips/selection.md`: a selection, without author or date.
- `fixtures/clips/unicode.md`: a Chinese title and body; `published` keeps its `+08:00` offset.
- `fixtures/links.txt`: one link per line, each after a `#` comment saying what it shows: the clipboard with the fallback
  message, `content` with the whole note, `silent`, `vault`.
