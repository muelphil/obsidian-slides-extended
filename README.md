# Slides++

Write presentations in Markdown and see them next to your note in [Obsidian](https://obsidian.md).

[**Documentation**](https://muelphil.github.io/obsidian-slides-plus/) · [**Example deck**](https://muelphil.github.io/obsidian-slides-plus/tour/) · [Themes](https://muelphil.github.io/obsidian-slides-plus/extend/themes) · [Changelog](CHANGELOG.md)

![Slides from the example deck](imgs/slides.png)

- **Your notes on slides**: callouts, embeds, math, code, tables, charts and Mermaid diagrams
- **Layouts without HTML**: columns, quadrants, and boxes that you draw on the slide
- **Values and logic**: the date, the current section, your own data, loops and conditions
- **Citations and footnotes** from the paper notes in your vault
- **Tools for presenting**: speaker view, whiteboard, slide menu, laser pointer, your phone as a remote, and [extensions](https://muelphil.github.io/obsidian-slides-plus/extend/extensions) of your own
- **Themes in a folder**, with two built in, [your company's from a PowerPoint file](https://muelphil.github.io/obsidian-slides-plus/extend/themes#from-a-powerpoint-file), and components of your own
- **Export** to a folder that works offline, or to PDF
- **Command line** to present, check and build decks without Obsidian
- **[Skills for AI agents](https://muelphil.github.io/obsidian-slides-plus/extend/skills)**: [write a deck](skills/create-slides/SKILL.md), or [make a theme from a PowerPoint file](skills/pptx-to-theme/SKILL.md)

## Install

Slides++ runs on the desktop. It is not in Obsidian's plugin directory yet.

- **With [BRAT](https://github.com/TfTHacker/obsidian42-brat)**: run *BRAT: Add a beta plugin* and enter `muelphil/obsidian-slides-plus`.
- **By hand**: put `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/muelphil/obsidian-slides-plus/releases/latest) into `.obsidian/plugins/slides-plus` in your vault, and turn the plugin on.

It takes over the settings of Slides Extended, and [opens its decks](https://muelphil.github.io/obsidian-slides-plus/guide/migration).

## A first deck

```markdown
---
theme: meridian
title: Field report
author: John Doe
---

---

### Yields rose in the North

<!--columns widths="3fr 2fr"-->
<!--slot left-->
- Sampled 51 plots
- Compared two years
<!--slot right class=card-->
**+12%** growth
<!--slotend-->
<!--columns-end-->
```

Run the command **Show slide preview**. The [example deck](examples/Feature%20Tour/Feature%20Tour.md) shows everything else.

## What the plugin accesses

- **A local web server.** The preview runs on `http://localhost:3000`, which only your computer can reach. It can read the files in your vault. You can change the port and the host in the settings.
- **The internet**, only if a deck asks for it:
  - `mathEngine: mathjax` loads fonts from `cdn.jsdelivr.net`. The default, KaTeX, does not.
  - The reveal.js themes `beige`, `blood`, `league`, `moon`, `night`, `simple`, `sky` and `solarized` load fonts from Google. The built-in themes `meridian` and `meridian-dark` do not.
  - Images, videos, websites, styles and scripts that a deck names by their address.
- **Files outside of the vault**, only images and notes that a deck names with a `file://` address, and the folder you export to.
- **Your own scripts.** Extensions in your extensions folder run with full access, like a plugin. They are off until you turn them on.

There is no telemetry, no account, and nothing to pay. The plugin does not update itself.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report problems in the [issues](https://github.com/muelphil/obsidian-slides-plus/issues).

## Credits

Slides++ builds on [Slides Extended](https://github.com/ebullient/obsidian-slides-extended) by Erin Schnabel, which continues [Advanced Slides](https://github.com/MSzturc/obsidian-advanced-slides) by Matthäus Szturc. Thank you both.

Presentations run on [reveal.js](https://revealjs.com). [MIT license](LICENSE).
