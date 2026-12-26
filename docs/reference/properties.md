# Deck properties

They go to the top of a deck, or into the defaults file for all decks. A theme sets them below `options`.

## Look

| Property | Meaning |
| --- | --- |
| `theme` | Name of a [theme](/extend/themes), or a CSS file. `default` is the theme from the settings |
| `title`, `subtitle`, `author`, `date` | Shown by title templates |
| `vars` | [Your values](/guide/values) |
| `width`, `height`, `margin`, `center` | Size of a slide in pixels, space around it, centered vertically |
| `css`, `remoteCSS` | More stylesheets |
| `highlightTheme` | Colors of code: `zenburn`, `monokai`, `vs2015` or a file |
| `mermaid` | [Options for diagrams](/guide/diagrams) |
| `chartColors` | Colors of the series in charts |
| `transition`, `transitionSpeed`, `backgroundTransition` | [Motion](/guide/motion) |
| `transitions` | `false`: slides [change at once](/guide/motion#transitions), whatever the theme and the slides ask for |

## Content

| Property | Meaning |
| --- | --- |
| `footnotes`, `citations` | [Style and numbers](/guide/references#choose-a-style) |
| `extensions` | Options, or `false`: `extensions: { laser: { key: P }, captions: false }` |
| `dateFormat` | For [dates without a format of their own](/guide/values#dates) |
| `mathEngine` | `katex` or `mathjax` |
| `enableLinks` | Links to notes open them in Obsidian |
| `slideYaml` | [YAML blocks](/guide/slides#as-a-yaml-block) at the top of slides |
| `enableDrop` | `false` leaves the placement of slides to the theme |
| `separator`, `verticalSeparator`, `notesSeparator` | Regular expressions |
| `scripts`, `remoteScripts` | JavaScript for the presentation |

## While presenting

| Property | Meaning |
| --- | --- |
| `timeForPresentation` | Time in the [speaker view](/guide/presenting#speaker-view), as `45m` or `1h30m` |
| `toolbar` | `false` hides the buttons in the corner |
| `noteSteps` | `false`: [`[click]` in notes](/guide/presenting#notes-in-steps) takes no click |
| `controls` | `false` hides the arrows |
| `pdfMaxPagesPerSlide` | Pages that a long slide may fill in a PDF. The default is 1, as on the screen |
| `autoSlide`, `loop`, `rtl`, `pdfSeparateFragments`, … | Passed on to [reveal.js](https://revealjs.com/config/) |
