---
description: Repeats the title on slides that continue a heading, as in “Results (2)”
props:
  from:
    default: 2
    description: Highest heading level that is continued
    values: ["1", "2", "3"]
inject:
  heading: "headings.h3.current | default(headings.h2.current) | default(headings.h1.current)"
---
<!--if heading.age > 0 and heading.level >= props.from-->
<h{{ heading.level }} class="se-continued">{{ heading.title }} <span class="se-continued-number">({{ heading.position }})</span></h{{ heading.level }}>
<!--ifend-->
