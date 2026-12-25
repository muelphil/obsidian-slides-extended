# Getting started

Slides++ turns a Markdown note into a presentation. It runs in Obsidian on the desktop, and on the [command line](/reference/cli) without Obsidian.

## Install

Slides++ is a [plugin for Obsidian](https://github.com/muelphil/obsidian-slides-plus). It is not in the plugin directory yet. Until then, use one of these ways:

**With [BRAT](https://github.com/TfTHacker/obsidian42-brat):** install the plugin BRAT from the directory. Run *BRAT: Add a beta plugin* from the command palette and enter `muelphil/obsidian-slides-plus`.

**By hand:** download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/muelphil/obsidian-slides-plus/releases/latest) into `.obsidian/plugins/slides-plus` in your vault.

Then turn on **Slides++** in **Settings → Community plugins**.

## Your first deck

Create a note. Three dashes on a line of their own start the next slide:

```slides
---
theme: meridian
title: Field report
author: John Doe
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

## Use your own template

Most people have a template from their company or university. A template is called a **theme** here, and it is a folder in your vault.

**Somebody has already made one:** copy its folder into your themes folder, choose that folder in **Settings → Themes → Themes folder**, and write `theme: name` in your deck. [Install a theme](/extend/themes#install-a-theme)

**You have a PowerPoint file:** an AI agent such as Claude Code, Codex or Copilot can make the theme from it.

1. [Copy the skills](/extend/skills#install-them) to where your agent looks for them.
2. Start the agent in the folder of your vault and ask: *Make a Slides++ theme from `Template.pptx`.*
3. Write the theme's name in your deck.

[More about this](/extend/themes#from-a-powerpoint-file)

**You only want other colors:** [extend a built-in theme](/extend/themes#make-your-own) with a few lines.

## Let AI write the slides

With the same skills, an agent makes a deck from your notes: *Make slides for a 15 minute talk from [[Field report]].* It looks at every slide and corrects what does not fit. [Make a deck](/extend/skills#make-a-deck)

## Next

- [Slides](/guide/slides): titles, templates, notes
- [Layout](/guide/layout): columns, quadrants, free placement
- [Themes](/extend/themes): change how it looks
