import { type Editor, MarkdownView, Notice, Platform, Plugin, getLanguage } from 'obsidian';
import { EditorView } from '@codemirror/view';
import { anzeige, editorErweiterung, neuZeichnen, obsidianEinbettungAbschalten } from './ansicht.ts';
import { checkliste, entferne, fokus, formatEntfernen, formatiere, istListe, linkEinfuegen, textEinfuegen, trennlinie, ueberschrift, zustand } from './befehle.ts';
import { EinstellungsSeite, leseEinstellungen, type Einstellungen } from './einstellungen.ts';
import { leseHintergrund, lesbar } from './farbe.ts';
import { ImportFenster, importiereInOrdner, type ImportErgebnis } from './importfenster.ts';
import { EinfuegenFenster, FarbFenster, Leiste, stile, stilMenue } from './leiste.ts';
import { normFarbe } from './modell.ts';
import { setzeSprache, t } from './sprache.ts';

type Art = 'c' | 'bg';

// Bis Version 1.2 hieß das Plugin „Evernote Leiste“. Einstellungen und Knöpfe von dort werden einmal übernommen.
const ALTE_ID = 'evernote-leiste';
const ALTE_BEFEHLE: Record<string, string> = {
	einfuegen: 'insert', stil: 'style', gross: 'large', farbe: 'color', 'farbe-letzte': 'color-last', fett: 'bold', kursiv: 'italic', unterstrichen: 'underline', durchgestrichen: 'strikethrough',
	marker: 'highlight', 'marker-letzter': 'highlight-last', checkliste: 'checklist', link: 'link', 'format-entfernen': 'clear-formatting', trennlinie: 'divider', import: 'import',
	'stil-0': 'style-0', 'stil-1': 'style-1', 'stil-2': 'style-2', 'stil-3': 'style-3', 'stil-4': 'style-4',
};

/** Sprache von Obsidian. getLanguage gibt es erst seit Obsidian 1.8, davor steht sie im lokalen Speicher (leer = Englisch). */
function obsidianSprache(): string {
	try {
		if (typeof getLanguage === 'function') return getLanguage();
		return window.localStorage.getItem('language') || 'en';
	} catch {
		return 'en';
	}
}

export default class EvergreenToolbar extends Plugin {
	einstellungen!: Einstellungen;
	private leisten = new Map<MarkdownView, Leiste>();
	private einbettungZurueck: (() => void) | null = null;
	private zustandGeplant = new Set<EditorView>();

