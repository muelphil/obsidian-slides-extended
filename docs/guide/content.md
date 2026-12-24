# Text, media and code

Markdown on slides works as it does in Obsidian. This page shows what is special on slides.

## Text

```slides
### Text

**Bold**, *italic*, ~~crossed out~~ and ==highlighted== text, `code`, a [link](https://obsidian.md), and keys: <kbd>Ctrl</kbd> + <kbd>S</kbd>.

Emoji :seedling: and icons :fas_flask: by their names.

%%Comments like this one never show.%%

A larger introduction
<!--style class="lead"-->

A quiet remark
<!--style class="muted"-->
```

`<!--style …-->` changes the element **above** it. It takes classes, CSS properties and attributes: `<!--style class="lead" color="#0b6e75"-->`. The classes come from the theme, and the editor suggests them.

Icons are those of [Font Awesome](https://fontawesome.com/search?o=r&m=free): `:fas_flask:` is the solid icon *flask*, and `far` and `fab` are the regular ones and brands.

## Callouts

```slides
### Callouts

> [!tip] Tip
> For a better way.

> [!warning] Warning
> For things that go wrong.

> [!question] Only a title
```

## Images

```slides
![[ridge.jpg]] — An image with a caption

---

### Images with a size

![[ridge.jpg|500]]

`![[ridge.jpg|500]]`, or `|500x280` for both sides

---
<!--slide template=wide-->

![[plot.svg]]
```

Drawings of Excalidraw work when its setting *Auto-export SVG* or *PNG* is on.

## Video and sound

```slides
### Media

<!--columns widths="3fr 2fr"-->
<!--slot left-->
![[waves.mp4]]
<!--slot right-->
![[chime.mp3]]
<!--slotend-->
<!--columns-end-->
```

## Other notes

`![[Field notes]]` embeds a note, and `![[Field notes#Summary]]` one section of it. Links to notes show their text. With `enableLinks: true` in the deck, a click opens the note in Obsidian.

## Tables

```slides
### Tables

| Site  | Crop   | Growth |
| ----- | :----: | -----: |
| North | Barley |    12% |
| South | Oats   |     8% |
| West  | Rye    |     3% |
<!--style class="striped full"-->
```

## Code

Numbers behind the language highlight lines, one step after the other. Click into the slide and press <kbd>→</kbd>:

````slides
### Code

```python [1-2|4-6|8]
from statistics import mean
plots = {"North": [4.1, 4.6], "South": [3.2, 3.9]}

def growth(site):
    first, last = plots[site]
    return last / first - 1

print(mean(growth(site) for site in plots))
```
````

## Math

```slides
### Math

Inline, as in $s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i - \bar{x})^2$, or on its own:

$$
\hat{\beta} = (X^\top X)^{-1} X^\top y
$$
```

KaTeX renders formulas and works offline. `mathEngine: mathjax` supports more of LaTeX, but loads its fonts from the internet.
