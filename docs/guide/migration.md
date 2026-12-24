# Coming from Slides Extended

Slides++ grew out of Slides Extended, which grew out of Advanced Slides. Decks for either keep working.

## Moving over

1. Install Slides++ and turn it on. On its first start it takes over the settings of Slides Extended.
2. Turn Slides Extended off. Both use the same port, so only one can show slides at a time.
3. Assign your hotkeys again, because the commands have a new prefix.

## What is new

| Before | Now |
| --- | --- |
| `<grid drag="60 55" drop="5 10">` | `<!--grid drag="60 55" drop="5 10"-->` … `<!--grid-end-->` |
| `<split even>` | `<!--split even=true-->` … `<!--split-end-->` |
| `::: block` | `<!--block-->` … `<!--block-end-->` |
| `<!-- slide template="[[Template]]" -->` | `<!--slide template=name-->`, with templates in the theme |
| `<!-- element class="x" -->` | `<!--style class="x"-->` |
| `<% name %>`, `<%? name %>` | `{{ props.name }}`, `{{ slots.content }}` |
| `css:` in every deck | A [theme folder](/extend/themes) |

The old notation still works, and both can be in one deck. Other apps show `<grid>` tags as text or drop them, while they hide comments.

## What changed

- The plugin no longer downloads files when it starts. Everything is in `main.js`.
- Exported folders contain only the libraries that slides need, about a third of the size.
