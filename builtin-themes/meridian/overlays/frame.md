---
description: Sections, slide number and progress
---
<!--if vars.sections == 'top'-->
<header class="mr-header">
<!--sections level=2-->
</header>
<!--ifend-->
<footer class="mr-footer">
<!--if vars.sections == 'bottom' or vars.sections == true-->
<!--sections level=2-->
<!--ifend-->
<div class="mr-page">{{ slide.number }}</div>
<div class="mr-progress" style="width: {{ slide.progress | percent }}"></div>
</footer>
