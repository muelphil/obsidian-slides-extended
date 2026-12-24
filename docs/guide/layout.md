# Layout

## Columns

```slides
### Columns

<!--columns widths="3fr 2fr" gap="2em"-->
<!--slot left-->
1. Sample 51 plots
2. Compare the yields
3. Repeat in June
<!--slot right class=card-->
**In a card**

`<!--slot right class=card-->`
<!--slotend-->
<!--columns-end-->
```

Text after `<!--slot name-->` goes into that place, up to the next slot or `<!--slotend-->`. Use the slots `left`, `middle` and `right` for three columns. `align` is `start`, `center`, `end` or `stretch`.

## Quadrants

```slides
### Quadrants

<!--quadrants class=card gap="0.7em"-->
<!--slot nw-->
**North** 12%
<!--slot ne class=accent-box-->
**South** 8%
<!--slot sw bg="#fbe3c4" color="#4a2f0c"-->
**West** 3%
<!--slot se-->
**East** no data
<!--slotend-->
<!--quadrants-end-->
```

A slot takes classes and CSS for its box, so each one can have its own color.

## Split

`split` spreads whatever is inside over columns, without slots:

```slides
### Split

<!--split even=true gap=1-->
![[ridge.jpg]]

![[plot.svg]]
<!--split-end-->

---

### Split with shares

<!--split left=2 right=1 gap=2-->
The left side is twice as wide, with `left=2 right=1`.

The right side.
<!--split-end-->
```

## Free placement

`grid` puts a box anywhere. `drag` is its width and height, `drop` its left and top, all in percent of the slide:

```slides
<!--grid drag="40 34" drop="7 12" bg="#0b6e75" pad="0 32px" style="color: white"-->
`drag="40 34"` and `drop="7 12"`
<!--grid-end-->

<!--grid drag="36 24" drop="-7 20" border="4px dashed #e8963a" pad="0 32px" rotate="-4"-->
Negative values count from the right or the bottom
<!--grid-end-->

<!--grid drag="40 20" drop="bottom" bg="#0f2b33" opacity="0.75" align="center" style="color: white"-->
`drop="bottom"`
<!--grid-end-->
```

- `drop` also takes names: `center`, `top`, `bottom`, `left`, `right`, `topleft`, `topright`, `bottomleft`, `bottomright`.
- `flow=row` puts the content side by side, and `align="left"` or `align="topleft"` moves it in the box.
- Sizes ending in `px` are pixels. [All arguments](/reference/components#grid)

### Drawing a box

Turn on **Toggle edit mode** in the preview and draw a rectangle on the slide. The matching `<!--grid-->` command goes to the cursor in your note. **Show grid** adds lines at every 10%.

## Your own classes and CSS

`style` and `class` work on every component, on slots, and on `<!--style-->`:

```markdown
<!--columns class=card style="font-size: 0.8em"-->
<!--slot right bg="#eef5f5" pad="1em"-->
```

A `<style>` element on a slide works as well. For more than a few rules, make a [theme](/extend/themes).
