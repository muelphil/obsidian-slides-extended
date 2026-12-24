# Command line

`cli.js` presents decks without Obsidian. It needs [Node](https://nodejs.org) 22 or newer, and is in the plugin's folder once the plugin has run. Call it from your vault:

```powershell
node .obsidian/plugins/slides-plus/cli.js serve "Talk.md" --open
node .obsidian/plugins/slides-plus/cli.js check "Talk.md"
node .obsidian/plugins/slides-plus/cli.js build "Talk.md" --out export
```

| Command | Effect |
| --- | --- |
| `serve [deck]` | Show a deck, and reload it when files change |
| `check <decks…>` | List problems with slide and file. Fails on errors, for scripts |
| `build <decks…>` | Write folders that work offline |

| Option | Meaning |
| --- | --- |
| `--root <folder>` | Where links are looked up. The default is the vault around the deck, or this folder |
| `--config <file>` | Settings as JSON. The default is the plugin's `data.json` |
| `--themes`, `--components <folder>` | Folders inside the root |
| `--port <number>`, `--open` | For `serve`: the port, and whether to open a browser |
| `--out <folder>` | For `build`: where to |
| `--shared` | For `build`: all decks in one folder as `<deck>.html`, with one copy of the libraries |
| `--json` | For `check`: the result as JSON |

The decks on these pages are built with `build --shared`.
