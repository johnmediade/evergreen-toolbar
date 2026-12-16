// Die Aktionen der Leiste. Jede Aktion ist genau ein Schritt im Rückgängig von Obsidian.
import { type App, type Editor, Modal, Notice, Setting } from 'obsidian';
import { EditorView } from '@codemirror/view';
import { EditorSelection, type ChangeSpec } from '@codemirror/state';
import { eigen, istCode } from './ansicht.ts';
import { hatAlle, index, kuerze, loescheAlles, parse, schreibeSicher, setze, unterschied, wortBei, type AttrKey, type Zeile } from './modell.ts';
import { t } from './sprache.ts';

/** Der Editor, in dem gerade geschrieben wird. In einer Tabelle ist das der kleine Editor der Zelle. */
function cmVon(editor: Editor): EditorView | null {
	const cm = (editor as unknown as { cm?: EditorView }).cm;
	if (!cm || !cm.state) return null;
	try {
		const fokus = cm.dom.ownerDocument.activeElement?.closest('.cm-editor');
		if (fokus && fokus !== cm.dom && cm.dom.contains(fokus)) {
			const zelle = EditorView.findFromDOM(fokus as HTMLElement);
			if (zelle) return zelle;
		}
	} catch {
		// dann eben der Haupteditor
	}
	return cm;
}

/** Steht die Schreibmarke gerade in einer Tabellenzelle? */
export function inTabellenzelle(editor: Editor): boolean {
	const haupt = (editor as unknown as { cm?: EditorView }).cm;
	const cm = cmVon(editor);
	return !!haupt && !!cm && cm !== haupt;
}

/** Gibt dem Editor den Fokus zurück, in dem gerade geschrieben wird. */
export function fokus(editor: Editor): void {
	const cm = cmVon(editor);
	if (cm) cm.focus();
	else editor.focus();
}

const TABELLENZEILE = /^\s*\|/;
const TRENNZEILE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

/** Teilt einen Bereich einer Tabellenzeile an den Spaltenstrichen, damit Formatierung nie über Zellen hinweg reicht. */
function zellen(text: string, von: number, bis: number): [number, number][] {
	const out: [number, number][] = [];
	let a = von;
	for (let i = von; i <= bis; i++) {
		if (i === bis || (text[i] === '|' && text[i - 1] !== '\\')) {
			if (i > a) out.push([a, i]);
			a = i + 1;
		}
	}
	return out;
}

function zeileHatStrich(z: Zeile, a: number, b: number): boolean {
	for (let i = a; i < b; i++) if (z.z[i].ch === '|') return true;
	return false;
}

interface Stueck {
	nr: number;
	a: number;
	b: number;
}

const MARKER: Partial<Record<AttrKey, string>> = { b: '**', i: '*', s: '~~', bg: '==' };

/** Sammelt die markierten Textstücke je Zeile. ganzeZeile: ohne Markierung die ganze Zeile statt nur das Wort nehmen. */
function sammle(cm: EditorView, ganzeZeile: boolean): { zeilen: Map<number, Zeile>; stuecke: Stueck[]; leereStelle: number | null } {
	const state = cm.state;
	const doc = state.doc;
	const zeilen = new Map<number, Zeile>();
	const stuecke: Stueck[] = [];
	let leereStelle: number | null = null;
	const hole = (nr: number): Zeile | null => {
		let z = zeilen.get(nr);
		if (z) return z;
		const line = doc.line(nr);
		if (istCode(state, line.from)) return null;
		z = parse(line.text);
		zeilen.set(nr, z);
		return z;
	};
	for (const r of state.selection.ranges) {
		if (r.empty) {
			const line = doc.lineAt(r.head);
			const z = hole(line.number);
			if (!z) continue;
			if (ganzeZeile && TABELLENZEILE.test(line.text)) {
				if (!TRENNZEILE.test(line.text)) {
					for (const [v, e] of zellen(line.text, z.praefix.length, line.length)) {
						const [a, b] = kuerze(z, ...index(z, v, e));
						if (b > a) stuecke.push({ nr: line.number, a, b });
					}
				}
				continue;
			}
			const w = ganzeZeile ? kuerze(z, 0, z.z.length) : wortBei(z, r.head - line.from);
			if (w && w[1] > w[0] && !(TABELLENZEILE.test(line.text) && zeileHatStrich(z, w[0], w[1]))) stuecke.push({ nr: line.number, a: w[0], b: w[1] });
			else if (state.selection.ranges.length === 1) leereStelle = r.head;
			continue;
		}
		const l1 = doc.lineAt(r.from).number;
		const l2 = doc.lineAt(r.to).number;
		for (let nr = l1; nr <= l2; nr++) {
			const line = doc.line(nr);
			const z = hole(nr);
			if (!z) continue;
			const von = Math.max(r.from - line.from, z.praefix.length);
			const bis = Math.min(r.to - line.from, line.length);
			if (bis <= von) continue;
			const tabelle = TABELLENZEILE.test(line.text);
			if (tabelle && TRENNZEILE.test(line.text)) continue;
			for (const [v, e] of tabelle ? zellen(line.text, von, bis) : [[von, bis] as [number, number]]) {
				const [a, b] = kuerze(z, ...index(z, v, e));
				if (b > a) stuecke.push({ nr, a, b });
			}
		}
	}
	return { zeilen, stuecke, leereStelle };
}

