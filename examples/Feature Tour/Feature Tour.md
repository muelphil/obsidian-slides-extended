---
theme: meridian
title: Slides++
subtitle: Everything a deck can do, in one deck
author: John Doe
date: 2026-12-24
timeForPresentation: 45m
enableLinks: true
slideYaml: true
dateFormat: D MMMM YYYY
vars:
  event: Feature tour
  sites: [North, South, West]
extensions:
  laser: { key: Q, color: "#e8963a" }
---
# Slides++

note:
This is a speaker note. Press S to open the speaker view. [click] This part has its own click, but only while that view is open.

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
### Figures

<!--columns widths="2fr 3fr" gap="2em"-->
<!--slot left-->
<!--figure caption="An image, a chart or a diagram gets a caption"-->
```mermaid
flowchart TB
    Sow --> Grow --> Harvest
```
<!--figure-end-->
<!--slot right-->
```markdown
<!--figure caption="Yield per site"-->
![[plot.svg]]
<!--figure-end-->
```

For a single image, `![[plot.svg]] — Caption` is shorter.
<!--slotend-->
<!--columns-end-->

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
### Classes and CSS

This line has its own color and size.
<!--style color="#b4531a" font-size="1.3em"-->

`<!--style color="#b4531a" font-size="1.3em"-->` changes the element above it, and a `<style>` element the slide. Classes of the theme:

| For | Classes |
| --- | --- |
| Text | `muted`, `accent`, `lead` |
| Tables | `compact`, `striped`, `full` |
| Images | `framed` |
| Boxes and slots | `card`, `accent-box`, `center` |
| Anything, with a click | `fragment` |
<!--style class="compact full"-->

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
### Places with a name

<!--grid drag="26 20" drop="topright" bg="#0b6e75" align="center" style="color: white"-->
`drop="topright"`
<!--grid-end-->

<!--grid drag="30 20" drop="center" bg="#e8963a" align="center"-->
`drop="center"`
<!--grid-end-->

<!--grid drag="30 20" drop="-7 -20" bg="#0f2b33" align="center" style="color: white"-->
`drop="-7 -20"`
<!--grid-end-->

<!--grid drag="400px 160px" drop="7 62" bg="#cfe6e6" align="center"-->
`drag="400px 160px"`
<!--grid-end-->

Negative numbers count from the right and the bottom.

---

### Draw it instead

1. Turn on **Toggle edit mode** in the preview
2. Draw a rectangle on the slide
3. The `<!--grid-->` command appears in your note

**Show grid** adds lines at every 10%. Both are only in the preview.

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
### More ways to choose

<!--for paper in vars.papers-->
- {{ paper }}
<!--else-->
- *No papers yet*, from the `else` of a loop
<!--forend-->

<!--if vars.sites | length > 5-->
Many sites
<!--elseif "North" in vars.sites-->
`elseif`: the North is one of our {{ vars.sites.length }} sites.
<!--else-->
Few sites
<!--ifend-->

Conditions know `and`, `or`, `not`, `in`, `==`, `!=`, `<` and `>`. In a loop, `loop` has `index`, `first`, `last` and `length`.

---

### Filters

| Written | Result |
| --- | --- |
| `vars.sites \| join(" + ")` | {{ vars.sites | join(" + ") }} |
| `vars.sites \| reverse \| first` | {{ vars.sites | reverse | first }} |
| `title \| lower` | {{ title | lower }} |
| `"A long title" \| truncate(6)` | {{ "A long title" | truncate(6) }} |
| `2 / 3 \| percent` | {{ (2 / 3) | percent }} |
| `missing \| default("none")` | {{ missing | default("none") }} |
| `date` | {{ date }}, as `dateFormat` in the deck says |
| `date \| obs.format("MMM YY")` | {{ date | obs.format("MMM YY") }} |
<!--style class="compact full"-->

Also `upper`, `replace`, `split`, `sort`, `map`, `where`, `round` and more.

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

> [!info] Settings → Slides++ → Authoring → Liquid tags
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
### Settings of a slide

