# Evergreen Toolbar

A fixed formatting toolbar for [Obsidian](https://obsidian.md), inspired by the editor bar in Evernote. Write and format notes with clicks instead of typing Markdown: text colors, highlights, headings and lists. It also imports Evernote files (ENEX) and keeps their colors.

![Evergreen Toolbar above a note with colored and highlighted text](docs/screenshot.png)

## What it does

- **A toolbar that stays in place** above every note: insert, undo and redo, text style, large text, text color, bold, italic, underline, strikethrough, highlighter, lists, checklist, link, indent and clear formatting.
- **Text colors and highlighters** with palettes you can edit in the settings. A second click on the same color removes it.
- **Colored text you can edit normally.** The formatting code stays hidden while you write.
- **Insert menu** with table, divider, quote, image or file, and about 220 emojis with search.
- **Evernote import (ENEX)** that keeps text colors, highlights, large text and underline. Existing notes are never overwritten.
- **Works on desktop, iPad and iPhone.** On iPhone the buttons can go into the toolbar above the keyboard.
- **English and German.** The plugin follows the language of Obsidian.
- **Light and dark themes.** Text colors are adjusted for contrast on screen only, the note keeps the color you chose.

Every action is also a command, so you can assign hotkeys.

## Your notes stay plain text

Nothing is stored outside the note. Without the plugin a note is still a readable Markdown file.

| Formatting | In the file |
|---|---|
| Headings, bold, italic, strikethrough, lists, checklist, link | normal Markdown |
| Highlighter, yellow (default) | `==text==` |
| Highlighter in a color | `<mark style="background:#4ade8066">text</mark>` |
| Text color | `<span style="color:#18a841">text</span>` |
| Large text | `<span style="font-size:1.25em">text</span>` |
| Underline | `<u>text</u>` |

Markdown always goes outside and HTML inside, for example `**<span style="color:#fc1233">text</span>**`, because Obsidian does not render Markdown inside HTML while you edit.

## Install

The plugin is not in the Obsidian community list. Install it by hand:

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/johnmediade/evergreen-toolbar/releases/latest).
2. In your vault, create the folder `.obsidian/plugins/evergreen-toolbar` and put the three files into it.
3. In Obsidian, open Settings → Community plugins and turn on “Evergreen Toolbar”.

Or use [BRAT](https://github.com/TfTHacker/obsidian42-brat) with the repository `johnmediade/evergreen-toolbar`.

On macOS you can also clone this repository and run `./install.command "/path/to/your/vault"`. It copies the three files from `plugin/` into the vault and touches nothing else.

## Build it yourself

You need [Node.js](https://nodejs.org) 22.18 or newer (the tests run the TypeScript files directly).

```bash
npm install
npm test
npm run build
```

The build writes the finished plugin to `plugin/`.

| File | Purpose |
|---|---|
| `src/modell.ts` | Core: reads a line into characters with attributes and writes it back. Checks every result by reading it again. No Obsidian needed, tested on its own. |
| `src/befehle.ts` | The toolbar actions and the link dialog. |
| `src/ansicht.ts` | Editing view: hides the tags and keeps delete, Enter and arrow keys clean inside formatted text. |
| `src/leiste.ts` | The toolbar, the insert menu and the color pickers. |
| `src/emojis.ts`, `src/emojis_en.ts` | Emoji groups with German and English search words. |
| `src/einstellungen.ts` | Settings page and default colors. |
| `src/enex.ts`, `src/importfenster.ts` | Evernote import. |
| `src/sprache.ts` | All interface texts in English and German. |

The code and its comments are written in German. Interface texts live in `src/sprache.ts`: the German text is the key, the English text is the value. A test fails if a text has no English version.

## Good to know

- Formatting never spans more than one line. Press Enter inside colored text and the color closes and reopens on the new line.
- If you copy only part of a colored passage, half a tag can come along. It shows up as visible text and can be deleted.
- Editing colored text without seeing the code relies on an unofficial hook into the Obsidian editor. If an Obsidian update removes it, you see the normal Obsidian behavior again. Your notes are not affected. You can turn this off in the settings.
- Very large ENEX files (several hundred MB with attachments) can run out of memory. Export in smaller parts.
- Not yet tested on a real iPhone or iPad, or with Obsidian Sync.

## License

[MIT](LICENSE)

Evernote is a trademark of its owner. This project is not affiliated with Evernote or Obsidian.
