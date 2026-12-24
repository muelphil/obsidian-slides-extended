# Footnotes and citations

## Citations

A paper is a note in your vault. Its properties `title`, `authors`, `year` and `citekey` are used where they exist:

```slides
### Related work

- <!--cite srba2024--> compare ways to assess credibility
- With a page: <!--cite srba2024 locator="p. 3"-->
- As a footnote <!--cite leite2023 style=footnote-->
- In short: [@srba2024, p. 3; @leite2023]

---
<!--slide template=references title="References"-->
```

`<!--cite [[Paper]]-->` links to a note by its name. `[@key]` is a shorter way to write the same. It comes from the extension **Citation keys**, which you can turn off, or replace with [one of your own](/extend/extensions).

`<!--references-->` lists all papers that the deck cites. The template `references` contains it.

## Footnotes

```slides
### Footnotes

They work like in Obsidian[^soil], or inline^[Written *inside the sentence*.].

[^soil]: All sites have the same soil.
```

The text can be on any slide, or after the last `---`. Footnotes and citations have their own numbers.

## Choose a style

```yaml
footnotes:
  numbering: slide    # or deck, to count through all slides
  footer: true        # false leaves the bottom of the slides empty
citations:
  style: text         # Zang (2024)
                      # number: [1]
                      # footnote: a footnote about the paper
                      # both: Zang (2024) and a footnote
  authors: all        # in lists. short: Zang et al. (2024). Title
```

This goes into a deck, a theme or the defaults file. **Settings → Authoring** sets it for decks that say nothing.

| Command | Shows |
| --- | --- |
| `<!--references authors=short slides=true columns=2-->` | Cited papers, with links to the slides |
| `<!--footnotes all=true-->` | All footnotes of the deck |
| `<!--footnotes-->` | Footnotes of this slide, for templates |

To search papers in one folder only, choose it in **Settings → Authoring → Papers folder**.
