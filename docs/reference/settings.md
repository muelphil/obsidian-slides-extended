# Settings

| Tab | Setting | Effect |
| --- | --- | --- |
| **Authoring** | Show results while writing | Values and citations show their result, except at the cursor |
| | Color commands by kind | Gray when off |
| | Liquid tags | Understand `{% … %}` |
| | Date format | For dates [without a format of their own](/guide/values#dates) |
| | Auto complete | Suggest commands, arguments, classes and HTML |
| | Components folder | [Your components](/extend/components), for all themes |
| | Papers folder | Where citations are looked up. Empty means everywhere |
| | Footnotes and citations | [Style and numbers](/guide/references#choose-a-style) for decks that set nothing |
| | Defaults file | Note or YAML file with [properties](/reference/properties) for all decks |
| | Slide separators | Regular expressions |
| **Themes** | Themes folder | [Your themes](/extend/themes) |
| | Default slide theme, highlight theme | For decks that name none, or `theme: default`. Meridian in new installations |
| | Assets directory | `css/`, `js/` and `html/` for decks without a theme folder |
| | Slides | Transitions on or off, their style, centering, math engine |
| **Diagrams** | Renderer | Pele or Mermaid |
| **Extensions** | Whiteboard, Laser pointer, More extensions | Turn the [built-in extensions](/extend/extensions#built-in) on and off, and change their options |
| | Your scripts | [Your extensions](/extend/extensions#write-one) |
| | Page scripts, Remote page scripts | JavaScript to load in every deck |
| **Preview** | Slide preview mode | Tab, split or sidebar |
| | Buttons in presentations | Appear in the corner when the mouse moves |
| | Clicks in speaker notes | [`[click]`](/guide/presenting#notes-in-steps) takes a click while the speaker view is open |
| | Auto reload | Follow changes |
| | Server | Port and [host](/guide/presenting#other-devices) |
| **Export** | Export directory | Folder in the vault |
| | Backup | Save the settings to a file, and load them |

The tabs **Themes** and **Diagrams** also list the values that the default theme and the defaults file set, with the file they come from.