| `<!--slide …-->` with | Effect |
| --- | --- |
| `template=statement` | A template: `title`, `toc`, `section`, `wide`, `statement` |
| `theme=meridian-dark` | Another theme |
| `overlay=none` | Without header and footer |
| `class="…"`, `font-size=32` | CSS classes, size of the text |
| `bg="…"`, `transition=zoom` | Background and motion |
| `skip=true` | Leave the slide out |
| `clear=h2` | The slide belongs to no section |
| `anything=else` | A value, as `{{ vars.anything }}` |
<!--style class="compact full"-->

---
```yaml
bg: "#fbe3c4"
```

### The same as a YAML block

With `slideYaml: true` in the deck, a slide can start with a block instead of a command. This one says:

````markdown
```yaml
bg: "#fbe3c4"
```
````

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
<!--mermaid fontSize="26px"-->

### All diagrams of a slide

`<!--mermaid fontSize="26px"-->` makes the text of these larger. `mermaid` in the deck or theme changes all.

<!--columns-->
<!--slot left-->
```mermaid
pie
    "North" : 24
    "South" : 18
    "West" : 9
```
<!--slot right-->
```mermaid
stateDiagram-v2
    [*] --> Sown
    Sown --> Ripe
    Ripe --> [*]
```
<!--slotend-->
<!--columns-end-->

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
### Other charts

<!--columns gap="2em"-->
<!--slot left-->
```chart
type: line
labels: [April, May, June, July]
series:
  - title: Height
    data: [4, 19, 46, 71]
tension: 0.3
fill: true
beginAtZero: true
```
<!--slot right-->
```chart
type: doughnut
labels: [Barley, Oats, Rye]
series:
  - title: Plots
    data: [24, 18, 9]
labelColors: true
```
<!--slotend-->
<!--columns-end-->

`labelColors: true` gives each label a color, and `chartColors` in the deck or theme sets them.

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

A deck sets its own with `transition: fade` at the top, and `transitions: false` turns all of them off. Go on to see the others.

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
### The order of the steps

1) A numbered list with `)`
2) shows its items one by one

Second of these two
<!--style class="fragment" data-fragment-index=3-->

First of these two
<!--style class="fragment" data-fragment-index=2-->

`<!--style class="fragment" data-fragment-index=2-->` sets the order.

<!--grid drag="34 20" drop="58 26" bg="#0b6e75" frag=4 align="center" style="color: white"-->
A grid with `frag=4`
<!--grid-end-->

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
### Names of animations

| `animate="…"` | Effect |
| --- | --- |
| `fadeIn`, `fadeOut` | Appear, disappear |
| `slideUpIn`, `slideDownIn`, `slideLeftIn`, `slideRightIn` | Come in from a side |
| `slideUpOut`, `slideDownOut`, `slideLeftOut`, `slideRightOut` | Leave to a side |
| `scaleUp`, `scaleDown` | Grow, shrink to the size |
| `scaleUpOut`, `scaleDownOut` | The same, leaving |
<!--style class="compact full"-->

Add `slower` or `faster` for the speed.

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
<!--slide bg="[[ridge.jpg]]" background-opacity=0.25-->

### Backgrounds

| Argument | Effect |
| --- | --- |
| `bg` | A color, `[[image]]` or address |
| `background-opacity=0.25` | Fade it, as here |
| `background-size`, `background-position`, `background-repeat` | As in CSS |
| `background-gradient` | A CSS gradient |
| `background-video="[[waves.mp4]]"` | A video, with `background-video-loop=true` |
| `background-iframe="https://…"` | A website |
<!--style class="compact full"-->

---
<!--slide theme=meridian-dark background-video="[[waves.mp4]]" background-video-loop=true template=statement-->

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

### References

<!--references slides=true-->

---

### References, short

<!--references authors=short-->

---
### Style of the sources

<!--columns gap="2em"-->
<!--slot left-->
```yaml
citations:
  # or number, footnote, both
  style: text
  authors: all  # or short
footnotes:
  numbering: slide  # or deck
  footer: true
```
<!--slot right-->
- This goes into the deck, a theme or the defaults file
- **Settings → Authoring** sets it for all other decks
- `<!--references columns=2-->` lists the papers in two columns
- `[@` suggests your papers while you write
<!--slotend-->
<!--columns-end-->

