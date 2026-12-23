---
description: Distribute paragraphs over columns
slots:
  - default
props:
  even:
    values:
      - "true"
  left:
    description: Share of the left column
  right:
    description: Share of the right column
  gap:
    description: Space between columns in em
---
<split {{ attributes }}>

{{ slots.default }}

</split>
