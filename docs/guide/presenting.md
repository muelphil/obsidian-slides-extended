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

The menu, the laser pointer and the overview work here, too. The audience sees the laser and the slide you choose, but not the menu, which covers only this window. The whiteboard only opens in the audience window.

`timeForPresentation: 45m` in the deck shows the time you have, and warns you before it is over.

### Notes in steps

`[click]` divides the notes of a slide:

```markdown
note:
First thing [click] second thing [click] third thing
```

All of it is there, and the part for now is white. Each click goes to the next part, and the last one to the next slide. If things appear on the slide with a click, they and the notes go together.

This only happens while the speaker view is open. Without it, the notes take no clicks. **Settings → Preview → Clicks in speaker notes** or `noteSteps: false` in a deck turns it off.

## Phone as a remote

Choose **Use your phone as a remote** below the next slide in the speaker view, or run **Connect phone as remote** in Obsidian, and scan the code. The phone shows the current slide, with buttons to go back and on below it. Touch the slide to point at something. Turn the phone sideways for a larger slide.

**Point by moving the phone** turns the phone into a laser pointer: hold the button and move the phone. Browsers only share the motion sensors over a secure connection, so your phone shows a warning the first time, because your computer signs that connection itself. Continue anyway.

- The code is only in the speaker view and in Obsidian, so that the audience cannot scan it. It works once, for ten minutes. A new code disconnects the other phone.
- The phone can move the slides and load what they show, but no other file of your vault.
- Phone and computer have to be in the same network. If the page does not open, allow Obsidian in the firewall. Networks of universities and hotels often keep devices apart. Connect the computer to the hotspot of your phone then.

**Settings → Extensions → Phone remote** hides the slide on the phone, or turns the remote off.

## Laser pointer

Press <kbd>Q</kbd> and move the mouse, in the presentation or in the speaker view. **Settings → Extensions → Laser pointer** has its size, color and key. It is off while you draw.

## Slide menu

Type a part of a heading or the number of a slide, and press <kbd>Enter</kbd>. Slides with the same title share a row, with a number for each of them.

## Whiteboard

<kbd>W</kbd> opens a blank page, and <kbd>D</kbd> draws on the slide itself. There is a pen, a marker, a black, a white and four other colors, an eraser that removes whole lines, <kbd>Ctrl</kbd>+<kbd>Z</kbd>, a button that clears the page and one that adds a page. Hold <kbd>Shift</kbd> for a straight line.

Drawings belong to their slide and are still there the next time. They are in a file next to the deck, `Talk.slides.json`. An export contains them, and in a PDF each whiteboard is a page after its slide. If you present on another device, they last until the window closes.

**Settings → Extensions → Whiteboard** changes the background, the pattern, and whether drawings are kept.

## PDF

Run **Print active presentation**. It opens the deck in your browser as pages, where you print to PDF. Choose *no margins* and turn on *background graphics*.

## A folder that works offline

Run **Export active presentation as HTML**. The folder contains an `index.html` and all files it needs. Open it on any computer or upload it to a website. The [command line](/reference/cli) exports several decks at once, and [GitHub can publish them](/guide/github) with every change.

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

The preview is a small web server on your computer that only your computer can reach. To move the slides with your phone, use the [remote](#phone-as-a-remote). To open the slides themselves on another device in the same network, set **Settings → Preview → Host** to `0.0.0.0`.

::: warning
The server can read every file in your vault, so everybody in the network can, too. Only do this in networks you trust, and change it back afterwards.
:::
