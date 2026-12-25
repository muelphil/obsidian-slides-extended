# Themes

A theme is a folder. It holds one file with settings, and next to it the templates, components and styles that its slides use.

**Meridian** and **Meridian Dark** come with the plugin:

```slides
---
theme: meridian
title: Meridian
subtitle: Clean and calm, in petrol and amber
author: John Doe
---

---
<!--slide template=section agenda=true-->

## Method

---

### Findings

- Yields rose in the **North**
- The South had a dry spring

---
<!--slide theme=meridian-dark-->

### Meridian Dark

- The same templates
- Other colors
```

## Install a theme

1. Create a folder for themes in your vault, for example `Themes`, and choose it in **Settings → Themes → Themes folder**.
2. Copy the folder of the theme into it. It is the one that contains `theme.yaml`. If the theme is in a Git repository, clone it there:

    ```powershell
    git clone https://github.com/someone/their-theme.git Themes/their-theme
    ```

3. Write `theme:` with its name in a deck, or choose it as **Default slide theme** for all decks.

A repository can contain several themes. To share your own, give others its folder. A deck can also name a theme by its address, such as `theme: https://github.com/someone/slide-themes/tree/main/ink`. That is for [websites that GitHub builds](/guide/github), and works with an installed theme, too.

::: tip
A theme can run scripts in your presentation, so only use those from people you trust.
:::

## From a PowerPoint file

An AI agent can turn the template of your company into a theme. It reads colors, fonts, logo and layouts from a `.pptx` or `.potx` file and builds on Meridian, so that tables, code, diagrams and citations fit from the start.

