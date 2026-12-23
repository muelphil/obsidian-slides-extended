# Writing slides

Slides are Markdown. Commands are HTML comments, so other apps hide them.
Values are written in double braces. Decks with the older `<% %>` and `<grid>`
syntax keep working.

## Commands on a slide

| Command | Effect |
| --- | --- |
| `<!--slide template=toc depth=3-->` | Template, `theme`, `overlay`, `class`, `bg`, or any value for this slide |
| `<!--slide clear=h2-->` | This slide belongs to no section |
| `<!--slide font-size=24 mood="calm"-->` | Text size and your own values, for this slide only |
| `<!--set accent="#07a"-->` | Values from this slide on |
| `<!--style class="compact striped"-->` | Classes or CSS for the element above |
| `<!--mermaid fontSize="26px"-->` | Options for the diagrams on this slide |
| `<!--if slide.last-->` … `<!--elseif …-->` … `<!--else-->` … `<!--ifend-->` | Conditions |
| `<!--for item in list-->` … `<!--forend-->` | Loops, with `loop.index`, `loop.first`, `loop.last` |
| `<!--cite [[Paper]]-->` or `[@key, p. 3]` | Citation |
| `[^1]` with `[^1]: Text`, or `^[Text]` | Footnote |

Arguments are text (`gap="2em"`), plain words (`class=card`) or expressions in
braces (`depth={vars.depth}`).

## Footnotes and citations

Both share their numbers and appear at the bottom of the slide. Definitions can
be on the slide, on any other slide, or after the last `---`.

```yaml
references:
  numbering: slide    # or deck, to count through all slides
  citations: text     # Zang (2024). Or footnote (a number), or both
  footer: true        # false leaves the bottom of the slides empty
```

Set this in the plugin's settings, the defaults file, a theme or a deck. The
last one wins. One citation can differ: `<!--cite [[Paper]] style=footnote-->`.
A footnote can be a citation, as in `^[[@key, p. 3]]`.

`<!--references-->` lists everything in the deck, for example on the last slide.
Its arguments are `show=citations`, `show=footnotes`, `slides=true` and
`columns=2`. Combine it with `footer: false` to show notes only there.

As values, `references.slide` and `references.all` are lists of entries with
`kind`, `number`, `text`, `paper`, `locator` and `slides`.

## Values

`{{ calendar.date | obs.format('D MMMM YYYY') }}`

- `slide`: `number`, `total`, `title`, `progress`, `first`, `last`
- `headings.h2.current`: `title`, `index`, `number`, `position`, `span`, `active`.
  The same exists for `h1` and `h3`
- `headings.h3.items`: H3 headings of the current section
- `outline`, `slides`: lists of all headings and all slides
- `deck`: properties of the note. `author` is short for `deck.author`
- `vars`: values from the defaults file, theme, deck, `set` and `slide`, in that order
- `theme.path`, `calendar.date`

A filter applies to the value right before it, as in `<!--if vars.sites | length > 3-->`.

Filters: `default`, `present`, `join`, `split`, `first`, `last`, `length`,
`slice`, `sort`, `reverse`, `map`, `where`, `upper`, `lower`, `capitalize`,
`trim`, `attribute`, `replace`, `truncate`, `round`, `percent`, `json`, `obs.format`, `obs.text`.

Slide values and `vars` also reach CSS, for example `var(--se-slide-number)`,
`var(--se-h2-title)` and `var(--se-accent)`.

## Components

```markdown
<!--columns widths="3fr 2fr"-->
<!--slot left-->
Text
<!--slot right-->
![[chart.png]]
<!--slotend-->
<!--columns-end-->
```

A slot takes classes and CSS for its box, so one quadrant can have its own color:
`<!--slot ne bg="#901a1e" color=white-->` or `<!--slot ne class=card-->`.

The end marker is always the name and `-end`. `<!--quadrants-->` has the slots
`nw`, `ne`, `sw` and `se`.

Built in: `grid`, `split`, `columns`, `quadrants`, `block`, `figure`, `toc`,
`sections`, `cite`, `footnotes`, `reference` (one entry) and `references`. They
are notes in the plugin's `components` folder. Click a name in the editor to see
one, and **Customize** to copy it to your components folder. The engine looks in
the theme, then in your folder, then at the built-in ones.

A component of your own is a note in the components folder or in a theme:

```markdown
---
description: Large number with a label
props:
  value: 0
  label: ""
---
<div class="stat"><b>{{ props.value }}</b> {{ props.label }}</div>
```

`slots.left` holds a named slot and `slots.default` everything outside of one.
`<div {{ slotAttributes.left }}>` gives its box the classes and CSS of the slot.
`positional: source` names the argument that needs no name. `inject` computes
values before the body runs, as in `paper: props.source | obs.cite`.

## Themes

A theme is a folder with `theme.yaml` in the themes folder. Use it with `theme: name`.

```yaml
name: mine
extends: ucph            # optional, everything not set here comes from it
css: css/mine.css
firstTemplate: title
defaultTemplate: default
overlay: frame           # stays in place while slides change
options: { width: 1600, height: 900 }
vars: { accent: "#901a1e" }
mermaid: { themeVariables: { fontSize: 20px } }
classes:                 # offered by completion in <!--style class="…"-->
  table: { compact: Smaller text and less padding }
```

`templates/`, `components/` and `overlays/` hold notes. Templates print the
slide with `{{ slots.content }}` and their arguments with `{{ props.name }}`.

Diagram options are merged in this order: defaults file, theme, deck,
`<!--mermaid-->` on the slide, then the front matter of the diagram.

## Extensions

A `.js` file in the extensions folder. It runs only after you turn it on in the
settings, because it has the same rights as a plugin. All parts are optional:

```js
module.exports = {
    name: "Example",
    before: (markdown, api) => markdown, // before commands are interpreted
    after: (markdown, api) => markdown, // before it becomes HTML
    components: [{ name: "hello", properties: {}, body: "Hello" }],
    filters: (api) => ({ shout: (value) => `${value}!` }),
    browser({ deck, options, onKey, onSlide }) {}, // while presenting
};
```

A deck sets options or turns one off with `extensions: { laser: { key: P } }`
or `extensions: { laser: false }`.

## Command line

`cli.js` is built next to `main.js` and needs only Node. Run it in the vault:

```powershell
node .obsidian/plugins/slides-extended/cli.js serve "Talk.md" --open
node .obsidian/plugins/slides-extended/cli.js check "Talk.md"
node .obsidian/plugins/slides-extended/cli.js build "Talk.md" --out export
```
