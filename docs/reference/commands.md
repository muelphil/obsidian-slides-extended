# Commands

Commands are written `<!--name argument=value-->`, or `{% name argument=value %}` with [Liquid tags](/guide/values#liquid-tags).

| Command | Effect |
| --- | --- |
| `<!--slide template=toc-->` | [Settings of the slide](/guide/slides#settings-of-a-slide) |
| `<!--set accent="#07a"-->` | Values from this slide on |
| `<!--style class="muted" color=red-->` | Classes, CSS and attributes for the element above |
| `<!--mermaid fontSize="26px"-->` | Options for the diagrams on this slide |
| `<!--if x-->` … `<!--elseif y-->` … `<!--else-->` … `<!--ifend-->` | Condition |
| `<!--for item in list-->` … `<!--else-->` … `<!--forend-->` | Loop. `else` is for an empty list |
| `<!--cite [[Paper]]-->`, `[@key, p. 3]` | [Citation](/guide/references) |
| `[^1]`, `^[Text]` | [Footnote](/guide/references#footnotes) |
| `<!--name-->` … `<!--slot left-->` … `<!--slotend-->` … `<!--name-end-->` | [Component](/reference/components) |

## Arguments

| Written as | Is |
| --- | --- |
| `class=card` | A word |
| `gap="2em"` | Text. It may contain `{{ values }}` |
| `depth=3`, `even=true` | A number, yes or no |
| `depth={vars.depth}` | An expression |
| `[[Paper]]` | A link to a note |

## In Obsidian

| Command | Effect |
| --- | --- |
| Show slide preview | Open or close the preview |
| Reload slide preview | Load everything again |
| Print active presentation | Pages for a PDF |
| Export active presentation as HTML | A folder that works offline |
| Connect phone as remote | A code that turns your phone into a [remote](/guide/presenting#phone-as-a-remote) |
| Start slide preview server, Stop slide preview server | For **Start automatically** turned off |
