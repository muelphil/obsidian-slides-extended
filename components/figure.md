---
description: Image or diagram with a caption
slots:
  - default
  - caption
props:
  caption: ""
  class: ""
---
<figure class="se-figure {{ props.class }}">

{{ slots.default }}

<figcaption>

{{ slots.caption | default(props.caption) }}

</figcaption>
</figure>
