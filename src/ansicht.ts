// Anzeige im Schreibmodus (Live-Vorschau): Tags verstecken, Inhalt formatiert zeigen,
// und Tippen, Löschen, Enter in formatiertem Text sauber halten.
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { Annotation, EditorSelection, EditorState, StateEffect, Transaction, findClusterBreak, type Extension, type Range, type TransactionSpec } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';
import { editorLivePreviewField } from 'obsidian';
import { brauchtOrdnung, istUnserHtml, parse, schreibeSicher, unterschied, type Attrs, type Zeile } from './modell.ts';
import { lesbar, type RGB } from './farbe.ts';

export const eigen = Annotation.define<boolean>();
export const neuZeichnen = StateEffect.define<null>();

/** Von main.ts gesetzt: Hintergrund des Designs und ob Farben angepasst werden. */
export const anzeige: { hintergrund: RGB; anpassen: boolean; an: boolean } = { hintergrund: [255, 255, 255], anpassen: true, an: true };

export function stilAus(a: Attrs): string {
	const s: string[] = [];
	if (a.c) s.push('color:' + (anzeige.anpassen ? lesbar(a.c, anzeige.hintergrund) : a.c));
	if (a.bg !== undefined) s.push('background-color:' + (a.bg || 'var(--text-highlight-bg)'));
	const linien = [a.u ? 'underline' : '', a.s ? 'line-through' : ''].filter(Boolean).join(' ');
	if (linien) s.push('text-decoration-line:' + linien);
	if (a.gr) s.push('font-size:1.25em');
	if (a.b) s.push('font-weight:var(--bold-weight,700)');
	if (a.i) s.push('font-style:italic');
	return s.join(';');
}

interface Tag {
	von: number;
	bis: number;
	auf: boolean;
	pv: number; // Partner von
	pb: number; // Partner bis
	a?: Attrs;
}
const LEER: Tag[] = [];
const zwischenspeicher = new Map<string, Tag[]>();
function tagsDerZeile(text: string): Tag[] {
	if (!text.includes('<')) return LEER;
	let t = zwischenspeicher.get(text);
	if (t) return t;
	const z = parse(text);
	t = z.marken
		.filter((m) => m.html)
		.map((m) => {
			const pv = z.marken[m.partner].von;
			let a = m.a;
			if (m.auf && a) {
				// Obsidian zeichnet Fett und Kursiv innerhalb von HTML nicht selbst: aus dem ersten Zeichen übernehmen
				const erstes = z.z.find((c) => c.pos >= m.bis && c.pos < pv);
				if (erstes) {
					a = { ...a };
					if (erstes.a.b) a.b = true;
					if (erstes.a.i) a.i = true;
					if (erstes.a.s) a.s = true;
					if (erstes.a.bg === '' && a.bg === undefined) a.bg = '';
				}
			}
			return { von: m.von, bis: m.bis, auf: m.auf, pv, pb: z.marken[m.partner].bis, a };
		});
	if (zwischenspeicher.size > 4000) zwischenspeicher.clear();
	zwischenspeicher.set(text, t);
	return t;
}

export function istCode(state: EditorState, pos: number): boolean {
	const name = syntaxTree(state).resolveInner(pos, 1).type.name;
	return /codeblock|frontmatter|hmd-comment|math/i.test(name);
}

function livePreview(state: EditorState): boolean {
	return anzeige.an && state.field(editorLivePreviewField, false) === true;
}

const VERSTECKT = Decoration.replace({});

