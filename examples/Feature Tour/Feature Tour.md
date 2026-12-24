---
theme: meridian
title: Slides Extended
subtitle: Everything a deck can do, in one deck
author: Ada Example
date: 2026-12-24
timeForPresentation: 45m
enableLinks: true
vars:
  event: Feature tour
  sites: [North, South, West]
extensions:
  laser: { key: Q, color: "#e8963a" }
---
# Slides Extended

note:
This is a speaker note. Press S to open the speaker view.

It can use values: this is slide {{ slide.number }} of {{ slide.total }}.

---
<!--slide template=toc-->

---
<!--slide template=section agenda=true-->

## Markdown

---

### Text

**Bold**, *italic*, ***both***, ~~crossed out~~ and ==highlighted== text, `inline code`, a [link](https://obsidian.md), a link to a [[Field notes|note]], and keys such as <kbd>Ctrl</kbd> + <kbd>S</kbd>.

H<sub>2</sub>O and x<sup>2</sup>, emoji shortcodes :rocket: :seedling:, and Font Awesome icons :fas_leaf: :fas_flask:

%%Comments like this one never show.%%

This paragraph is muted.
<!--style class="muted"-->

This one is an introduction in larger text.
<!--style class="lead"-->

---

### Headings

#### Fourth level

Text below a heading of the fourth level.

##### Fifth level

Text below a heading of the fifth level.

###### Sixth level

Text below a heading of the sixth level.

---

### Lists

<!--columns gap="3em"-->
<!--slot left-->
- Sites
    - North
        - Plots 1 to 24
    - South

1. Sample
2. Compare
    1. Yield
    2. Height
3. Repeat
<!--slot right-->
#### Tasks

- [x] Prepare the plots
- [x] Sow
- [ ] Harvest
<!--slotend-->
<!--columns-end-->

---

### Quotes

> The best time to plant a tree was twenty years ago. The second best time is now.
>
> Proverb
> <!--style class="muted"-->

> A quote can hold another one.
>
> > This one is inside.

---

### Callouts

<!--columns gap="1.2em"-->
<!--slot left-->
> [!note] Note
> For background that helps.

> [!tip] Tip
> For a better way.

> [!warning] Warning
> For things that go wrong.
<!--slot right-->
> [!example] Example
> With a list:
> - one
> - two

> [!question] Only a title

> [!quote]
> Without a title of its own.
<!--slotend-->
<!--columns-end-->

---

### Tables

| Site  | Crop   | Growth | Plots |
| ----- | :----: | -----: | ----: |
| North | Barley |    12% |    24 |
| South | Oats   |     8% |    18 |
| West  | Rye    |     3% |     9 |

| Class   | Effect                          |
| ------- | ------------------------------- |
| compact | Smaller text and less padding   |
| striped | Every other row is shaded       |
| full    | The table takes the full width  |
<!--style class="compact striped full"-->

---

### Code

The numbers behind the language highlight lines, one step after the other.

```python [1-2|4-6|8]
from statistics import mean
plots = {"North": [4.1, 4.6], "South": [3.2, 3.9]}

def growth(site):
    first, last = plots[site]
    return last / first - 1

print(mean(growth(site) for site in plots))
```

---

### Math

Inline, as in $s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i - \bar{x})^2$, or on its own:

$$
\hat{\beta} = (X^\top X)^{-1} X^\top y
\qquad
\begin{vmatrix} a & b \\ c & d \end{vmatrix} = ad - bc
$$

---

### An image with a caption

![[ridge.jpg]] — Written as `![[ridge.jpg]] — Caption`, on one line

---

### Images with a size

<!--split even=true gap=1-->
![[ridge.jpg|400]]

![[ridge.jpg|400x225]]
<!--style class="framed"-->

![[plot.svg|400]]
<!--split-end-->

`![[ridge.jpg|400]]` sets the width, `|400x225` both sides. SVG files work too.

---
<!--slide template=wide-->

![[plot.svg]]

A large figure with `template=wide`

---

### Video and sound

<!--columns widths="3fr 2fr"-->
<!--slot left-->
![[waves.mp4]]
<!--slot right-->
![[chime.mp3]]