---
<!--slide template=section agenda=true-->

## Presenting

---

### Keys while presenting

| Key | Effect |
| --- | --- |
| <kbd>S</kbd> | Speaker view |
| <kbd>M</kbd> | Menu with a search |
| <kbd>W</kbd>, <kbd>D</kbd> | Whiteboard, draw on the slide |
| <kbd>Q</kbd> | Laser pointer |
| <kbd>O</kbd> | Overview of all slides |
| <kbd>F</kbd> | Full screen |
| <kbd>B</kbd> | Black screen |
| <kbd>?</kbd> | All other keys |
<!--style class="compact full"-->

Move the mouse for buttons in the corner. `toolbar: false` hides them.

---

### Speaker view

Press <kbd>S</kbd>. A second window opens for you, with

- this slide and the next one
- your notes, with buttons for their size
- a clock, and a timer that knows `timeForPresentation: 45m`

Both windows follow each other. The menu, the overview and the laser pointer work in the speaker view, too.

note:
These are the notes of this slide. Everything after `note:` is only for you.

---

### Notes in steps

`[click]` divides the notes. Open the speaker view with <kbd>S</kbd> and go on: this slide takes three clicks.

```markdown
note:
First thing [click] second thing [click] third thing
```

The part for now is white, the others are gray. Without a speaker view, one click is enough. `noteSteps: false` turns it off.

note:
First thing [click] second thing [click] third thing

---

### Notes and steps together

Things that appear on the slide move on with their part of the notes.

+ Twelve plots in the North
+ Nine in the West

note:
Say how we chose the sites.

[click] The North has the best soil.

[click] The West was dry this year.

---

### Whiteboard

- <kbd>W</kbd> opens a blank page, <kbd>D</kbd> draws on this slide
- **Black and white pens**, four colors, a marker and an eraser. The pen starts in the one you can see
- <kbd>Shift</kbd> draws a straight line, <kbd>Ctrl</kbd> + <kbd>Z</kbd> takes it back
- Pages can be added, and all buttons stay in one line on small screens

Drawings are kept in a file next to the deck. Exports and PDFs contain them.

---

### Slide menu and laser pointer

<!--columns gap="1.5em"-->
<!--slot left class=card-->
#### Menu

Press <kbd>M</kbd>, type a part of a title or a number, and press <kbd>Enter</kbd>.
<!--slot right class=card-->
#### Laser pointer

Press <kbd>Q</kbd> and move the mouse. Point in the speaker view, and the audience sees it. It has three sizes, and waits while you draw.
<!--slotend-->
<!--columns-end-->

---

### Your phone as a remote

<!--columns widths="3fr 2fr" gap="2em"-->
<!--slot left-->
1. Choose **Use your phone as a remote** in the speaker view, or run **Connect phone as remote** in Obsidian
2. Scan the code. It works once, for one phone in the same network
3. Go on and back with large buttons, and touch the slide to point at it

**Point by moving the phone** turns it into a laser pointer.
<!--slot right-->
<div style="width: 250px; margin: 0 auto; padding: 16px 0; border-radius: 28px; background: #17191c">
<div style="height: 141px; background: #0f2b33"></div>
<div style="display: grid; grid-template-columns: 2fr 3fr; gap: 10px; height: 240px; padding: 12px 12px 0; color: white; font: 70px/215px sans-serif; text-align: center">
<div style="border-radius: 18px; background: #2a2d31">‹</div>
<div style="border-radius: 18px; background: #1a56db">›</div>
</div>
</div>
<!--slotend-->
<!--columns-end-->

---
<!--slide template=section agenda=true-->

## Make it yours

---
<!--slide theme=meridian-dark-->

### Another theme for one slide

`<!--slide theme=meridian-dark-->` changes colors, templates and diagrams of this slide.

```mermaid
flowchart LR
    Day --> Night --> Day
```

---

### Themes