function baue(view: EditorView): { deko: DecorationSet; atome: DecorationSet } {
	if (!livePreview(view.state)) return { deko: Decoration.none, atome: Decoration.none };
	const alle: Range<Decoration>[] = [];
	const atome: Range<Decoration>[] = [];
	const doc = view.state.doc;
	for (const { from, to } of view.visibleRanges) {
		let pos = from;
		while (pos <= to) {
			const line = doc.lineAt(pos);
			const tags = tagsDerZeile(line.text);
			if (tags.length && !istCode(view.state, line.from)) {
				for (const t of tags) {
					const r = VERSTECKT.range(line.from + t.von, line.from + t.bis);
					alle.push(r);
					atome.push(r);
					if (t.auf && t.a && t.pv > t.bis) {
						const stil = stilAus(t.a);
						if (stil) alle.push(Decoration.mark({ attributes: { style: stil }, class: t.a.bg !== undefined ? 'evl-f evl-marker' : 'evl-f' }).range(line.from + t.bis, line.from + t.pv));
					}
				}
			}
			pos = line.to + 1;
		}
	}
	return { deko: Decoration.set(alle, true), atome: Decoration.set(atome, true) };
}

const anzeigePlugin = ViewPlugin.fromClass(
	class {
		deko: DecorationSet;
		atome: DecorationSet;
		constructor(view: EditorView) {
			const b = baue(view);
			this.deko = b.deko;
			this.atome = b.atome;
		}
		update(u: ViewUpdate) {
			const lp = u.startState.field(editorLivePreviewField, false) !== u.state.field(editorLivePreviewField, false);
			if (u.docChanged || u.viewportChanged || lp || u.transactions.some((t) => t.effects.some((e) => e.is(neuZeichnen))) || syntaxTree(u.startState) !== syntaxTree(u.state)) {
				const b = baue(u.view);
				this.deko = b.deko;
				this.atome = b.atome;
			}
		}
	},
	{ decorations: (v) => v.deko }
);

// ---------- Eingaben sauber halten ----------

interface AbsTag {
	von: number;
	bis: number;
	auf: boolean;
	pv: number;
	pb: number;
	src: string;
}
function absTags(state: EditorState, zeile1: number, zeile2: number): AbsTag[] {
	const out: AbsTag[] = [];
	for (let nr = zeile1; nr <= zeile2; nr++) {
		const line = state.doc.line(nr);
		const tags = tagsDerZeile(line.text);
		if (!tags.length || istCode(state, line.from)) continue;
		for (const t of tags) out.push({ von: line.from + t.von, bis: line.from + t.bis, auf: t.auf, pv: line.from + t.pv, pb: line.from + t.pb, src: line.text.slice(t.von, t.bis) });
	}
	return out;
}

function hatLeeresPaar(z: Zeile): boolean {
	for (const m of z.marken) {
		if (!m.html || !m.auf) continue;
		const ende = z.marken[m.partner].von;
		if (!z.z.some((c) => c.pos >= m.bis && c.pos < ende)) return true;
	}
	return false;
}

/** Pfeiltasten: Führt ein Schritt nur über versteckte Tags, geht die Schreibmarke ein Zeichen weiter, damit sie sich sichtbar bewegt. */
function ueberspringe(tr: Transaction): Transaction | TransactionSpec {
	const st = tr.startState;
	if (!tr.selection || !tr.isUserEvent('select') || tr.isUserEvent('select.pointer') || !livePreview(st)) return tr;
	const alt = st.selection;
	const neu = tr.selection;
	if (alt.ranges.length !== 1 || neu.ranges.length !== 1 || !alt.main.empty || !neu.main.empty) return tr;
	const a = alt.main.head;
	const b = neu.main.head;
	if (a === b) return tr;
	const line = st.doc.lineAt(a);
	if (b < line.from || b > line.to) return tr;
	const tags = absTags(st, line.number, line.number);
	if (!tags.length) return tr;
	let p = Math.min(a, b);
	const ende = Math.max(a, b);
	for (let weiter = true; weiter && p < ende; ) {
		weiter = false;
		for (const t of tags) {
			if (t.von === p && t.bis <= ende) {
				p = t.bis;
				weiter = true;
			}
		}
	}
	if (p !== ende) return tr; // es lag sichtbarer Text dazwischen
	let ziel = b;
	if (b > a && b < line.to) ziel = line.from + findClusterBreak(line.text, b - line.from, true);
	else if (b < a && b > line.from) ziel = line.from + findClusterBreak(line.text, b - line.from, false);
	if (ziel === b) return tr;
	// nicht mitten in einem weiteren Tag landen
	for (const t of tags) if (ziel > t.von && ziel < t.bis) ziel = b > a ? t.bis : t.von;
	return { selection: EditorSelection.cursor(ziel), effects: tr.effects, userEvent: tr.annotation(Transaction.userEvent), scrollIntoView: true };
}