Files from the vault play on the slide. Links to files on the web work as well.
<!--slotend-->
<!--columns-end-->

---

### Text from another note

![[Field notes#Summary]]

`![[Field notes#Summary]]` embeds a section, `![[Field notes]]` the whole note.

---
<!--slide template=section agenda=true-->

## Layout

---

### Columns

<!--columns widths="3fr 2fr" gap="2em"-->
<!--slot left-->
#### Method

1. Sample 51 plots
2. Compare the yields
3. Repeat in June
<!--slot right class=card-->
#### In a card

`<!--slot right class=card-->` gives one side its own box.
<!--slotend-->
<!--columns-end-->

---

A slide without a heading continues the one before, so the title says “(2)”.

Three slots make three columns:

<!--columns class=card-->
<!--slot left-->
**North**

Barley
<!--slot middle-->
**South**

Oats
<!--slot right-->
**West**

Rye
<!--slotend-->
<!--columns-end-->

---

### Quadrants

<!--quadrants class=card gap="0.7em"-->
<!--slot nw-->
**North**

- 12% growth
- 24 plots
<!--slot ne class=accent-box-->
**South**

`class=accent-box`
<!--slot sw bg="#fbe3c4" color="#4a2f0c"-->
**West**

`bg="#fbe3c4"`
<!--slot se-->
**East**

No data yet
<!--slotend-->
<!--quadrants-end-->

---

### Split

<!--split left=2 right=1 gap=2-->
`split` spreads paragraphs over columns. Here the left one is twice as wide, with `left=2 right=1`. With `even=true` all are the same.

This is the second paragraph.
<!--split-end-->

<!--block class="card"-->
**A block** groups content, here with `class="card"`. It takes `style` as well, like all components.
<!--block-end-->

---

### Free placement

<!--grid drag="38 34" drop="7 24" bg="#0b6e75" pad="24px" style="color: white"-->
**A grid** is 38% wide and 34% high, with its left corner at 7 / 24.
<!--grid-end-->

<!--grid drag="30 24" drop="58 30" border="4px dashed #e8963a" pad="0 24px" rotate="-4"-->
Border and `rotate`
<!--grid-end-->

<!--grid drag="30 18" drop="58 66" bg="#0f2b33" opacity="0.75" align="left" pad="0 24px" style="color: white"-->
`opacity` and `align`
<!--grid-end-->

<!--grid drag="38 18" drop="7 66" flow="row"-->
![[ridge.jpg|180]]

`flow="row"`
<!--grid-end-->

---
<!--slide template=statement-->

One sentence can **fill a slide**.

<!--slot source-->
`<!--slide template=statement-->`, with a slot for the source
<!--slotend-->

---
<!--slide template=section agenda=true-->

## Values and logic

---

### Values

- Today is **{{ calendar.date | obs.format('dddd, D MMMM YYYY') }}**
- {{ author }} shows {{ slide.total }} slides, and you are {{ slide.progress | percent }} through
- “{{ headings.h2.current.title }}” is section {{ headings.h2.current.index }} of {{ headings.h2.items.length }}
- Filters change a value: {{ vars.sites | join(' and ') | upper }}

They are written as `{{ slide.total }}`, and reach CSS as `var(--se-slide-number)`.

---

### Loops and conditions

<!--for site in sites-->
- {{ loop.index }}. {{ site }}<!--if loop.last--> *(the last one)*<!--ifend-->
<!--forend-->

<!--if vars.sites | length > 2-->
More than two sites, so this line shows.
<!--else-->
Too few sites.
<!--ifend-->

---

### The same with Liquid tags

{% for site in sites %}
- {{ loop.index }}. {{ site }}{% if loop.last %} *(the last one)*{% endif %}
{% endfor %}

{% if vars.sites | length > 2 %}
More than two sites, so this line shows.
{% else %}
Too few sites.
{% endif %}

> [!info] Settings → Slides Extended → Authoring → Liquid tags
> Every command and component also works as `{% … %}` while this is on. When you see the tags themselves above, it is off.

---
<!--slide mood="calm" accent="#b4531a"-->

### Values for one slide

`<!--slide mood="calm" accent="#b4531a"-->` applies to this slide only. The mood is **{{ vars.mood }}**.

This line uses the accent color of this slide.
<!--style class="accent"-->

- `<!--slide font-size=32-->` changes the size of the text
- `<!--set mood="calm"-->` applies from its slide on
- `vars` in the deck, the theme or the defaults file apply to all slides

---

### Your own components

<!--columns widths="1fr 1fr 1fr" align=end-->
<!--slot left-->
<!--stat value="12%" label="growth in the North"-->
<!--slot middle-->
<!--stat value="51" label="plots"-->
<!--slot right-->
<!--stat value="{{ vars.sites.length }}" label="sites, from a value"-->
<!--slotend-->
<!--columns-end-->

`<!--stat value="12%" label="growth"-->` is a note called *stat.md* in the components folder. Its body prints `{{ props.value }}` and `{{ props.label }}`.

---
<!--slide template=section agenda=true-->

## Diagrams and charts

---

### Flowchart

```mermaid
flowchart LR
    Sample --> Compare --> Decide{Growth?}
    Decide -->|yes| Publish
    Decide -->|no| Sample
```

---

### Sequence, with its own color

```mermaid
---
config:
  themeVariables:
    primaryColor: "#fbe3c4"
    primaryBorderColor: "#e8963a"
---
sequenceDiagram
    Field->>Lab: Samples
    Lab->>Lab: Measure
    Lab-->>Field: Results
```

The front matter of a diagram changes only this one, `<!--mermaid-->` all on a slide.

---

### Charts

```chart
type: bar
labels: [2021, 2022, 2023, 2024, 2025]
series:
  - title: North
    data: [2.1, 3.3, 5.7, 7.8, 10.8]
  - title: South
    data: [1.5, 1.8, 2.7, 3.3, 4.2]
beginAtZero: true
```

---
<!--slide template=section agenda=true-->

## Motion

---
<!--slide transition=slide-->

### Transitions

`<!--slide transition=slide-->` sets how this slide comes in and leaves.

| Name | Effect |
| --- | --- |
| `none` | No transition |
| `fade` | Cross-fade |
| `slide` | Move sideways |
| `convex`, `concave` | Turn like a cube, from outside or inside |
| `zoom` | Grow from the middle |
<!--style class="compact full"-->

A deck sets its own with `transition: fade` at the top. Go on to see the others.

---
<!--slide template=statement transition=convex-->

This slide turned in with **convex**.

---
<!--slide template=statement transition=concave-->

This one with **concave**.

---
<!--slide template=statement transition="zoom-in fade-out" transition-speed=slow-->

This one with **zoom-in**, slowly.

<!--slot source-->
`transition="zoom-in fade-out" transition-speed=slow`
<!--slotend-->

---

### Step by step

Each click shows the next line. A list does it with `+` instead of `-`.

+ First
+ Second

Any element can wait for a click.
<!--style class="fragment"-->

Some change instead of appearing.
<!--style class="fragment highlight-current-green"-->

---
<!--slide auto-animate=true-->

### Auto-animate

<!--grid drag="14 20" drop="8 45" bg="#0b6e75" align="center" style="color: white" data-id="box"-->
A
<!--grid-end-->

---
<!--slide auto-animate=true-->

### Auto-animate

With `auto-animate=true` on both slides, elements that appear on both move to their new place.

<!--grid drag="34 34" drop="58 45" bg="#e8963a" align="center" data-id="box"-->
A
<!--grid-end-->

---

### Animated blocks

<!--grid drag="26 30" drop="7 35" bg="#0b6e75" pad="0 24px" animate="fadeIn slower" style="color: white"-->
`fadeIn slower`
<!--grid-end-->

<!--grid drag="26 30" drop="37 35" bg="#0b6e75" pad="0 24px" animate="slideUpIn" style="color: white"-->
`slideUpIn`
<!--grid-end-->

<!--grid drag="26 30" drop="67 35" bg="#0b6e75" pad="0 24px" animate="scaleUp" style="color: white"-->
`scaleUp`
<!--grid-end-->

---
<!--slide template=statement bg="[[ridge.jpg]]" overlay=none-->

A picture as background

---
<!--slide template=statement background-gradient="linear-gradient(120deg, #fbe3c4, #cfe6e6)"-->

A gradient as background

<!--slot source-->
`background-gradient="linear-gradient(120deg, #fbe3c4, #cfe6e6)"`
<!--slotend-->

---
<!--slide theme=meridian-dark background-video="{{ 'waves.mp4' }}" background-video-loop=true template=statement-->

A video as background

---

### Slides below each other

Two dashes instead of three put the next slide below this one. Press <kbd>↓</kbd> or <kbd>Space</kbd>.

--

### One level down

<kbd>→</kbd> goes on to the next column of slides.

---
<!--slide template=section agenda=true-->

## Sources

---

### Citations

- As text: <!--cite [[Weakly Supervised Veracity Classification with LLM-Predicted Credibility Signals]]-->
- With a page: <!--cite srba2024 locator="p. 3"-->
- With a number: <!--cite srba2024 style=number-->
- As a footnote <!--cite leite2023 style=footnote-->
- With the extension *Citation keys*: [@srba2024, p. 3; @leite2023]

`<!--cite [[Paper]]-->` links to a note about the paper. `citations: { style: number }` in the deck changes all of them.

---

### Footnotes

Ordinary footnotes work like in Obsidian[^plots], or inline^[This one was written *inside the sentence*.], and are counted apart from citations.

- Numbers start again on each slide, or count through the deck with `footnotes: { numbering: deck }`
- With `footer: false` they leave the slide, and `<!--footnotes all=true-->` lists them elsewhere

[^plots]: All {{ vars.sites.length }} sites have the same soil.

---

### All footnotes of the deck

<!--footnotes all=true-->

---
<!--slide template=references authors=short title="References, short" clear=h3-->

---
<!--slide template=references title="References, with all authors" clear=h3-->

---
<!--slide template=section agenda=true-->

## Presenting

---
<!--slide theme=meridian-dark-->

### Another theme for one slide

`<!--slide theme=meridian-dark-->` changes colors, templates and diagrams of this slide.

```mermaid
flowchart LR
    Day --> Night --> Day
```

---

### Keys while presenting

| Key | Effect |
| --- | --- |
| <kbd>S</kbd> | Speaker view with notes and a timer |
| <kbd>O</kbd> | Overview of all slides |
| <kbd>F</kbd> | Full screen |
| <kbd>B</kbd> or <kbd>.</kbd> | Black screen, or the chalkboard when it is on |
| <kbd>C</kbd> | Draw on the slide, with the chalkboard |
| <kbd>Q</kbd> | Laser pointer |
| <kbd>?</kbd> | All other keys |
<!--style class="compact full"-->

---

### What a deck can set

<!--columns gap="2em"-->
<!--slot left-->
```yaml
theme: meridian
transition: fade
vars:
  sections: none
footnotes:
  numbering: deck
citations:
  style: number
  authors: short
extensions:
  laser: false
```
<!--slot right-->
`vars: { sections: none }` hides the section names at the bottom. `top` moves them up.

The same properties in the defaults file apply to all decks. A theme overrides them, and a deck overrides both.
<!--slotend-->
<!--columns-end-->

---
<!--slide sections=none-->

### Extensions

This slide has no section names, with `<!--slide sections=none-->`.

- **Built in**: citation keys, captions, laser pointer
- **Your own**: a script in the extensions folder can change Markdown, add components and filters, or react to keys
- **Other plugins** can add theirs

Each can be turned off in the settings, or for one deck.

---
<!--slide skip=true-->

### Hidden

This slide is left out, with `<!--slide skip=true-->`.

---

### Share a deck

<!--columns gap="2em"-->
<!--slot left class=card-->
#### In Obsidian

- **Print** for a PDF
- **Export** for a folder that works offline
- **Open in browser** to present
<!--slot right class=card-->
#### Without Obsidian

`cli.js serve` shows a deck, `check` lists its problems, and `build` exports it.
<!--slotend-->
<!--columns-end-->

---
<!--slide template=statement clear=h2-->

Press **S**, **O** or **Q** and try it.
