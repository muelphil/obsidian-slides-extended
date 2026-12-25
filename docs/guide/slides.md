# Slides

A deck is a note. `---` with an empty line before it starts the next slide, and `--` puts a slide below the one before.

## Commands

Everything that is not Markdown is a command in an HTML comment. Other apps hide those, so your note stays readable:

```markdown
<!--slide template=statement-->
<!--columns widths="3fr 2fr"-->
```

Arguments are plain words (`class=card`), text in quotes (`gap="2em"`), or expressions in braces (`depth={vars.depth}`). A command that contains something ends with its name and `-end`, for example `<!--columns-end-->`. [All commands](/reference/commands)

## Settings of a slide

`<!--slide …-->` at the top of a slide applies to this slide only:

```slides
### Default

A slide without settings.

---
<!--slide template=statement-->

One sentence can **fill a slide**.

---
<!--slide theme=meridian-dark font-size=48-->

### Dark, with larger text

`<!--slide theme=meridian-dark font-size=48-->`
```

| Argument | Effect |
| --- | --- |
| `template=name` | Arrange the slide with a template of the theme |
| `theme=name` | Another theme for this slide |
| `overlay=none` | Without header and footer |
| `class="…"` | CSS classes for the slide |
| `bg="…"` | Background color or image, see [Motion and backgrounds](/guide/motion) |
| `font-size=32` | Size of the text |
| `skip=true` | Leave the slide out |
| `clear=h2` | The slide belongs to no section |
| anything else | A [value](/guide/values) for this slide, as `{{ vars.name }}` |

### As a YAML block

With `slideYaml: true` in the deck, a slide can start with a YAML block instead:

````markdown
```yaml
bg: ridge.jpg
class: photo
```
````

## Sections and titles

Headings give a deck its structure. In the built-in themes, `#` is the title of the deck, `##` starts a section and `###` is the title of a slide.

A slide **without a heading** continues the one before. Its title is repeated with a number:

```slides
### Results

The first half of the results.

---

The second half. The title is repeated, with “(2)”.

---
<!--slide clear=h3-->

`<!--slide clear=h3-->` starts over, without a title.
```

## Table of contents and dividers

Templates can use all headings of the deck:

```slides
<!--slide template=toc-->

---
<!--slide template=section agenda=true-->

## Methods

---

### Sampling

Text

---

### Analysis

Text

---
<!--slide template=section-->

## Results
```

## Speaker notes

Everything after `note:` is for you. Press <kbd>S</kbd> while presenting to see it. `[click]` [divides it into steps](/guide/presenting#notes-in-steps).

```markdown
### Growth

12% in the North

note:
Mention the dry spring.
```

## Properties of a deck

The properties at the top of the note apply to all slides:

```yaml
---
theme: meridian
transition: fade
timeForPresentation: 45m
vars:
  sections: none
---
```

The same properties in the **defaults file** (**Settings → Authoring**) apply to all your decks. A theme overrides them, and a deck overrides both. [All properties](/reference/properties)
