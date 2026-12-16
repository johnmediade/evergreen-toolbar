// Texte der Oberfläche in Englisch und Deutsch.
// Der Schlüssel ist der deutsche Text. Steht Obsidian auf Deutsch, wird er so gezeigt, sonst die englische Fassung.
// Neuer Text: im Code den deutschen Text in t(…) setzen und hier die englische Fassung ergänzen (ein Test prüft, dass keine fehlt).
// Diese Datei kommt ohne Obsidian aus, damit Kern, Import und Emoji-Suche allein testbar bleiben.

let deutsch = false;

/** Sprachcode von Obsidian, zum Beispiel 'de' oder 'en'. Alles außer Deutsch bekommt Englisch. */
export function setzeSprache(code: string | null | undefined): void {
	deutsch = /^de([-_]|$)/i.test(code ?? '');
}

export function istDeutsch(): boolean {
	return deutsch;
}

export const EN: Record<string, string> = {
	// Leiste
	'Formatierung': 'Formatting',
	'Einfügen: Tabelle, Trennlinie, Zitat, Bild, Emoji': 'Insert: table, divider, quote, image, emoji',
	'Einfügen': 'Insert',
	'Rückgängig': 'Undo',
	'Wiederholen': 'Redo',
	'Textstil: normaler Text oder Überschrift': 'Text style: normal text or heading',
	'Große Schrift an oder aus': 'Large text on or off',
	'Schriftfarbe': 'Text color',
	'Fett': 'Bold',
	'Kursiv': 'Italic',
	'Unterstrichen': 'Underline',
	'Durchgestrichen': 'Strikethrough',
	'Textmarker': 'Highlighter',
	'Aufzählung': 'Bullet list',
	'Nummerierung': 'Numbered list',
	'Checkliste': 'Checklist',
	'Link einfügen': 'Insert link',
	'Einrücken (in Listen)': 'Indent (in lists)',
	'Ausrücken (in Listen)': 'Outdent (in lists)',
	'Formatierung entfernen': 'Clear formatting',
	'{name}: zuletzt benutzte Farbe anwenden oder entfernen': '{name}: apply or remove the last used color',
	'{name}: Farbe wählen': '{name}: choose a color',
	'Ü': 'H',
	'Gelb (Standard)': 'Yellow (default)',
	'Farbe entfernen': 'Remove color',
	'Marker entfernen': 'Remove highlight',

	// Textstil
	'Normaler Text': 'Normal text',
	'Überschrift 1': 'Heading 1',
	'Überschrift 2': 'Heading 2',
	'Überschrift 3': 'Heading 3',
	'Überschrift 4': 'Heading 4',

	// Menü „Einfügen“
	'Tabelle': 'Table',
	'Trennlinie': 'Divider',
	'Zitat': 'Quote',
	'Bild oder Datei': 'Image or file',
	'Emoji suchen, zum Beispiel Feuer': 'Search emoji, for example fire',
	'Emoji suchen': 'Search emoji',
	'{name} einfügen': 'Insert {name}',
	'Treffer': 'Results',
	'Nichts gefunden. Versuch ein anderes Wort, zum Beispiel „Herz“ oder „Licht“.': 'Nothing found. Try another word, for example “heart” or “light”.',
	'Meine': 'Mine',
	'Zuletzt benutzt': 'Recently used',

	// Befehle
	'Checkliste an oder aus': 'Checklist on or off',
	'Trennlinie einfügen': 'Insert divider',
	'Schriftfarbe wählen': 'Choose text color',
	'Schriftfarbe: zuletzt benutzte anwenden': 'Text color: apply last used',
	'Textmarker wählen': 'Choose highlighter',
	'Textmarker: zuletzt benutzten anwenden': 'Highlighter: apply last used',
	'Textstil wählen (normaler Text, Überschrift)': 'Choose text style (normal text, heading)',
	'Evernote-Datei importieren (ENEX)': 'Import Evernote file (ENEX)',

	// Hinweise
	'Einrücken und Ausrücken geht nur in Listen.': 'Indent and outdent only work in lists.',
	'Das hat nicht geklappt. Die Notiz wurde nicht verändert.': 'That did not work. The note was not changed.',
	'Diese Funktion gibt es in dieser Obsidian-Version nicht.': 'This feature is not available in this version of Obsidian.',
	'Eine Zeile konnte nicht sicher formatiert werden und blieb unverändert.': 'One line could not be formatted safely and was left unchanged.',
	'{n} Zeilen konnten nicht sicher formatiert werden und blieben unverändert.': '{n} lines could not be formatted safely and were left unchanged.',
	'Bitte zuerst Text markieren.': 'Please select some text first.',

	// Link-Fenster
	'Bitte eine Adresse eintragen.': 'Please enter an address.',
	'Adresse': 'Address',
	'Zum Beispiel example.com': 'For example example.com',
	'Text': 'Text',
	'Was im Text stehen soll': 'What the note should show',
	'Abbrechen': 'Cancel',

	// Einstellungen
	'Schriftfarben': 'Text colors',
	'Diese Farben zeigt der Knopf „Schriftfarbe“. Ändere Name oder Farbe, lösche eine Farbe oder füge eine hinzu.': 'These colors appear under the “Text color” button. Change a name or color, delete a color or add one.',
	'Der erste Marker ist immer der gelbe Standard-Marker von Obsidian. Diese Farben kommen dazu.': 'The first highlighter is always the default yellow one from Obsidian. These colors are added to it.',
	'Emojis': 'Emojis',
	'Eigene Emojis': 'Your emojis',
	'Diese Emojis stehen im Menü „Einfügen“ ganz oben unter „Meine“. Einfach hintereinander eintippen oder einfügen.': 'These emojis appear at the top of the “Insert” menu under “Mine”. Just type or paste them one after another.',
	'zum Beispiel 💥 ⚡ 📖': 'for example 💥 ⚡ 📖',
	'Anzeige': 'Display',
	'Farben gut lesbar machen': 'Keep colors readable',
	'Passt zu helle oder zu dunkle Schriftfarben in der Anzeige an das helle oder dunkle Design an. Die Notiz selbst bleibt unverändert.': 'Adjusts text colors that are too light or too dark for the light or dark theme. Only the display changes, the note stays as it is.',
	'Farbigen Text wie in Evernote bearbeiten': 'Edit colored text like in a rich text editor',
	'An: Der Code der Formatierung bleibt beim Schreiben versteckt. Aus: Obsidian zeigt farbige Stellen als festen Block und blendet beim Hineinklicken den Code ein.': 'On: the formatting code stays hidden while you write. Off: Obsidian shows colored text as a fixed block and reveals the code when you click into it.',
	'iPhone': 'iPhone',
	'Knöpfe in die Leiste über der Tastatur legen': 'Add the buttons to the toolbar above the keyboard',
	'Trägt die Knöpfe dieser Leiste in Obsidians eigene Leiste über der Handy-Tastatur ein. Ändern kannst du das später unter Einstellungen → Werkzeugleiste.': 'Adds the buttons of this toolbar to Obsidian’s own toolbar above the phone keyboard. You can change this later under Settings → Toolbar.',
	'Jetzt eintragen': 'Add now',
	'Die Knöpfe sind eingetragen.': 'The buttons have been added.',
	'Das hat nicht geklappt. Bitte die Knöpfe unter Einstellungen → Werkzeugleiste von Hand hinzufügen.': 'That did not work. Please add the buttons by hand under Settings → Toolbar.',
	'Eigene Leiste auch auf dem iPhone oben zeigen': 'Also show the toolbar at the top on iPhone',
	'Normal aus: Auf dem iPhone nutzt du die Leiste über der Tastatur. Sie verdeckt keinen Text.': 'Off by default: on iPhone you use the toolbar above the keyboard. It does not cover any text.',
	'Evernote': 'Evernote',
	'Evernote-Datei importieren': 'Import Evernote file',
	'Liest eine ENEX-Datei aus Evernote und behält Farben, Marker, große Schrift und Unterstreichung. Bestehende Notizen werden nie überschrieben.': 'Reads an ENEX file from Evernote and keeps colors, highlights, large text and underline. Existing notes are never overwritten.',
	'Datei wählen …': 'Choose file …',
	'Name': 'Name',
	'Name der Farbe': 'Name of the color',
	'Wirklich löschen': 'Really delete',
	'Löschen': 'Delete',
	'Farbe hinzufügen': 'Add color',
	'Neue Farbe': 'New color',
	'Wirklich zurücksetzen': 'Really reset',
	'Auf Standard zurücksetzen': 'Reset to default',

	// Farbnamen
	'Rot': 'Red',
	'Orange': 'Orange',
	'Gelb': 'Yellow',
	'Grün': 'Green',
	'Türkis': 'Teal',
	'Blau': 'Blue',
	'Lila': 'Purple',
	'Pink': 'Pink',
	'Braun': 'Brown',
	'Grau': 'Gray',
	'Rosa': 'Rose',

	// Import
	'„{pfad}“ ist eine Datei, kein Ordner.': '“{pfad}” is a file, not a folder.',
	'Ohne Titel': 'Untitled',
	'{datei}: keine Notizen gefunden. Ist es eine ENEX-Datei?': '{datei}: no notes found. Is it an ENEX file?',
	'So bekommst du die Datei: In Evernote ein Notizbuch oder einzelne Notizen markieren, dann „Exportieren“ wählen und das Format ENEX nehmen.': 'How to get the file: select a notebook or single notes in Evernote, choose “Export” and pick the ENEX format.',
	'ENEX-Datei': 'ENEX file',
	'Du kannst mehrere Dateien auf einmal wählen.': 'You can choose several files at once.',
	'Gewählt: {dateien}': 'Selected: {dateien}',
	'Noch keine Datei gewählt.': 'No file selected yet.',
	'Zielordner': 'Target folder',
	'Ordner im Vault. Er wird angelegt, wenn es ihn noch nicht gibt.': 'Folder in your vault. It is created if it does not exist yet.',
	'Vorhandene Notizen überspringen': 'Skip existing notes',
	'An: Gibt es im Zielordner schon eine Notiz mit demselben Namen, bleibt sie unberührt. Aus: Die neue Notiz bekommt eine Nummer am Namen.': 'On: if the target folder already has a note with the same name, it is left untouched. Off: the new note gets a number added to its name.',
	'Schließen': 'Close',
	'Importieren': 'Import',
	'Bitte zuerst eine ENEX-Datei wählen.': 'Please choose an ENEX file first.',
	'Importiere: {titel} …': 'Importing: {titel} …',
	'Fertig: {neu} importiert, {uebersprungen} übersprungen, {fehler} Fehler. Ordner: {ordner}': 'Done: {neu} imported, {uebersprungen} skipped, {fehler} errors. Folder: {ordner}',
	'[verschlüsselter Text]': '[encrypted text]',
	// Eigenschaften der importierten Notiz
	'erstellt': 'created',
	'geändert': 'updated',
	'quelle': 'source',
};

/** Text in der Sprache von Obsidian. Platzhalter wie {name} werden aus werte gefüllt. */
export function t(de: string, werte?: Record<string, string | number>): string {
	const s = deutsch ? de : (EN[de] ?? de);
	return werte ? s.replace(/\{(\w+)\}/g, (ganz, k: string) => (k in werte ? String(werte[k]) : ganz)) : s;
}