function schreibe(cm: EditorView, zeilen: Map<number, Zeile>): void {
	const doc = cm.state.doc;
	const changes: ChangeSpec[] = [];
	let abgelehnt = 0;
	for (const [nr, z] of zeilen) {
		const line = doc.line(nr);
		const neu = schreibeSicher(z);
		if (!neu) {
			abgelehnt++;
			continue;
		}
		if (neu.text === line.text) continue;
		for (const c of unterschied(parse(line.text), neu)) changes.push({ from: line.from + c.von, to: line.from + c.bis, insert: c.text });
	}
	if (abgelehnt) new Notice(abgelehnt === 1 ? t('Eine Zeile konnte nicht sicher formatiert werden und blieb unverändert.') : t('{n} Zeilen konnten nicht sicher formatiert werden und blieben unverändert.', { n: abgelehnt }));
	if (!changes.length) return;
	const cs = cm.state.changes(changes);
	const sel = EditorSelection.create(
		cm.state.selection.ranges.map((r) => (r.empty ? EditorSelection.cursor(cs.mapPos(r.head, 1)) : r.anchor <= r.head ? EditorSelection.range(cs.mapPos(r.anchor, 1), cs.mapPos(r.head, -1)) : EditorSelection.range(cs.mapPos(r.anchor, -1), cs.mapPos(r.head, 1)))),
		cm.state.selection.mainIndex
	);
	cm.dispatch({ changes: cs, selection: sel, annotations: eigen.of(true) });
}

/** Schaltet eine Eigenschaft für die Markierung um: haben alle Zeichen sie schon, wird sie entfernt. */
export function formatiere(editor: Editor, key: AttrKey, wert: string | true): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const { zeilen, stuecke, leereStelle } = sammle(cm, false);
	if (!stuecke.length) {
		const m = key === 'bg' && wert !== '' ? undefined : MARKER[key];
		if (leereStelle !== null && m) {
			// nichts markiert und kein Wort: Zeichenpaar setzen und dazwischen weiterschreiben
			cm.dispatch({ changes: { from: leereStelle, insert: m + m }, selection: EditorSelection.cursor(leereStelle + m.length) });
		} else new Notice(t('Bitte zuerst Text markieren.'));
		cm.focus();
		return;
	}
	let alle = true;
	for (const s of stuecke) if (hatAlle(zeilen.get(s.nr)!, s.a, s.b, key, wert) === 'nein') alle = false;
	for (const s of stuecke) setze(zeilen.get(s.nr)!, s.a, s.b, key, alle ? undefined : wert);
	schreibe(cm, zeilen);
	cm.focus();
}

/** Entfernt eine Eigenschaft (z. B. jede Schriftfarbe) aus der Markierung. */
export function entferne(editor: Editor, key: AttrKey): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const { zeilen, stuecke } = sammle(cm, false);
	if (!stuecke.length) new Notice(t('Bitte zuerst Text markieren.'));
	for (const s of stuecke) setze(zeilen.get(s.nr)!, s.a, s.b, key, undefined);
	schreibe(cm, zeilen);
	cm.focus();
}

export function formatEntfernen(editor: Editor): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const { zeilen, stuecke } = sammle(cm, true);
	for (const s of stuecke) loescheAlles(zeilen.get(s.nr)!, s.a, s.b);
	schreibe(cm, zeilen);
	cm.focus();
}