function filtere(tr: Transaction): Transaction | TransactionSpec | TransactionSpec[] {
	if (!tr.docChanged && !tr.annotation(eigen)) return ueberspringe(tr);
	if (!tr.docChanged || tr.annotation(eigen)) return tr;
	const st = tr.startState;
	if (!livePreview(st)) return tr;
	if (tr.isUserEvent('undo') || tr.isUserEvent('redo')) return tr;
	const ev = tr.annotation(Transaction.userEvent);
	if (!ev) return tr; // fremde Änderungen (Sync, andere Programme) nie anfassen
	let groesse = 0;
	let anzahl = 0;
	tr.changes.iterChanges((fa, ta, fb, tb) => {
		groesse += ta - fa + (tb - fb);
		anzahl++;
	});
	if (groesse > 50000 || anzahl > 50) return tr;
	const doc = st.doc;
	const nutzer = tr.isUserEvent('input') || tr.isUserEvent('delete');

	// Schritt 1: Tags beim Löschen erhalten, bei Zeilenumbruch schließen und neu öffnen
	interface Ae { fa: number; ta: number; fb: number; tb: number; ins: string; pre: string; reop: string; kept: string }
	const aes: Ae[] = [];
	let anders = false;
	let spec1: TransactionSpec | null = null;
	if (nutzer) {
		tr.changes.iterChanges((fa, ta, fb, tb, ins) => {
			const ae: Ae = { fa, ta, fb, tb, ins: ins.toString(), pre: '', reop: '', kept: '' };
			const l1 = doc.lineAt(fa);
			const l2 = doc.lineAt(ta);
			if (l2.number - l1.number <= 300) {
				const tags = absTags(st, l1.number, l2.number);
				if (tags.length) {
					const behalten = tags.filter((t) => t.von >= fa && t.bis <= ta && !(t.pv >= fa && t.pb <= ta));
					ae.kept = behalten.map((t) => t.src).join('');
					if (ae.ins.includes('\n')) {
						const offen = tags.filter((t) => t.auf && t.bis <= fa && t.pv >= fa);
						ae.pre = offen.slice().reverse().map((t) => doc.sliceString(t.pv, t.pb)).join('');
						ae.reop = offen.map((t) => t.src).join('');
					}
					if (ae.kept || ae.pre) anders = true;
				}
			}
			aes.push(ae);
		});
		const einzel = aes.length === 1 ? aes[0] : null;
		if (einzel && tr.isUserEvent('delete') && !einzel.ins && einzel.ta > einzel.fa && einzel.kept.length === einzel.ta - einzel.fa) {
			// Es würde nur ein verstecktes Tag gelöscht: stattdessen das sichtbare Zeichen daneben löschen
			const vor = !tr.isUserEvent('delete.forward');
			let p = vor ? einzel.fa : einzel.ta;
			const line = doc.lineAt(p);
			const tags = absTags(st, line.number, line.number);
			for (let weiter = true; weiter; ) {
				weiter = false;
				for (const t of tags) {
					if (vor && t.bis === p) {
						p = t.von;
						weiter = true;
					} else if (!vor && t.von === p) {
						p = t.bis;
						weiter = true;
					}
				}
			}
			let von = p;
			let bis = p;
			if (vor) {
				if (p > line.from) von = line.from + findClusterBreak(line.text, p - line.from, false);
				else if (line.from > 0) von = line.from - 1;
			} else {
				if (p < line.to) bis = line.from + findClusterBreak(line.text, p - line.from, true);
				else if (line.to < doc.length) bis = line.to + 1;
			}
			spec1 = von === bis ? { selection: st.selection } : { changes: { from: von, to: bis }, selection: EditorSelection.cursor(von), userEvent: ev, scrollIntoView: true };
			if (von === bis) return spec1;
		} else if (anders) {
			const ort = (q: number): number => {
				let d = 0;
				for (const ae of aes) {
					const len = ae.ins.length;
					if (q < ae.fb) break;
					if (q <= ae.tb) {
						const o = q - ae.fb;
						if (o === 0 && len > 0) return q + d;
						return ae.fb + d + ae.pre.length + o + (o === len ? ae.reop.length : 0);
					}
					d += ae.pre.length + ae.reop.length + ae.kept.length;
				}
				return q + d;
			};
			spec1 = {
				changes: aes.map((ae) => ({ from: ae.fa, to: ae.ta, insert: ae.pre + ae.ins + ae.reop + ae.kept })),
				selection: EditorSelection.create(tr.newSelection.ranges.map((r) => EditorSelection.range(ort(r.anchor), ort(r.head))), tr.newSelection.mainIndex),
				effects: tr.effects,
				userEvent: ev,
				scrollIntoView: tr.scrollIntoView,
			};
		}
	}

	// Schritt 2: geänderte Zeilen aufräumen (leere Tag-Paare weg, Markdown aus HTML herausholen)
	const t1 = spec1 ? st.update({ ...spec1, filter: false }) : tr;
	const neu = t1.newDoc;
	const zeilen = new Set<number>();
	t1.changes.iterChangedRanges((_fa, _ta, fb, tb) => {
		const a = neu.lineAt(fb).number;
		const b = neu.lineAt(tb).number;
		for (let nr = a; nr <= b && zeilen.size < 300; nr++) zeilen.add(nr);
	});
	const zurueck = t1.changes.invertedDesc;
	const aufraeumen: { from: number; to: number; insert: string }[] = [];
	for (const nr of zeilen) {
		const line = neu.line(nr);
		if (!line.text.includes('<')) continue;
		if (istCode(st, Math.min(doc.length, zurueck.mapPos(line.from, 1)))) continue;
		const z = parse(line.text);
		if (!brauchtOrdnung(z) && !hatLeeresPaar(z)) continue;
		const geschrieben = schreibeSicher(z);
		if (!geschrieben) continue;
		for (const c of unterschied(z, geschrieben)) aufraeumen.push({ from: line.from + c.von, to: line.from + c.bis, insert: c.text });
	}
	if (!aufraeumen.length) return spec1 ?? tr;
	return [spec1 ?? tr, { changes: aufraeumen, sequential: true }];
}

