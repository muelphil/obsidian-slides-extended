# Deck properties

They go to the top of a deck, or into the defaults file for all decks. A theme sets them below `options`.

## Look

| Property | Meaning |
| --- | --- |
| `theme` | Name of a [theme](/extend/themes), or a CSS file |
| `title`, `subtitle`, `author`, `date` | Shown by title templates |
| `vars` | [Your values](/guide/values) |
| `width`, `height`, `margin`, `center` | Size of a slide in pixels, space around it, centered vertically |
| `css`, `remoteCSS` | More stylesheets |
| `highlightTheme` | Colors of code: `zenburn`, `monokai`, `vs2015` or a file |
| `mermaid` | [Options for diagrams](/guide/diagrams) |
| `chartColors` | Colors of the series in charts |
| `transition`, `transitionSpeed`, `backgroundTransition` | [Motion](/guide/motion) |

## Content

| Property | Meaning |
| --- | --- |
| `footnotes`, `citations` | [Style and numbers](/guide/references#choose-a-style) |
| `extensions` | Options, or `false`: `extensions: { laser: { key: P }, captions: false }` |
| `mathEngine` | `katex` or `mathjax` |
| `enableLinks` | Links to notes open them in Obsidian |
| `slideYaml` | [YAML blocks](/guide/slides#as-a-yaml-block) at the top of slides |
| `enableDrop` | `false` leaves the placement of slides to the theme |
| `separator`, `verticalSeparator`, `notesSeparator` | Regular expressions |
| `scripts`, `remoteScripts` | JavaScript for the presentation |

## While presenting

| Property | Meaning |
| --- | --- |
| `controls`, `progress` | Arrows and progress bar |
| `slideNumber`, `showSlideNumber` | `true`, `c/t`, `h.v`. `all`, `print` or `speaker` |
| `enableSpeakerView`, `enableChalkboard`, `enableMenu`, `enableOverview` | Tools |
| `enableTimeBar`, `timeForPresentation` | Elapsed time, as `500`, `55m` or `1h` |
| `pdfMaxPagesPerSlide` | Pages that a long slide may fill in a PDF. The default is 1, as on the screen |
| `autoSlide`, `loop`, `rtl`, `pdfSeparateFragments`, … | Passed on to [reveal.js](https://revealjs.com/config/) |
