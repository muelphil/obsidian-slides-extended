# Getting started

Slides++ turns a Markdown note into a presentation. It runs in Obsidian on the desktop, and on the [command line](/reference/cli) without Obsidian.

## Install

::: tip Not in the plugin directory yet
Until then, use one of the two ways below.
:::

**With [BRAT](https://github.com/TfTHacker/obsidian42-brat):** run *BRAT: Add a beta plugin* from the command palette and enter `muelphil/obsidian-slides-plus`.

**By hand:** download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/muelphil/obsidian-slides-plus/releases/latest) into `.obsidian/plugins/slides-plus` in your vault. Then turn on **Slides++** in **Settings → Community plugins**.

## Your first deck

Create a note. Three dashes on a line of their own start the next slide:

```slides
---
theme: meridian
title: Field report
author: Ada Example
---

---

### What we did

- Sampled 51 plots
- Compared the yields

---

### What comes next

Repeat it in **June**.
```

Run the command **Show slide preview**, or click the slides icon on the left. The preview follows your note while you write.

The first slide is empty here, because the theme fills it with the title and author from the properties at the top.

## While you write

- Type `<!--` to get suggestions for commands, components, templates and their arguments.
- Hold <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> and click a command to open the template, component or note behind it.
- Values such as `{{ calendar.date }}` show their result, except where the cursor is.

## Next

- [Slides](/guide/slides): titles, templates, notes
- [Layout](/guide/layout): columns, quadrants, free placement
- [Themes](/extend/themes): change how it looks
