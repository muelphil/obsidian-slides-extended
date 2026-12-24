---
description: Bar with all headings of a level and the active one
props:
  level:
    default: 2
    values:
      - "1"
      - "2"
      - "3"
  style:
    description: CSS for the outer element
---
<nav class="se-sections" style="{{ props.style }}">
<!--for item in headings["h" ~ props.level].items-->
<a class="se-section{{ item.active ? ' active' : item.past ? ' past' : '' }}" href="{{ item.href }}">{{ item.title }}</a>
<!--forend-->
</nav>
