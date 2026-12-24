---
description: Place content freely on the slide
slots:
  - default
props:
  drag:
    description: Width and height in %, e.g. 60 40
  drop:
    description: Left and top in %, or a named position
  flow:
    values:
      - col
      - row
  align:
    values:
      - left
      - right
      - center
      - justify
      - block
      - top
      - bottom
      - topleft
      - topright
      - bottomleft
      - bottomright
      - stretch
  pad:
    description: Inner spacing, e.g. 20px
  bg:
    description: Background color
  color:
    description: Text color
  border:
    description: CSS border
  class:
    description: CSS classes
  style:
    description: CSS for the outer element
---
<grid data-se-grid="" {{ attributes }}>

{{ slots.default }}

</grid>
