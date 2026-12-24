---
description: First slide with title, subtitle, author and date
---
<!--slide class="mr-title has-dark-background" background-gradient="radial-gradient(90% 130% at 100% 0%, color-mix(in srgb, {{ vars.accent }} 62%, {{ vars.cover }}), {{ vars.cover }} 78%)" overlay=none-->
<div class="mr-title-text">
<div class="mr-h1" role="heading" aria-level="1">{{ headings.h1.current.title | default(deck.title) | default(slide.title) }}</div>
<div class="mr-subtitle">{{ deck.subtitle | default('') }}</div>
<div class="mr-byline">{{ [deck.author, deck.date, vars.event] | present | join(' · ') }}</div>
</div>
<div class="mr-title-extra">

{{ slots.content }}

</div>
