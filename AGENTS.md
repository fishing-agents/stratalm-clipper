# Agent instructions

## Commits

Every commit follows [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/), kept short:

```
type(scope): summary

Why, in at most three lines wrapped at 72 columns. Leave the body out
when the subject says it all.

BREAKING CHANGE: what breaks and how to adapt (only when it does)
```

- **Subject**: at most 72 characters, ideally under 50. `type(scope): ` then an imperative, lower-case summary without a trailing period
  ("add", not "added" or "adds").
- **Type**: `feat` (a user-visible feature), `fix` (a bug fix), `docs`, `refactor` (no behaviour change), `test`, `perf`,
  `build`, `ci`, `chore`. A breaking change adds `!` after the type or scope and a `BREAKING CHANGE:` footer.
- **Scope**: the area touched, e.g. `format`, `note`, `link`, `extract`, `popup`, `background`, `options`, `e2e`, `release`; omit it
  when the change spans the extension.
- **Body**: at most three short lines saying why; none when the subject says everything. Never the diff line by line.
- One logical change per commit. Write the message with `git commit -F <file>` (or `-m <subject> -m <body>`) so the body is a
  real body.

## Gates

Before every commit: `pnpm typecheck && pnpm test && pnpm build`; a change to extraction, the background, the popup or the
build also runs `pnpm e2e` (once: `pnpm exec playwright install chromium`). `pnpm release` builds both release zips into
`dist/`; a pushed `v*` tag matching `package.json`'s version publishes them.

## The clip format

`CLIP-FORMAT.md` is the public contract with StrataLM, which tests against copies of `fixtures/`. A change to the note, the link
or the fixtures updates `CLIP-FORMAT.md` and the fixtures in the same commit; a change an older StrataLM would read wrongly raises
`clip-format` (and `CLIP_FORMAT` in `src/lib/note.ts`).

## Borrowed code

Code taken from obsidian-clipper keeps a comment naming its source file and is listed in `THIRD_PARTY.md`.