const BLOCK = /^(\s*(?:>\s?)*)((?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[^\]]\][ \t]+)?)?(#{1,6}[ \t]+)?/;

function zeilenDerAuswahl(cm: EditorView): number[] {
	const doc = cm.state.doc;
	const nrn = new Set<number>();
	for (const r of cm.state.selection.ranges) {
		const l1 = doc.lineAt(r.from).number;
		let l2 = doc.lineAt(r.to).number;
		if (l2 > l1 && doc.line(l2).from === r.to) l2--; // Markierung endet am Zeilenanfang
		for (let nr = l1; nr <= l2; nr++) if (!istCode(cm.state, doc.line(nr).from)) nrn.add(nr);
	}
	return [...nrn];
}

function ersetzeAnfang(cm: EditorView, baue: (m: RegExpExecArray, text: string) => string | null): void {
	const doc = cm.state.doc;
	let nrn = zeilenDerAuswahl(cm);
	if (nrn.length > 1) nrn = nrn.filter((nr) => doc.line(nr).text.trim() !== '');
	const changes: ChangeSpec[] = [];
	for (const nr of nrn) {
		const line = doc.line(nr);
		const m = BLOCK.exec(line.text)!;
		const neu = baue(m, line.text);
		if (neu !== null && neu !== m[0]) changes.push({ from: line.from, to: line.from + m[0].length, insert: neu });
	}
	if (!changes.length) return;
	const cs = cm.state.changes(changes);
	cm.dispatch({ changes: cs, selection: cm.state.selection.map(cs, 1), annotations: eigen.of(true) });
}

/** stufe 0 = normaler Text. Ein zweiter Klick auf dieselbe Stufe macht wieder normalen Text. */
export function ueberschrift(editor: Editor, stufe: number): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const doc = cm.state.doc;
	const nrn = zeilenDerAuswahl(cm);
	const schon = stufe > 0 && nrn.length > 0 && nrn.every((nr) => (BLOCK.exec(doc.line(nr).text)![3] ?? '').trim().length === stufe || doc.line(nr).text.trim() === '');
	const ziel = schon ? 0 : stufe;
	ersetzeAnfang(cm, (m) => m[1] + (ziel ? '#'.repeat(ziel) + ' ' : m[2] ?? ''));
	cm.focus();
}

export function checkliste(editor: Editor): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const doc = cm.state.doc;
	const nrn = zeilenDerAuswahl(cm).filter((nr) => doc.line(nr).text.trim() !== '');
	const istAufgabe = (t: string) => /\[[^\]]\][ \t]+$/.test(BLOCK.exec(t)![2] ?? '');
	const alle = nrn.length > 0 && nrn.every((nr) => istAufgabe(doc.line(nr).text));
	ersetzeAnfang(cm, (m, text) => (alle ? m[1] : istAufgabe(text) ? null : m[1] + '- [ ] '));
	cm.focus();
}

export function istListe(editor: Editor): boolean {
	const cm = cmVon(editor);
	if (!cm) return false;
	const doc = cm.state.doc;
	return zeilenDerAuswahl(cm).some((nr) => !!BLOCK.exec(doc.line(nr).text)![2]);
}

class LinkFenster extends Modal {
	private text: string;
	private adresse: string;
	private fertig: (text: string, adresse: string) => void;
	constructor(app: App, text: string, adresse: string, fertig: (text: string, adresse: string) => void) {
		super(app);
		this.text = text;
		this.adresse = adresse;
		this.fertig = fertig;
	}
	onOpen(): void {
		this.setTitle(t('Link einfügen'));
		const absenden = () => {
			let adr = this.adresse.trim();
			if (!adr) {
				new Notice(t('Bitte eine Adresse eintragen.'));
				return;
			}
			if (!/^[a-z][a-z0-9+.-]*:/i.test(adr) && /^[^\s/]+\.[^\s/]+/.test(adr)) adr = 'https://' + adr;
			this.close();
			this.fertig(this.text.trim() || adr, adr);
		};
		const enter = (el: HTMLInputElement) =>
			el.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' && !e.isComposing) {
					e.preventDefault();
					absenden();
				}
			});
		let adrFeld: HTMLInputElement | null = null;
		new Setting(this.contentEl).setName(t('Adresse')).setDesc(t('Zum Beispiel example.com')).addText((t) => {
			t.setPlaceholder('https://…').setValue(this.adresse).onChange((v) => (this.adresse = v));
			t.inputEl.type = 'url';
			enter(t.inputEl);
			adrFeld = t.inputEl;
		});
		new Setting(this.contentEl).setName(t('Text')).setDesc(t('Was im Text stehen soll')).addText((t) => {
			t.setValue(this.text).onChange((v) => (this.text = v));
			enter(t.inputEl);
		});
		new Setting(this.contentEl).addButton((b) => b.setButtonText(t('Abbrechen')).onClick(() => this.close())).addButton((b) => b.setButtonText(t('Link einfügen')).setCta().onClick(absenden));
		window.setTimeout(() => adrFeld?.focus(), 30);
	}
	onClose(): void {
		this.contentEl.empty();
	}
}

