# Values and filters

## Values

| Value | Contains |
| --- | --- |
| `slide` | `number`, `total`, `title`, `progress` (0 to 1), `first`, `last` |
| `slides` | All slides, with `number`, `title`, `href` |
| `outline` | All headings, with `title`, `level`, `index`, `number`, `href`, `parent` |
| `headings.h2.current` | The current heading: `title`, `index`, `number`, `position` and `span` (slide of the heading, and how many it has), `active`, `children` |
| `headings.h2.items` | Headings of this level, for `h3` those of the current section |
| `deck` | Properties of the deck. `author` is short for `deck.author` |
| `vars` | [Your own values](/guide/values) |
| `theme.path` | Folder of the theme, for images |
| `calendar.date` | Today, in your [date format](/guide/values#dates) |
| `citations.slide`, `citations.all` | Cited papers, with `number`, `paper`, `locator`, `slides` |
| `footnotes.slide`, `footnotes.all` | Footnotes, with `number`, `text`, `slides` |
| `props`, `slots`, `slotAttributes` | In [components](/extend/components) and templates |

## Expressions

`a.b`, `list[0]`, `"text" ~ "joined"`, `x ? yes : no`, `+ - * /`, `== != < > <= >=`, `and or not in`.

A filter applies to the value right before it, so `vars.sites | length > 3` compares the length.

## Filters

| Filter | Result |
| --- | --- |
| `default("x")` | `x` when there is no value |
| `upper`, `lower`, `capitalize`, `trim` | Changed text |
| `replace("a", "b")`, `truncate(20)`, `split(",")` | |
| `length`, `first`, `last`, `slice(0, 3)` | Parts of a list or text |
| `join(", ")`, `sort("year")`, `reverse` | |
| `map("title")` | One property of every item |
| `where("year", 2024)` | Items with this property |
| `present`, `unique("title")` | Without empty or repeated items |
| `round(1)`, `percent`, `percent(200)` | Numbers |
| `obs.format("D MMMM YYYY")` | A date, in the [format of Moment](https://momentjs.com/docs/#/displaying/format/) |
| `obs.text` | Text of a `[[link]]` |
| `obs.cite` | The paper behind a link or key |
| `attribute` | Safe inside an HTML attribute |
| `json` | JSON |

[Extensions](/extend/extensions) can add more.
