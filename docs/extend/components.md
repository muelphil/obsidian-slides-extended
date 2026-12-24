# Make a component

A component is a note in your components folder. Choose the folder in **Settings → Authoring → Components folder**. This is `stat.md`:

```markdown
---
description: Large number with a label
props:
  value: 0
  label: ""
---
<div class="stat"><b>{{ props.value }}</b><br>{{ props.label }}</div>
```

The name of the note is the name of the command:

```slides
### Harvest

<!--columns-->
<!--slot left-->
<!--stat value="12%" label="growth"-->
<!--slot right-->
<!--stat value="51" label="plots"-->
<!--slotend-->
<!--columns-end-->
```

## Properties

| Property | Meaning |
| --- | --- |
| `description` | Shown in suggestions |
| `props` | Arguments, with their defaults, or with `default`, `description` and `values` to choose from |
| `positional: source` | This argument needs no name, as in `<!--cite [[Paper]]-->` |
| `slots` | Names of the places it has |
| `inline: true` | Can be used inside a line of text |
| `aliases` | Other names |
| `inject` | Values to compute first: `paper: props.source \| obs.cite` |

An argument that is not listed below `props` is reported as a mistake.

## Slots

`{{ slots.default }}` is everything between `<!--name-->` and `<!--name-end-->`, and `{{ slots.left }}` is the part after `<!--slot left-->`:

```markdown
---
description: Text next to a wide margin note
slots: [default, note]
props:
  class: ""
  style: ""
---
<div class="with-note {{ props.class }}" style="{{ props.style }}">
<div>

{{ slots.default }}

</div>
<aside {{ slotAttributes.note }}>

{{ slots.note }}

</aside>
</div>
```

`slotAttributes.note` holds the classes and CSS that an author gives the slot. Keep the empty lines around slots, so that Markdown inside them works.

## Change a built-in one

Click a component's name in the editor to open it, then **Customize** to copy it to your folder. The first one found is used:

1. `components` in the theme of the slide
2. Your components folder
3. The built-in ones

Do not edit files in the plugin's folder. Updates replace them.
