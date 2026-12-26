# Command line

`cli.js` presents decks without Obsidian. It needs [Node](https://nodejs.org) 22 or newer, and is in the plugin's folder once the plugin has run. Call it from your vault:

```powershell
node .obsidian/plugins/slides-plus/cli.js serve "Talk.md" --open
node .obsidian/plugins/slides-plus/cli.js check "Talk.md"
node .obsidian/plugins/slides-plus/cli.js pictures "Talk.md" --out pictures
node .obsidian/plugins/slides-plus/cli.js build "Talk.md" --out export
```

| Command | Effect |
| --- | --- |
| `serve [deck]` | Show a deck, and reload it when files change |
| `check <decks…>` | List problems with slide and file. Fails on errors, for scripts |
| `pictures <deck>` | Save every slide as an image, with overviews of twelve slides each, and list what does not fit. Needs Chrome or Edge |
| `build <decks…>` | Write folders that work offline |
| `install <decks…>` | Get the themes that decks [name by their address on GitHub](/guide/github#use-a-theme-from-github). Needs git |

| Option | Meaning |
| --- | --- |
| `--root <folder>` | Where links are looked up. The default is the vault around the deck, or this folder |
| `--config <file>` | Settings as JSON. The default is the plugin's `data.json` |
| `--themes`, `--components <folder>` | Folders inside the root. `Themes` if there is no setting |
| `--port <number>`, `--open` | For `serve`: the port, and whether to open a browser |
| `--out <folder>` | For `build` and `pictures`: where to |
| `--slides <numbers>` | For `pictures`: only these, such as `3-8` or `1,4-6` |
| `--browser <file>` | For `pictures`: the browser's program, if it is not found |
| `--shared` | For `build`: all decks in one folder as `<deck>.html`, with one copy of the libraries |
| `--site` | For `build`: like `--shared`, with a start page |
| `--json` | For `check`: the result as JSON, with the line of each slide |

The decks on these pages are built with `build --shared`.
