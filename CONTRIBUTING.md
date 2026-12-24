# Contributing

## Set up

You need Node 22 or newer and [pnpm](https://pnpm.io).

```bash
git clone --recurse-submodules https://github.com/muelphil/obsidian-slides-plus.git
cd obsidian-slides-plus
pnpm install
cd reveal-dist && pnpm install && node esbuild.config.mjs production && cd ..
pnpm build
```

The browser part, `reveal-dist`, is built first, because the plugin packs it into `main.js`. Build it again after changing it.

| Command | Effect |
| --- | --- |
| `pnpm dev` | Build on every change, into `build` or `$OUTDIR` |
| `pnpm test` | Unit tests. `pnpm jest test/core` runs some of them |
| `pnpm fix` | Format and sort imports |
| `pnpm eslint` | Obsidian's rules for plugins |
| `pnpm build` | Check, build, test |

To try it in Obsidian, set `OUTDIR` to `.obsidian/plugins/slides-plus` in a test vault and run `pnpm dev`. The [Hot Reload](https://github.com/pjeby/hot-reload) plugin then loads each change.

Without Obsidian: `node build/cli.js serve "Feature Tour/Feature Tour.md" --root examples --components Components --open`

## Where things are

| Folder | Contents |
| --- | --- |
| `src/core` | Compiler: commands, values, components, themes, references. Knows nothing about Obsidian |
| `src/obsidian` | Processors that turn Obsidian's Markdown into Markdown for reveal.js |
| `src/reveal` | Server, page and export |
| `src/editor`, `src/settings` | Suggestions, previews and links in the editor, settings |
| `src/platform` | Access to files and settings, shared by the plugin and the command line |
| `src/cli` | Command line |
| `reveal-dist` | Submodule with everything that runs in the browser: reveal.js, its plugins, styles and the page template |
| `components`, `extensions`, `builtin-themes`, `skills` | Shipped with the plugin as they are |
| `examples` | Example deck, also used on the website |
| `docs` | Website |

`packFiles.mjs` packs the browser part and the shipped folders into `main.js`. On its first start, a new version unpacks them into the plugin's folder (`src/slidesPlus-Files.ts`). Nothing is downloaded.

## How a deck becomes a presentation

1. **Compiler** (`src/core/compile.ts`): resolves includes, splits the deck, renders values, components, templates and references. Reports problems with slide and file.
2. **Processors** (`src/obsidian/markdownProcessor.ts`), in this order:
   1. Templates in the old notation, at most ten rounds: `MultipleFileProcessor`, `TemplateProcessor`
   2. Slides: `SkipSlideProcessor`, `DebugViewProcessor`, `AutoClosingProcessor`, `DefaultBackgroundProcessor`
   3. Content: `LatexProcessor`, `EmojiProcessor`, `IconsProcessor`, `FormatProcessor`, `BlockProcessor`, `FootNoteProcessor`, `ExcalidrawProcessor`, `MediaProcessor`, `InternalLinkProcessor`, `ReferenceProcessor`, `FragmentProcessor`, `DropProcessor`, `GridProcessor`, `CommentProcessor`, `ChartProcessor`
3. **Browser**: reveal.js turns the Markdown into slides.

The order of the processors matters. For example, `LatexProcessor` runs before `MediaProcessor`, so that brackets in formulas are not read as links.

## Adding something

Try them in this order:

1. **A component**: a note in `components`. No code needed.
2. **An extension** in `src/core/extensions`, for behavior that users may turn off
3. **The compiler**, for new commands and values
4. **A processor**, for Markdown that Obsidian has and slides do not. Implement `Processor`, and add it to `MarkdownProcessor` at the right place.
5. **The browser part**, for what happens during a presentation. New files must be listed in `reveal-dist/esbuild.config.mjs`.

Add a test in `test`, a slide in the example deck, and a line in the documentation. Look at snapshots before you update them with `pnpm jest -u`.

## Documentation

```bash
cd docs
pnpm install
pnpm dev
```

Build the plugin first. A code block with the language `slides` shows a live deck above its source. It can use the notes in `examples` and `docs/vault`. `pnpm build` fails if such a deck has a problem.

## Pull requests

- One change per pull request, with the reason for it.
- `pnpm fix`, `pnpm eslint` and `pnpm build` pass.
- The submodule has its own branch, `slides-plus-reveal-dist`. Open a separate pull request for changes there.

## Release

```bash
npm version minor
git push --follow-tags
```

`npm version` updates `package.json`, `manifest.json` and `versions.json`, and makes a tag. The tag starts a workflow that builds the plugin and drafts a release. Write the notes and publish it. Add the changes to `CHANGELOG.md` before.