1. [Copy the skills](/extend/skills#install-them) to where your agent looks for them.
2. Choose a folder for themes, as above.
3. Put the PowerPoint file into your vault, start the agent there and ask:

    > Make a Slides++ theme called `mine` from `Template.pptx`.

4. The agent writes `Themes/mine`, makes a test deck, and compares its pictures with the template. The more it can see, the better: a PDF of a few good slides helps.
5. Look at the result, and ask for changes: “The logo should be smaller.”

- **Fonts** in a PowerPoint file cannot be used in a browser. The theme names them, and they show on computers that have them.
- **Logos** often have rules. Check them before you publish the theme, and use a private repository to share it with colleagues.

## Make your own

Most themes only change colors, fonts and a logo. Extend a built-in theme for that.

1. Choose a folder for themes, [as above](#install-a-theme).
2. Create `Themes/mine/theme.yaml`:

    ```yaml
    name: mine
    extends: meridian
    css: css/mine.css
    vars:
      accent: "#7a3e9d"
      tint: "#f5eff9"
    ```

3. Create `Themes/mine/css/mine.css`:

    ```css
    :root {
      --r-main-font: Georgia, serif;
      --r-heading-color: #3a1d4d;
      --mr-mark: #d98e04;
    }
    ```

4. Write `theme: mine` in a deck.

The result:

```slides
---
theme: mine
title: My theme
subtitle: Three colors and a font
---

---

### Everything else

comes from **Meridian**, such as

1. templates
2. spacing
3. [links](https://obsidian.md) and `code`
```

Templates and styles of the parent stay in use until your theme has a file with the same name.

## The folder

```text
Themes/mine/
├── theme.yaml          Settings of the theme (required)
├── css/mine.css        Styles, listed in theme.yaml
├── templates/          One note per kind of slide
│   ├── title.md
│   └── default.md
├── overlays/frame.md   What stays in place: logo, footer, slide number
├── components/         Parts that templates and slides use
└── assets/             Images and fonts
```

## theme.yaml

```yaml
name: mine                 # for `theme: mine`. The default is the folder's name
description: House style   # shown in suggestions
extends: meridian          # take over everything that is not set here
css: css/mine.css          # one file or a list

firstTemplate: title       # for the first slide
defaultTemplate: default   # for slides that name none
overlay: frame             # overlays/frame.md, or false

options:                   # any deck property
  width: 1600
  height: 900
  margin: 0
  center: false
  transition: fade
  chartColors: ["#7a3e9d", "#d98e04"]

vars:                      # values a deck may change
  accent: "#7a3e9d"

mermaid:
  themeVariables: { primaryColor: "#f5eff9", primaryBorderColor: "#7a3e9d" }

classes:                   # suggested in <!--style class="…"-->
  table: { compact: Smaller text and less padding }
  text: { muted: Gray, smaller text }
```

Everything is optional. Without `extends`, a theme starts from nothing and needs templates and styles of its own.

## Templates

A template is a note that arranges a slide. `{{ slots.content }}` is what the author wrote:

```markdown
---
description: Title and content, with a photo on the right
props:
  photo: ""
---
<!--slide class="photo-slide"-->
<div class="photo-text">

{{ slots.content }}

<!--footnotes-->

</div>
<img class="photo" src="{{ theme.path }}/assets/{{ props.photo }}">
```

As `templates/photo.md`, a slide uses it with `<!--slide template=photo photo="field.jpg"-->`.

- **`props`** are the arguments, with their defaults.
- **`<!--slide …-->`** inside a template sets classes, background and overlay of the slide.
- **Empty lines** around `{{ slots.content }}` are needed. Without them, Markdown inside HTML stays plain text.
- **`<!--footnotes-->`** marks the place for footnotes. Leave room for them.
- **More places**: a slide can fill `{{ slots.source }}` with `<!--slot source-->`. List it below `slots` so the editor suggests it.

[Values](/reference/values) such as `headings.h2.current.title` and [components](/reference/components) such as `<!--toc-->` work in templates, too.

### Templates to have

Decks can switch between themes that have the same templates. The built-in ones have:

| Template | For |
| --- | --- |
| `title` | First slide, with `deck.title`, `deck.subtitle`, `deck.author` and `deck.date` |
| `section` | Divider before a section |
| `default` | Title and content |
| `wide` | A large figure |
| `statement` | One sentence |
| `toc` | Table of contents |

## The overlay

`overlays/frame.md` is drawn above the slides and stays in place while they change. It is for the logo, the footer and the slide number:

```markdown
<footer class="my-footer">
<img src="{{ theme.path }}/assets/logo.svg" alt="">
<!--sections level=2-->
<span>{{ slide.number }}</span>
</footer>
```

A template turns it off with `<!--slide overlay=none-->`.

## Styles

Slides are 1600 × 900 pixels in the built-in themes and scaled to the screen, so use `px` for places and `em` for distances in text.

```css
:root {                                  /* colors, fonts and sizes */
  --r-background-color: #fff;
  --r-main-font: "Source Sans Pro", sans-serif;
  --r-main-font-size: 40px;
  --r-main-color: #1d3b44;
  --r-heading-color: #0f2b33;
  --r-link-color: #0b6e75;
}
.reveal h3 { font-size: 64px; }          /* elements on slides */
.reveal .photo-slide .photo { … }        /* parts of a template */
.my-footer { … }                         /* parts of the overlay */
```

- Start selectors for slides with `.reveal`. That also lets [one slide](/guide/slides#settings-of-a-slide) use another theme without mixing the two.
- Values from `vars` arrive as `var(--se-accent)`.
- Addresses in `url(…)` are relative to the CSS file.
- Put fonts into the theme folder instead of loading them from the internet, so exports work offline.

### Colors of Meridian

With `extends: meridian`, these are enough to change the look:

| Variable | Used for |
| --- | --- |
| `vars.accent` | Links to sections, list markers, boxes with `accent-box` |
| `vars.tint` | Cards, code, section slides |
| `--r-background-color`, `--r-main-color`, `--r-heading-color`, `--r-link-color` | Slide, text, headings, links |
| `--mr-mark` | Second color: progress, quotes |
| `--mr-highlight` | `==highlighted==` text |
| `--mr-line`, `--mr-quiet` | Lines of tables, gray text |
| `--mr-on-accent` | Text on the accent color |
| `--mr-side`, `--mr-radius` | Space left and right, round corners |

The section names at the bottom move up with `vars: { sections: top }`, or go away with `none`.

## Check a theme

1. Copy the [example deck](/example) into your vault, and change its `theme`.
2. Look through all slides. It contains everything a theme has to style.
3. Run `cli.js check` on it. It reports missing templates and unknown arguments.

Files of a theme in your vault that has the name of a built-in one take its place.