	async onload(): Promise<void> {
		setzeSprache(obsidianSprache());
		this.einstellungen = leseEinstellungen((await this.loadData()) ?? (await this.vomVorgaenger()));
		this.anzeigeSetzen();
		this.einbettungZurueck = obsidianEinbettungAbschalten();
		this.registerEditorExtension(editorErweiterung());
		this.registerEditorExtension(
			EditorView.updateListener.of((u) => {
				if (u.selectionSet || u.docChanged || u.focusChanged) this.zustandZeigen(u.view);
			})
		);
		this.registerMarkdownPostProcessor((el) => this.leseansicht(el));
		this.addSettingTab(new EinstellungsSeite(this.app, this));
		this.befehleAnmelden();
		this.registerEvent(this.app.workspace.on('layout-change', () => this.leistenPflegen()));
		this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.leistenPflegen()));
		this.registerEvent(this.app.workspace.on('css-change', () => this.neuZeigen()));
		this.app.workspace.onLayoutReady(() => {
			this.neuZeigen();
			this.leistenPflegen();
		});
	}

	onunload(): void {
		this.einbettungZurueck?.();
		this.einbettungZurueck = null;
		for (const l of this.leisten.values()) l.zerstoere();
		this.leisten.clear();
		anzeige.an = false;
		this.editorenNeuZeichnen();
		for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-evl-farbe]'))) {
			el.style.color = el.dataset.evlFarbe ?? '';
			delete el.dataset.evlFarbe;
		}
	}

	/**
	 * Erster Start ohne eigene Einstellungen: die des Vorgängers übernehmen und seine Knöpfe in der Handy-Leiste umschreiben.
	 * Der Ordner des Vorgängers wird nur gelesen. Geht etwas schief, startet das Plugin mit den Standardwerten.
	 */
	private async vomVorgaenger(): Promise<unknown> {
		try {
			const pfad = `${this.app.vault.configDir}/plugins/${ALTE_ID}/data.json`;
			if (!(await this.app.vault.adapter.exists(pfad))) return null;
			const daten: unknown = JSON.parse(await this.app.vault.adapter.read(pfad));
			await this.saveData(daten);
			const vault = this.app.vault as unknown as { getConfig?: (k: string) => unknown; setConfig?: (k: string, v: unknown) => void };
			const knoepfe = vault.getConfig?.('mobileToolbarCommands');
			if (Array.isArray(knoepfe) && knoepfe.some((k) => typeof k === 'string' && k.startsWith(ALTE_ID + ':'))) {
				const neu = knoepfe.map((k: unknown) => {
					if (typeof k !== 'string' || !k.startsWith(ALTE_ID + ':')) return k;
					const alt = k.slice(ALTE_ID.length + 1);
					return `${this.manifest.id}:${ALTE_BEFEHLE[alt] ?? alt}`;
				});
				vault.setConfig?.('mobileToolbarCommands', neu);
			}
			return daten;
		} catch (e) {
			console.error('Evergreen Toolbar', e);
			return null;
		}
	}

	async speichern(): Promise<void> {
		await this.saveData(this.einstellungen);
		this.neuZeigen();
		this.leistenPflegen();
	}

	async onExternalSettingsChange(): Promise<void> {
		this.einstellungen = leseEinstellungen(await this.loadData());
		this.neuZeigen();
		this.leistenPflegen();
	}

	// ---------- Anzeige ----------

	private anzeigeSetzen(): void {
		anzeige.hintergrund = leseHintergrund(document);
		anzeige.anpassen = this.einstellungen.farbenAnpassen;
		anzeige.an = this.einstellungen.bearbeitenWieEvernote;
	}

	private editorenNeuZeichnen(): void {
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (!(leaf.view instanceof MarkdownView)) return;
			const cm = (leaf.view.editor as unknown as { cm?: EditorView }).cm;
			try {
				cm?.dispatch({ effects: neuZeichnen.of(null) });
			} catch (e) {
				console.error('Evergreen Toolbar', e);
			}
		});
	}

	private neuZeigen(): void {
		this.anzeigeSetzen();
		this.editorenNeuZeichnen();
		for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-evl-farbe]'))) this.farbeAnpassen(el);
		for (const l of this.leisten.values()) l.aktualisiere();
	}

	private farbeAnpassen(el: HTMLElement): void {
		const original = el.dataset.evlFarbe;
		if (!original) return;
		el.style.color = this.einstellungen.farbenAnpassen ? lesbar(original, anzeige.hintergrund) : original;
	}

	/** Leseansicht: Schriftfarben für hell und dunkel lesbar machen. */
	private leseansicht(el: HTMLElement): void {
		for (const s of Array.from(el.querySelectorAll<HTMLElement>('span[style], font[color]'))) {
			const roh = s.style.color || s.getAttribute('color') || '';
			const f = roh ? normFarbe(roh) : null;
			if (!f || f.length !== 7) continue;
			s.dataset.evlFarbe = f;
			this.farbeAnpassen(s);
		}
	}

	/** Zeigt an den Knöpfen der passenden Leiste, was an der Schreibmarke aktiv ist (gebündelt, höchstens einmal je Bild). */
	private zustandZeigen(cm: EditorView): void {
		if (this.zustandGeplant.has(cm)) return;
		this.zustandGeplant.add(cm);
		window.requestAnimationFrame(() => {
			this.zustandGeplant.delete(cm);
			try {
				for (const l of this.leisten.values()) {
					const haupt = (l.view.editor as unknown as { cm?: EditorView }).cm;
					// auch der kleine Editor einer Tabellenzelle gehört zur Leiste seiner Notiz
					if (haupt === cm || haupt?.dom.contains(cm.dom)) l.zeige(zustand(cm));
				}
			} catch (e) {
				console.error('Evergreen Toolbar', e);
			}
		});
	}

	private leistenPflegen(): void {
		const zeigen = !(Platform.isPhone && !this.einstellungen.leisteAmHandy);
		const gesehen = new Set<MarkdownView>();
		if (zeigen) {
			this.app.workspace.iterateAllLeaves((leaf) => {
				const v = leaf.view;
				if (!(v instanceof MarkdownView)) return;
				gesehen.add(v);
				let l = this.leisten.get(v);
				if (!l) {
					l = new Leiste(this, v);
					this.leisten.set(v, l);
					const cm = (v.editor as unknown as { cm?: EditorView }).cm;
					if (cm) this.zustandZeigen(cm);
				}
				if (l.el.parentElement !== v.containerEl) {
					const inhalt = v.containerEl.querySelector(':scope > .view-content');
					if (inhalt) v.containerEl.insertBefore(l.el, inhalt);
				}
				l.el.toggleClass('evl-aus', v.getMode() !== 'source');
			});
		}
		for (const [v, l] of this.leisten) {
			if (!gesehen.has(v)) {
				l.zerstoere();
				this.leisten.delete(v);
			}
		}
	}

	// ---------- Aktionen ----------

	/** Aktion aus der Leiste: macht zuerst die zugehörige Notiz aktiv. */
	tue(view: MarkdownView, aktion: string): void {
		if (this.app.workspace.getActiveViewOfType(MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
		this.tueEditor(view.editor, aktion);
	}

	tueEditor(editor: Editor, aktion: string): void {
		try {
			switch (aktion) {
				case 'undo': editor.undo(); break;
				case 'redo': editor.redo(); break;
				case 'fett': formatiere(editor, 'b', true); break;
				case 'kursiv': formatiere(editor, 'i', true); break;
				case 'durchgestrichen': formatiere(editor, 's', true); break;
				case 'unterstrichen': formatiere(editor, 'u', true); break;
				case 'gross': formatiere(editor, 'gr', true); break;
				case 'checkliste': checkliste(editor); break;
				case 'link': linkEinfuegen(this.app, editor); return;
				case 'entfernen': formatEntfernen(editor); break;
				case 'linie': trennlinie(editor); break;
				case 'tabelle': this.eingebaut('editor:insert-table'); return;
				case 'zitat': this.eingebaut('editor:toggle-blockquote'); break;
				case 'datei': this.eingebaut('editor:attach-file'); return;
				case 'aufzaehlung': this.eingebaut('editor:toggle-bullet-list'); break;
				case 'nummerierung': this.eingebaut('editor:toggle-numbered-list'); break;
				case 'einruecken':
				case 'ausruecken':
					if (!istListe(editor)) new Notice(t('Einrücken und Ausrücken geht nur in Listen.'));
					else this.eingebaut(aktion === 'einruecken' ? 'editor:indent-list' : 'editor:unindent-list');
					break;
			}
		} catch (e) {
			console.error('Evergreen Toolbar', e);
			new Notice(t('Das hat nicht geklappt. Die Notiz wurde nicht verändert.'));
		}
		fokus(editor);
	}

	private eingebaut(id: string): void {
		const befehle = (this.app as unknown as { commands?: { executeCommandById?: (id: string) => boolean } }).commands;
		if (!befehle?.executeCommandById || befehle.executeCommandById(id) === false) new Notice(t('Diese Funktion gibt es in dieser Obsidian-Version nicht.'));
	}

	/** farbe null = Farbe entfernen. Dieselbe Farbe noch einmal entfernt sie wieder. */
	farbe(view: MarkdownView, art: Art, farbe: string | null): void {
		if (this.app.workspace.getActiveViewOfType(MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
		this.farbeEditor(view.editor, art, farbe);
	}

	farbeEditor(editor: Editor, art: Art, farbe: string | null): void {
		try {
			if (farbe === null) entferne(editor, art);
			else {
				formatiere(editor, art, farbe);
				const e = this.einstellungen;
				const alt = art === 'c' ? e.letzteSchrift : e.letzterMarker;
				if (alt !== farbe) {
					if (art === 'c') e.letzteSchrift = farbe;
					else e.letzterMarker = farbe;
					void this.saveData(e);
					for (const l of this.leisten.values()) l.aktualisiere();
				}
			}
		} catch (err) {
			console.error('Evergreen Toolbar', err);
			new Notice(t('Das hat nicht geklappt. Die Notiz wurde nicht verändert.'));
		}
	}

	emoji(view: MarkdownView, zeichen: string): void {
		if (this.app.workspace.getActiveViewOfType(MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
		this.emojiEditor(view.editor, zeichen);
	}

	emojiEditor(editor: Editor, zeichen: string): void {
		try {
			textEinfuegen(editor, zeichen);
			const e = this.einstellungen;
			if (e.emojiZuletzt[0] !== zeichen) {
				e.emojiZuletzt = [zeichen, ...e.emojiZuletzt.filter((x) => x !== zeichen)].slice(0, 12);
				void this.saveData(e);
			}
		} catch (err) {
			console.error('Evergreen Toolbar', err);
			new Notice(t('Das hat nicht geklappt. Die Notiz wurde nicht verändert.'));
		}
	}

	einfuegenFenster(view: MarkdownView | null, editor?: Editor): void {
		const ed = editor ?? view?.editor;
		if (!ed) return;
		new EinfuegenFenster(
			this.app,
			this,
			(a) => this.tueEditor(ed, a),
			(z) => this.emojiEditor(ed, z)
		).open();
	}

	stil(view: MarkdownView, stufe: number): void {
		if (this.app.workspace.getActiveViewOfType(MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
		ueberschrift(view.editor, stufe);
	}

	stilMenue(view: MarkdownView, e: MouseEvent | null): void {
		stilMenue(this, view, e);
	}

	importOeffnen(): void {
		new ImportFenster(this.app, this).open();
	}

	/** Import ohne Fenster (für Skripte): Text einer ENEX-Datei in einen Ordner importieren. */
	importiereEnexText(xml: string, ordner: string, ueberspringen = true): Promise<ImportErgebnis> {
		return importiereInOrdner(this, xml, 'ENEX', ordner, ueberspringen);
	}

	// ---------- Befehle (auch für die Leiste über der Handy-Tastatur und für Tastenkürzel) ----------

	private befehleAnmelden(): void {
		const einfach: [string, string, string, string][] = [
			['bold', t('Fett'), 'bold', 'fett'],
			['italic', t('Kursiv'), 'italic', 'kursiv'],
			['underline', t('Unterstrichen'), 'underline', 'unterstrichen'],
			['strikethrough', t('Durchgestrichen'), 'strikethrough', 'durchgestrichen'],
			['large', t('Große Schrift an oder aus'), 'a-large-small', 'gross'],
			['checklist', t('Checkliste an oder aus'), 'list-checks', 'checkliste'],
			['link', t('Link einfügen'), 'link', 'link'],
			['clear-formatting', t('Formatierung entfernen'), 'remove-formatting', 'entfernen'],
		];
		for (const [id, name, icon, aktion] of einfach) this.addCommand({ id, name, icon, editorCallback: (editor) => this.tueEditor(editor, aktion) });
		this.addCommand({ id: 'insert', name: t('Einfügen: Tabelle, Trennlinie, Zitat, Bild, Emoji'), icon: 'circle-plus', editorCallback: (editor) => this.einfuegenFenster(null, editor) });
		this.addCommand({ id: 'divider', name: t('Trennlinie einfügen'), icon: 'minus', editorCallback: (editor) => this.tueEditor(editor, 'linie') });
		this.addCommand({ id: 'color', name: t('Schriftfarbe wählen'), icon: 'baseline', editorCallback: (editor) => new FarbFenster(this.app, this, 'c', (f) => this.farbeEditor(editor, 'c', f)).open() });
		this.addCommand({ id: 'color-last', name: t('Schriftfarbe: zuletzt benutzte anwenden'), icon: 'baseline', editorCallback: (editor) => this.farbeEditor(editor, 'c', this.einstellungen.letzteSchrift) });
		this.addCommand({ id: 'highlight', name: t('Textmarker wählen'), icon: 'highlighter', editorCallback: (editor) => new FarbFenster(this.app, this, 'bg', (f) => this.farbeEditor(editor, 'bg', f)).open() });
		this.addCommand({ id: 'highlight-last', name: t('Textmarker: zuletzt benutzten anwenden'), icon: 'highlighter', editorCallback: (editor) => this.farbeEditor(editor, 'bg', this.einstellungen.letzterMarker) });
		this.addCommand({
			id: 'style',
			name: t('Textstil wählen (normaler Text, Überschrift)'),
			icon: 'heading',
			editorCallback: (_editor, ctx) => {
				if (ctx instanceof MarkdownView) stilMenue(this, ctx, null);
			},
		});
		for (const s of stile()) this.addCommand({ id: 'style-' + s.stufe, name: s.name, icon: s.icon, editorCallback: (editor) => ueberschrift(editor, s.stufe) });
		this.addCommand({ id: 'import', name: t('Evernote-Datei importieren (ENEX)'), icon: 'import', callback: () => this.importOeffnen() });
	}

	/** Trägt die Knöpfe in Obsidians Leiste über der Handy-Tastatur ein. */
	handyLeisteEinrichten(): boolean {
		const vault = this.app.vault as unknown as { setConfig?: (k: string, v: unknown) => void };
		if (typeof vault.setConfig !== 'function') return false;
		const e = (id: string) => `${this.manifest.id}:${id}`;
		try {
			vault.setConfig('mobileToolbarCommands', [
				e('insert'), 'editor:undo', 'editor:redo', e('style'), e('large'), e('color'), e('bold'), e('italic'), e('underline'), e('strikethrough'), e('highlight'),
				'editor:toggle-bullet-list', 'editor:toggle-numbered-list', e('checklist'), e('link'), 'editor:indent-list', 'editor:unindent-list', e('clear-formatting'), 'editor:configure-toolbar',
			]);
			return true;
		} catch (err) {
			console.error('Evergreen Toolbar', err);
			return false;
		}
	}
}