export function linkEinfuegen(app: App, editor: Editor): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const r = cm.state.selection.main;
	const doc = cm.state.doc;
	let von = r.from;
	let bis = r.to;
	if (doc.lineAt(von).number !== doc.lineAt(bis).number) bis = doc.lineAt(von).to;
	const auswahl = doc.sliceString(von, bis);
	const istAdresse = /^(https?:\/\/|www\.)\S+$/i.test(auswahl.trim());
	new LinkFenster(app, istAdresse ? '' : auswahl, istAdresse ? auswahl.trim() : '', (text, adresse) => {
		const sauber = text.replace(/([\[\]\\])/g, '\\$1');
		const ziel = /[\s()]/.test(adresse) ? '<' + adresse + '>' : adresse;
		const neu = `[${sauber}](${ziel})`;
		// nur einfügen, wenn sich der Text an der Stelle nicht geändert hat
		if (cm.state.doc.length < bis || cm.state.doc.sliceString(von, bis) !== auswahl) {
			von = bis = cm.state.selection.main.head;
		}
		cm.dispatch({ changes: { from: von, to: bis, insert: neu }, selection: EditorSelection.cursor(von + neu.length), userEvent: 'input' });
		cm.focus();
	}).open();
}

export interface Zustand {
	b: boolean;
	i: boolean;
	s: boolean;
	u: boolean;
	gr: boolean;
	c: string | null;
	bg: string | null;
	stufe: number;
	liste: '' | 'punkt' | 'nummer' | 'aufgabe';
	zitat: boolean;
}

/** Was ist an der Schreibmarke aktiv? Für die Anzeige der Knöpfe. */
export function zustand(cm: EditorView): Zustand {
	const z: Zustand = { b: false, i: false, s: false, u: false, gr: false, c: null, bg: null, stufe: 0, liste: '', zitat: false };
	const r = cm.state.selection.main;
	const line = cm.state.doc.lineAt(r.from);
	if (line.length > 5000 || istCode(cm.state, line.from)) return z;
	const m = BLOCK.exec(line.text)!;
	z.zitat = m[1].includes('>');
	z.stufe = (m[3] ?? '').trim().length;
	if (m[2]) z.liste = /\[[^\]]\]/.test(m[2]) ? 'aufgabe' : /^\d/.test(m[2]) ? 'nummer' : 'punkt';
	const zeile = parse(line.text);
	if (!zeile.z.length) return z;
	const off = r.from - line.from;
	let idx: number;
	if (r.empty) {
		// beim Tippen zählt das Zeichen vor der Schreibmarke
		idx = zeile.z.findIndex((c) => c.pos >= off) - 1;
		if (idx === -2) idx = zeile.z.length - 1;
		if (idx < 0) idx = 0;
	} else {
		idx = zeile.z.findIndex((c) => c.pos >= off && !/\s/.test(c.ch));
		if (idx < 0) return z;
	}
	const a = zeile.z[idx].a;
	z.b = !!a.b;
	z.i = !!a.i;
	z.s = !!a.s;
	z.u = !!a.u;
	z.gr = !!a.gr;
	z.c = a.c ?? null;
	z.bg = a.bg ?? null;
	return z;
}

/** Trennlinie unter der aktuellen Zeile. Die Leerzeile davor ist nötig, sonst würde die Zeile darüber zur Überschrift. */
export function trennlinie(editor: Editor): void {
	const cm = cmVon(editor);
	if (!cm) return;
	const line = cm.state.doc.lineAt(cm.state.selection.main.head);
	const leer = line.text.trim() === '';
	const davorLeer = line.number === 1 || cm.state.doc.line(line.number - 1).text.trim() === '';
	const text = leer ? (davorLeer ? '---\n' : '\n---\n') : '\n\n---\n';
	const von = leer ? line.from : line.to;
	cm.dispatch({ changes: { from: von, to: line.to, insert: text }, selection: EditorSelection.cursor(von + text.length), annotations: eigen.of(true), scrollIntoView: true });
	cm.focus();
}

export function textEinfuegen(editor: Editor, text: string): void {
	const cm = cmVon(editor);
	if (!cm) return;
	cm.dispatch(cm.state.replaceSelection(text), { userEvent: 'input', scrollIntoView: true });
	cm.focus();
}
