# Values and logic

## Values

Double braces print a value. A filter after `|` changes it:

```slides
---
author: John Doe
vars:
  sites: [North, South, West]
---
### Values

- Today is **{{ calendar.date | obs.format('D MMMM YYYY') }}**
- {{ author }} shows {{ slide.total }} slides
- We measured in {{ vars.sites | join(' and ') }}
- That makes {{ vars.sites.length }} sites

---

### Another slide

This is slide {{ slide.number }} of {{ slide.total }}.
```

### Dates

`{{ calendar.date }}` and dates in the properties, such as `date: 2026-05-13`, are printed in the format from **Settings → Authoring → Date format**. A deck can set its own with `dateFormat: D MMMM YYYY`, and `obs.format('MMMM')` changes a single one. [All letters](https://momentjs.com/docs/#/displaying/format/)

### Your own

They are below `vars`. They come from these places, and a later one wins:

1. The defaults file
2. The theme
3. The deck
4. `<!--set name=value-->`, from its slide on
5. `<!--slide name=value-->`, for one slide

[All values and filters](/reference/values)

## Conditions and loops

```slides
---
vars:
  sites: [North, South, West]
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
```

Conditions know `and`, `or`, `not`, `==`, `!=`, `<`, `>` and `in`. In a loop, `loop` has `index`, `first`, `last` and `length`.

## Liquid tags

Everything also works as a tag. This is the same slide:

```slides
---
vars:
  sites: [North, South, West]
---
### The same with tags

{% for site in sites %}
- {{ loop.index }}. {{ site }}{% if loop.last %} *(the last one)*{% endif %}
{% endfor %}
```

That holds for components, too: `{% columns %}` … `{% slot left %}` … `{% endcolumns %}`. Words from Liquid such as `elsif`, `assign` and `forloop.last` are understood. Filters take their arguments in parentheses, as in Jinja: `join(", ")`.

Other apps show tags, but hide comments. Turn tags off in **Settings → Authoring → Liquid tags** if you need `{% … %}` as text.

## Values in CSS

Values reach styles as variables: `var(--se-slide-number)`, `var(--se-h2-title)`, and `var(--se-accent)` for `vars.accent`.