const eingabeFilter = EditorState.transactionFilter.of((tr) => {
	try {
		return filtere(tr);
	} catch (e) {
		console.error('Evergreen Toolbar: Eingabefilter', e);
		return tr;
	}
});

export function editorErweiterung(): Extension {
	return [anzeigePlugin, EditorView.atomicRanges.of((view) => view.plugin(anzeigePlugin)?.atome ?? Decoration.none), eingabeFilter];
}

/**
 * Obsidian ersetzt HTML im Schreibmodus durch einen starren Block. Für unsere Tags schalten wir das ab,
 * damit der Text normal bearbeitbar bleibt. Gibt eine Funktion zurück, die alles zurückstellt.
 */
export function obsidianEinbettungAbschalten(): () => void {
	const D = Decoration as unknown as { replace: (spec: unknown) => Decoration };
	const original = D.replace;
	const ersatz = function (this: unknown, spec: unknown): Decoration {
		try {
			const s = spec as { widget?: { html?: unknown }; block?: boolean } | undefined;
			if (anzeige.an && s && s.widget && typeof s.widget.html === 'string' && !s.block && istUnserHtml(s.widget.html)) return Decoration.mark({ class: 'evl-html' });
		} catch (e) {
			console.error('Evergreen Toolbar: Einbettung', e);
		}
		return original.call(this, spec);
	};
	D.replace = ersatz;
	return () => {
		if (D.replace === ersatz) D.replace = original;
	};
}