- **Built in**: `meridian` and `meridian-dark`
- **Your own**: a folder with `theme.yaml`, and next to it templates, components, an overlay and CSS. `extends: meridian` keeps the rest
- **Your company's**: an AI agent makes one from a PowerPoint file, with a skill of this plugin
- **From GitHub**: clone the repository into your themes folder, and write its name or address

```yaml
theme: https://github.com/someone/slide-themes/tree/main/ink
```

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
### Properties of a deck

| For | Properties |
| --- | --- |
| Look | `theme`, `title`, `subtitle`, `author`, `date`, `width`, `height`, `margin`, `center`, `css`, `highlightTheme`, `chartColors`, `mermaid` |
| Motion | `transitions`, `transition`, `transitionSpeed`, `backgroundTransition` |
| Content | `vars`, `citations`, `footnotes`, `extensions`, `dateFormat`, `mathEngine`, `enableLinks`, `slideYaml`, `scripts` |
| Presenting | `timeForPresentation`, `toolbar`, `noteSteps`, `controls`, `autoSlide`, `loop` |
| Printing | `pdfMaxPagesPerSlide`, `pdfSeparateFragments` |
<!--style class="compact full"-->

All others are passed on to [reveal.js](https://revealjs.com/config/).

---
<!--slide sections=none-->

### Extensions

This slide has no section names, with `<!--slide sections=none-->`.

- **Built in**: citation keys, captions, whiteboard, slide menu, laser pointer, phone remote
- **Your own**: a script in the extensions folder can change Markdown, add components and filters, or react to keys
- **Other plugins** can add theirs

Each can be turned off and changed in the settings, or for one deck.

---

### An extension of your own

```js
module.exports = {
    name: "Applause",
    filters: () => ({ shout: (value) => `${value}!` }),
    speaker: true, // also in the speaker view
    browser({ onKey, notify, send, onMessage }) {
        onMessage(notify);
        onKey("A", "Applause", () => send("Well done"));
    },
};
```

This is a whole one: `{{ title | shout }}`, and <kbd>A</kbd> shows a message in the other window.

---

### Help while you write

- Suggestions after `<!--`, `{{`, `theme:`, `template=` and `[@`
- The result of a value next to it, and commands in color
- <kbd>Ctrl</kbd> + click opens a template, component or paper
- Problems of a slide show in the preview, with their line

**For AI agents**, two skills come with the plugin: one writes decks, and one turns a PowerPoint file into a theme.

---
<!--slide skip=true-->

### Hidden

This slide is left out, with `<!--slide skip=true-->`.

---
<!--slide template=section agenda=true-->

## Share

---

### From Obsidian

| In the preview or as a command | Result |
| --- | --- |
| Button **Open in browser** | Present in your browser |
| Button **Open speaker view** | The slides, and a window for you |
| Command **Print active presentation** | Pages for a PDF |
| Command **Export … as HTML** | A folder for offline or a website |
| Command **Connect phone as remote** | A code for your phone |
<!--style class="compact full"-->

A slide in any other note:

````markdown
```slide
{ slide: [[Talk]], page: 7 }
```
````
<!--style font-size="0.6em"-->

---

### Without Obsidian

| `node cli.js …` | Effect |
| --- | --- |
| `serve Talk.md` | Show a deck, and reload it when files change |
| `check Talk.md` | List problems |
| `pictures Talk.md` | Save every slide as an image |
| `build Talk.md` | A folder that works offline |
| `build --site A.md B.md` | A website with a start page |
| `install Talk.md` | Get the themes that a deck names on GitHub |
<!--style class="compact full"-->

`cli.js` is in the folder of the plugin.

---

### From a GitHub repository

The repository only has `Slides.md`, its images and this file. GitHub builds the website with every push. The theme can be in another repository, and nothing has to be installed.

```yaml
# .github/workflows/slides.yml
on:
  push: { branches: [main] }
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  slides:
    uses: muelphil/obsidian-slides-plus/.github/workflows/publish.yml@main
    with:
      decks: Slides.md
```
<!--style font-size="0.52em"-->

---
<!--slide template=statement clear=h2-->

Press **S**, **M** or **W** and try it.
