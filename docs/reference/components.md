# Built-in components

They work in every theme. You can [change them or add your own](/extend/components).

## columns

Two or three columns, with the slots `left`, `middle` and `right`.

```slides
### Three columns

<!--columns-->
<!--slot left class=card-->
**One**
<!--slot middle class=card-->
**Two**
<!--slot right class=card-->
**Three**
<!--slotend-->
<!--columns-end-->
```

[[arguments:columns]]

## quadrants

Two rows of two boxes, with the slots `nw`, `ne`, `sw` and `se`. [Example](/guide/layout#quadrants)

[[arguments:quadrants]]

## split

Spreads its content over columns, without slots. [Example](/guide/layout#split)

[[arguments:split]]

## grid

Places its content anywhere on the slide. [Example](/guide/layout#free-placement)

[[arguments:grid]]

It also takes `animate`, `opacity`, `rotate`, `filter` and `frag` (the click that shows it), and any HTML attribute.

## figure

An image, chart or diagram with a caption. For one image, `![[image]] — Caption` is shorter.

```slides
<!--figure caption="Yield per site"-->
![[plot.svg]]
<!--figure-end-->
```

[[arguments:figure]]

## block

Groups content, to give it classes or a style.

```slides
### A block

<!--block class=accent-box-->
Everything in here belongs together.
<!--block-end-->
```

[[arguments:block]]

## toc

Table of contents, from the headings of the deck.

```slides
<!--toc from=2 depth=3-->

---

## Methods

---

### Sampling

---

## Results
```

[[arguments:toc]]

## sections

All headings of one level in a bar, with the current one marked. Themes use it in their overlay.

[[arguments:sections]]

## continued

Repeats the title on slides that go on with a topic. [Example](/guide/slides#sections-and-titles)

[[arguments:continued]]

## cite

A [citation](/guide/references). The first argument needs no name: `<!--cite [[Paper]]-->`.

[[arguments:cite]]

## references

The papers that the deck cites.

[[arguments:references]]

## footnotes

The place for footnotes in a template, or a list of all.

[[arguments:footnotes]]

## Used by the others

`footnote` draws the number of a footnote, `entries` a list and `reference` one entry of it. Copy them to your folder to change how lists look.
