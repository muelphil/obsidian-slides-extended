# Present and share

## The preview

| Button | Effect |
| --- | --- |
| Open in browser | Present in your browser |
| Open speaker view | Notes, timer and the next slide |
| Show grid | Lines at every 10%, for [free placement](/guide/layout#free-placement). Only in the preview |
| Toggle edit mode | Outlines of everything on the slide. Drag to add a box. Only in the preview |
| Refresh slides | Load everything again |

The preview stays on its deck while you open other notes. **Rebind view to current note** changes the deck.

## Keys

| Key | Effect |
| --- | --- |
| <kbd>S</kbd> | Speaker view |
| <kbd>O</kbd> | Overview of all slides |
| <kbd>F</kbd> | Full screen |
| <kbd>M</kbd> | [Slide menu](#slide-menu) |
| <kbd>W</kbd> | [Whiteboard](#whiteboard) |
| <kbd>D</kbd> | Draw on the slide |
| <kbd>Q</kbd> | Laser pointer |
| <kbd>B</kbd> or <kbd>.</kbd> | Black screen |
| <kbd>?</kbd> | All other keys |

Most of them are buttons, too. They appear in the corner when you move the mouse. **Settings → Preview → Buttons in presentations** hides them.

## Speaker view

It has the current and the next slide, your notes, a clock and a timer. The button in the preview opens the slides and the speaker view as two windows in your browser. Move the slides to the projector. The windows follow each other, no matter where you press a key.

`timeForPresentation: 45m` in the deck shows the time you have, and warns you before it is over.

## Slide menu

Type a part of a heading or the number of a slide, and press <kbd>Enter</kbd>. Slides with the same title share a row, with a number for each of them.

## Whiteboard

<kbd>W</kbd> opens a blank page, and <kbd>D</kbd> draws on the slide itself. There is a pen, a marker, an eraser that removes whole lines, <kbd>Ctrl</kbd>+<kbd>Z</kbd>, a button that clears the page and one that adds a page. Hold <kbd>Shift</kbd> for a straight line.

Drawings belong to their slide and are still there the next time. They are in a file next to the deck, `Talk.slides.json`. An export contains them, and in a PDF each whiteboard is a page after its slide. If you present on another device, they last until the window closes.

**Settings → Extensions → Whiteboard** changes the background, the pattern, and whether drawings are kept.

## PDF

Run **Print active presentation**. It opens the deck in your browser as pages, where you print to PDF. Choose *no margins* and turn on *background graphics*.

## A folder that works offline

Run **Export active presentation as HTML**. The folder contains an `index.html` and all files it needs. Open it on any computer or upload it to a website. The [command line](/reference/cli) exports several decks at once.

## A slide in a note

````markdown
```slide
{
    slide: [[Talk]],
    page: 7
}
```
````

`page: 3/2` is the second slide below the third one.

## Other devices

The preview is a small web server on your computer that only your computer can reach. To open slides on a tablet or phone in the same network, set **Settings → Preview → Host** to `0.0.0.0`.

::: warning
The server can read every file in your vault, so everybody in the network can, too. Only do this in networks you trust, and change it back afterwards.
:::
