// Evernote-Export (ENEX) nach Markdown. Schreibt dasselbe Format wie die Leiste.
// Ohne Obsidian-Abhängigkeit, damit es sich allein testen lässt.
import { normFarbe, parse, schreibeSicher, serialisiere, klartext, type Attrs, type Z } from './modell.ts';
import { hexZuRgb } from './farbe.ts';
import { t as tx } from './sprache.ts';

export interface EnexAnhang {
	base64: string;
	mime: string;
	name: string;
}
export interface EnexNotiz {
	titel: string;
	erstellt: Date | null;
	geaendert: Date | null;
	tags: string[];
	quelle: string;
	enml: string;
	anhaenge: EnexAnhang[];
}
export interface DomLeser {
	parseFromString(text: string, typ: 'text/html'): Document;
}
export interface Optionen {
	/** Markerfarben der Leiste; Evernote-Marker werden der ähnlichsten zugeordnet. '' = gelber Standard. */
	marker: string[];
	/** Liefert für den Hash eines Anhangs den Text zum Einbetten, z. B. ![[bild.png]]. */
	anhang: (hash: string) => string | null;
}

function xmlText(s: string): string {
	return s
		.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
		.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, '&');
}
function feld(block: string, name: string): string {
	const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(block);
	return m ? xmlText(m[1].trim()) : '';
}
function datum(s: string): Date | null {
	const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(s);
	if (!m) return null;
	const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
	return isNaN(d.getTime()) ? null : d;
}

/** Liest die Notizen nacheinander aus dem Text einer ENEX-Datei. */
export function* leseEnex(xml: string): Generator<EnexNotiz> {
	let i = 0;
	for (;;) {
		const a = xml.indexOf('<note>', i);
		if (a < 0) return;
		const b = xml.indexOf('</note>', a);
		if (b < 0) return;
		const block = xml.slice(a, b);
		i = b + 7;
		const ic = block.indexOf('<content>');
		const ec = block.indexOf('</content>');
		let enml = '';
		if (ic >= 0 && ec > ic) {
			const roh = block.slice(ic + 9, ec);
			const teile = [...roh.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)].map((m) => m[1]);
			enml = teile.length ? teile.join('') : xmlText(roh);
		}
		const kopf = (ic >= 0 ? block.slice(0, ic) : block) + (ec >= 0 ? block.slice(ec) : '');
		const anhaenge: EnexAnhang[] = [];
		for (const r of kopf.matchAll(/<resource>([\s\S]*?)<\/resource>/g)) {
			const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(r[1]);
			if (!d) continue;
			anhaenge.push({ base64: d[1].replace(/\s+/g, ''), mime: feld(r[1], 'mime'), name: feld(r[1], 'file-name') });
		}
		const ohneAnhang = kopf.replace(/<resource>[\s\S]*?<\/resource>/g, '');
		yield {
			titel: feld(ohneAnhang, 'title'),
			erstellt: datum(feld(ohneAnhang, 'created')),
			geaendert: datum(feld(ohneAnhang, 'updated')),
			tags: [...ohneAnhang.matchAll(/<tag>([\s\S]*?)<\/tag>/g)].map((m) => xmlText(m[1].trim())).filter(Boolean),
			quelle: feld(ohneAnhang, 'source-url'),
			enml,
			anhaenge,
		};
	}
}

// ---------- ENML nach Markdown ----------

const BLOCK = new Set(['div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'table', 'hr', 'pre', 'en-note', 'body', 'section', 'article', 'header', 'footer']);

function farbton(c: [number, number, number]): { h: number; s: number; l: number } {
	const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	const l = (max + min) / 2;
	const d = max - min;
	let h = 0;
	if (d) {
		if (max === r) h = ((g - b) / d) % 6;
		else if (max === g) h = (b - r) / d + 2;
		else h = (r - g) / d + 4;
		h = (h * 60 + 360) % 360;
	}
	return { h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}

const EN_MARKER: Record<string, number> = { yellow: 55, green: 140, blue: 215, purple: 275, pink: 330, red: 0, orange: 28 };

function naechsterMarker(ton: number, marker: string[]): string {
	let best = '';
	let abstand = Math.min(Math.abs(ton - 55), 360 - Math.abs(ton - 55)); // Standard ist gelb
	for (const m of marker) {
		const rgb = hexZuRgb(m);
		if (!rgb) continue;
		const h = farbton(rgb).h;
		const d = Math.min(Math.abs(ton - h), 360 - Math.abs(ton - h));
		if (d < abstand) {
			abstand = d;
			best = m;
		}
	}
	return best;
}

function stilAttrs(el: Element, opt: Optionen): Attrs {
	const a: Attrs = {};
	const stil = el.getAttribute('style') ?? '';
	for (const teil of stil.split(';')) {
		const k = teil.indexOf(':');
		if (k < 0) continue;
		const prop = teil.slice(0, k).trim().toLowerCase();
		const wert = teil.slice(k + 1).trim();
		if (prop === 'color') {
			const f = normFarbe(wert);
			const rgb = f ? hexZuRgb(f.slice(0, 7)) : null;
			if (f && rgb) {
				const { l, s } = farbton(rgb);
				// fast schwarz oder fast weiß ist die normale Textfarbe: nicht übernehmen
				if (!(l < 0.16 && s < 0.5) && l < 0.93) a.c = f.slice(0, 7);
			}
		} else if (prop === 'font-size') {
			const px = /^([\d.]+)px$/.exec(wert);
			const pt = /^([\d.]+)pt$/.exec(wert);
			if ((px && parseFloat(px[1]) >= 17) || (pt && parseFloat(pt[1]) >= 13)) a.gr = true;
		} else if (prop === '--en-highlight') {
			const ton = EN_MARKER[wert.toLowerCase()];
			a.bg = ton === undefined || wert.toLowerCase() === 'yellow' ? '' : naechsterMarker(ton, opt.marker);
		} else if (prop === '-evernote-highlight') {
			if (wert === 'true' && a.bg === undefined) a.bg = '';
		} else if (prop === 'background-color' || prop === 'background') {
			if (a.bg !== undefined) continue;
			const f = normFarbe(wert);
			const rgb = f ? hexZuRgb(f.slice(0, 7)) : null;
			if (rgb) {
				const { h, l, s } = farbton(rgb);
				if (l < 0.95 && s > 0.15) a.bg = naechsterMarker(h, opt.marker);
			}
		} else if (prop === 'font-weight') {
			if (/^(bold|bolder|[6-9]00)$/.test(wert.toLowerCase())) a.b = true;
		} else if (prop === 'font-style') {
			if (wert.toLowerCase() === 'italic') a.i = true;
		} else if (prop === 'text-decoration' || prop === 'text-decoration-line') {
			if (/underline/.test(wert)) a.u = true;
			if (/line-through/.test(wert)) a.s = true;
		}
	}
	if (el.tagName.toLowerCase() === 'font') {
		const f = normFarbe(el.getAttribute('color') ?? '');
		if (f && f.startsWith('#') && !a.c) a.c = f.slice(0, 7);
	}
	return a;
}

function hatStil(el: Element, name: string): boolean {
	return new RegExp(`(^|;)\\s*${name}\\s*:\\s*true`).test(el.getAttribute('style') ?? '');
}

interface Liste {
	art: 'ul' | 'ol' | 'todo';
	nr: number;
	tiefe: number;
	punkte: number;
}

class Wandler {
	zeilen: string[] = [];
	private akt: Z[] = [];
	private gruppe = 0;
	private listen: Liste[] = [];
	private zitat = 0;
	private kopf = 0;
	private punktOffen: { praefix: string; erste: boolean } | null = null;
	private inhaltImBlock = false;
	private brImBlock = false;
	private aufgabe: boolean | null = null;
	private opt: Optionen;

	constructor(opt: Optionen) {
		this.opt = opt;
	}

	private text(t: string, a: Attrs): void {
		for (const ch of t) {
			if (ch === '\n') {
				if (this.punktOffen) this.akt.push({ ch: ' ', pos: 0, a: { ...a }, h: {}, sp: 0 });
				else this.zeilenende(true);
				continue;
			}
			if (ch === '\r') continue;
			const c = ch === ' ' || ch === '\t' ? ' ' : ch;
			for (let i = 0; i < c.length; i++) this.akt.push({ ch: c[i], pos: 0, a: { ...a }, h: {}, sp: 0 });
		}
	}
	private roh(t: string, a: Attrs): void {
		if (!t) return;
		const g = ++this.gruppe + 500000;
		for (let i = 0; i < t.length; i++) this.akt.push({ ch: t[i], pos: 0, a: { ...a }, h: {}, sp: g });
	}

	private praefix(): string {
		let p = '> '.repeat(this.zitat);
		if (this.punktOffen) {
			p += this.punktOffen.praefix;
		} else if (this.aufgabe !== null) p += this.aufgabe ? '- [x] ' : '- [ ] ';
		else if (this.kopf) p += '#'.repeat(this.kopf) + ' ';
		return p;
	}

	/** Schließt die laufende Zeile ab. leerErlaubt: eine leere Zeile zählt als Leerzeile. */
	private zeilenende(leerErlaubt = false): void {
		let z = this.akt;
		this.akt = [];
		while (z.length && /\s/.test(z[z.length - 1].ch) && !z[z.length - 1].sp) z.pop();
		let s = 0;
		while (s < z.length && /\s/.test(z[s].ch) && !z[s].sp) s++;
		z = z.slice(s);
		if (!z.length) {
			if (leerErlaubt && !this.punktOffen) this.zeilen.push('');
			return;
		}
		this.inhaltImBlock = true;
		const praefix = this.praefix();
		if (this.punktOffen && this.punktOffen.erste) {
			this.punktOffen.erste = false;
			this.punktOffen.praefix = this.punktOffen.praefix.replace(/[^\t]*$/, '') + '\t';
		}
		this.aufgabe = null;
		this.zeilen.push(schreibeZeile(praefix, z));
	}

	private block(el: Element, tun: () => void): void {
		this.zeilenende();
		const altInhalt = this.inhaltImBlock;
		const altBr = this.brImBlock;
		this.inhaltImBlock = false;
		this.brImBlock = false;
		tun();
		this.zeilenende();
		if (!this.inhaltImBlock && this.brImBlock && !this.punktOffen) this.zeilen.push('');
		this.inhaltImBlock = altInhalt || this.inhaltImBlock;
		this.brImBlock = altBr;
	}

	gehe(node: Node, a: Attrs): void {
		if (node.nodeType === 3) {
			this.text((node as Text).data, a);
			return;
		}
		if (node.nodeType !== 1) return;
		const el = node as Element;
		const name = el.tagName.toLowerCase();
		const stil = el.getAttribute('style') ?? '';
		if (/display\s*:\s*none/.test(stil)) return;
		const kinder = (attrs: Attrs) => {
			for (const k of Array.from(el.childNodes)) this.gehe(k, attrs);
		};
		switch (name) {
			case 'br':
				if (this.akt.some((z) => z.sp || !/\s/.test(z.ch))) this.zeilenende();
				else this.brImBlock = true;
				return;
			case 'hr':
				this.zeilenende();
				this.zeilen.push('\u0000hr');
				return;
			case 'en-media': {
				const e = this.opt.anhang((el.getAttribute('hash') ?? '').toLowerCase());
				if (e) this.roh(e, {});
				return;
			}
			case 'en-todo':
				this.zeilenende();
				this.aufgabe = el.getAttribute('checked') === 'true';
				return;
			case 'en-crypt':
				this.text(tx('[verschlüsselter Text]'), a);
				return;
			case 'img': {
				const src = el.getAttribute('src') ?? '';
				if (/^https?:/i.test(src)) this.roh(`![](${src.replace(/[()\s]/g, encodeURIComponent)})`, {});
				return;
			}
			case 'a': {
				const href = (el.getAttribute('href') ?? '').trim();
				const text = el.textContent ?? '';
				if (!href || !text.trim()) {
					kinder(a);
					return;
				}
				if (text.trim() === href && /^https?:\/\//i.test(href) && !/[<>\s]/.test(href)) {
					this.roh(href, a);
					return;
				}
				this.roh('[', a);
				kinder({ ...a, u: undefined });
				this.roh(`](${href.replace(/[()\s<>]/g, encodeURIComponent)})`, a);
				return;
			}
			case 'code':
				if (!el.closest('pre')) {
					const t = (el.textContent ?? '').replace(/\n/g, ' ');
					const zaun = t.includes('`') ? '``' : '`';
					this.roh(zaun + (t.startsWith('`') || t.endsWith('`') ? ` ${t} ` : t) + zaun, {});
					return;
				}
				break;
			case 'pre':
				this.code(el);
				return;
			case 'table':
				this.tabelle(el);
				return;
			case 'ul':
			case 'ol':
				this.liste(el, name);
				return;
			case 'li':
				this.punkt(el, a);
				return;
		}
		if (name === 'div' && hatStil(el, '--en-codeblock')) {
			this.code(el);
			return;
		}
		const neu: Attrs = { ...a };
		if (name === 'b' || name === 'strong') neu.b = true;
		else if (name === 'i' || name === 'em') neu.i = true;
		else if (name === 'u' || name === 'ins') neu.u = true;
		else if (name === 's' || name === 'strike' || name === 'del') neu.s = true;
		else if (name === 'mark') neu.bg = neu.bg ?? '';
		if (stil || name === 'font') Object.assign(neu, stilAttrs(el, this.opt));
		if (/^h[1-6]$/.test(name)) {
			if (this.punktOffen) {
				kinder(neu);
				return;
			}
			this.block(el, () => {
				this.kopf = +name[1];
				// Überschriften sind schon fett: doppeltes Fett weglassen
				kinder({ ...neu, b: undefined });
				this.zeilenende();
				this.kopf = 0;
			});
			return;
		}
		if (name === 'blockquote' || (name === 'div' && hatStil(el, '--en-blockquote'))) {
			this.block(el, () => {
				this.zitat++;
				kinder(neu);
				this.zeilenende();
				this.zitat--;
			});
			return;
		}
		if (BLOCK.has(name)) this.block(el, () => kinder(neu));
		else kinder(neu);
	}

	private liste(el: Element, name: string): void {
		this.zeilenende();
		const eltern = this.listen[this.listen.length - 1];
		const alterPunkt = this.punktOffen;
		// Evernote hängt Unterlisten oft direkt in die Liste. Tiefer wird es nur, wenn schon ein Punkt da ist.
		const tiefe = eltern ? (eltern.punkte > 0 || alterPunkt ? eltern.tiefe + 1 : eltern.tiefe) : 0;
		const l: Liste = { art: hatStil(el, '--en-todo') ? 'todo' : name === 'ol' ? 'ol' : 'ul', nr: 0, tiefe, punkte: 0 };
		this.listen.push(l);
		this.punktOffen = null;
		for (const k of Array.from(el.childNodes)) this.gehe(k, {});
		this.zeilenende();
		this.listen.pop();
		this.punktOffen = alterPunkt;
		if (!this.listen.length) this.zeilen.push('\u0000listenende');
	}

	private punkt(el: Element, a: Attrs): void {
		const l = this.listen[this.listen.length - 1];
		if (!l) {
			this.block(el, () => {
				for (const k of Array.from(el.childNodes)) this.gehe(k, a);
			});
			return;
		}
		this.zeilenende();
		l.nr++;
		l.punkte++;
		const zeichen = l.art === 'ol' ? `${l.nr}. ` : l.art === 'todo' ? (hatStil(el, '--en-checked') ? '- [x] ' : '- [ ] ') : '- ';
		const vorher = this.zeilen.length;
		this.punktOffen = { praefix: '\t'.repeat(l.tiefe) + zeichen, erste: true };
		const meiner = this.punktOffen;
		for (const k of Array.from(el.childNodes)) {
			this.punktOffen = meiner;
			this.gehe(k, a);
		}
		this.punktOffen = meiner;
		this.zeilenende();
		this.punktOffen = null;
		if (this.zeilen.length === vorher) {
			// leerer Punkt: nicht übernehmen
			l.nr--;
			l.punkte--;
		}
	}

	private code(el: Element): void {
		this.zeilenende();
		const teile: string[] = [];
		const sammle = (n: Node) => {
			if (n.nodeType === 3) teile.push((n as Text).data);
			else if (n.nodeType === 1) {
				const e = n as Element;
				const nm = e.tagName.toLowerCase();
				if (nm === 'br') teile.push('\n');
				else {
					for (const k of Array.from(e.childNodes)) sammle(k);
					if (nm === 'div' || nm === 'p') teile.push('\n');
				}
			}
		};
		for (const k of Array.from(el.childNodes)) sammle(k);
		const text = teile.join('').replace(/ /g, ' ').replace(/\n+$/, '');
		const zaun = text.includes('```') ? '````' : '```';
		this.zeilen.push('\u0000block', zaun, ...text.split('\n'), zaun, '\u0000block');
	}

	private tabelle(el: Element): void {
		this.zeilenende();
		const reihen: string[][] = [];
		for (const tr of Array.from(el.querySelectorAll('tr'))) {
			if (tr.closest('table') !== el) continue;
			const zellen: string[] = [];
			for (const td of Array.from(tr.children)) {
				if (!/^t[dh]$/i.test(td.tagName)) continue;
				const w = new Wandler(this.opt);
				w.gehe(td, {});
				w.zeilenende();
				zellen.push(w.fertig().join('<br>').replace(/\|/g, '\\|'));
			}
			if (zellen.length) reihen.push(zellen);
		}
		if (!reihen.length) return;
		const breite = Math.max(...reihen.map((r) => r.length));
		const zeile = (r: string[]) => '| ' + Array.from({ length: breite }, (_, i) => r[i] ?? '').join(' | ') + ' |';
		this.zeilen.push('\u0000block', zeile(reihen[0]), '| ' + Array.from({ length: breite }, () => '---').join(' | ') + ' |', ...reihen.slice(1).map(zeile), '\u0000block');
	}

	fertig(): string[] {
		this.zeilenende();
		// Steuerzeilen auflösen: nötige Leerzeilen setzen, überzählige entfernen
		const out: string[] = [];
		const leerDavor = () => {
			if (out.length && out[out.length - 1] !== '') out.push('');
		};
		let brauchtLeer = false;
		let imBlock = false;
		for (const z of this.zeilen) {
			if (z === '\u0000listenende') {
				brauchtLeer = true;
				continue;
			}
			if (z === '\u0000block') {
				if (!imBlock) leerDavor();
				else brauchtLeer = true;
				imBlock = !imBlock;
				continue;
			}
			if (z === '\u0000hr') {
				leerDavor();
				out.push('---');
				brauchtLeer = true;
				continue;
			}
			if (z === '') {
				if (out.length >= 2 && out[out.length - 1] === '' && out[out.length - 2] === '') continue;
				if (!out.length) continue;
				out.push('');
				brauchtLeer = false;
				continue;
			}
			if (brauchtLeer) leerDavor();
			brauchtLeer = false;
			out.push(z);
		}
		while (out.length && out[out.length - 1] === '') out.pop();
		return out;
	}
}

/** Schreibt eine Zeile mit Schutz der Zeichen, die in Markdown eine Bedeutung hätten. */
function schreibeZeile(praefix: string, roh: Z[]): string {
	const ganz = roh.map((z) => z.ch).join('');
	const klammern = /\[[^\]]*\]\(|\[\[|\[\^/.test(roh.filter((z) => !z.sp).map((z) => z.ch).join(''));
	const z: Z[] = [];
	let g = 900000;
	const schuetze = (x: Z) => z.push({ ...x, ch: '\\' + x.ch, sp: ++g });
	for (let i = 0; i < roh.length; i++) {
		const x = roh[i];
		if (x.sp) {
			z.push(x);
			continue;
		}
		const vor = i > 0 && !roh[i - 1].sp ? roh[i - 1].ch : '';
		const nach = i + 1 < roh.length && !roh[i + 1].sp ? roh[i + 1].ch : '';
		const wort = /[\p{L}\p{N}]/u;
		const c = x.ch;
		if (c === '\\' || c === '*' || c === '`') schuetze(x);
		else if (c === '_' && !(wort.test(vor) && wort.test(nach))) schuetze(x);
		else if (c === '<' && /[a-zA-Z/!]/.test(nach)) schuetze(x);
		else if ((c === '[' || c === ']') && klammern) schuetze(x);
		else if ((c === '~' && (vor === '~' || nach === '~')) || (c === '=' && (vor === '=' || nach === '='))) schuetze(x);
		else if (c === '&' && /^&#?\w+;/.test(ganz.slice(i, i + 12))) schuetze(x);
		else if (c === '%' && nach === '%') schuetze(x);
		else if (c === '$') schuetze(x);
		else z.push(x);
	}
	// Zeilenanfang: nichts darf wie Liste, Überschrift, Zitat oder Trennlinie aussehen
	{
		const start = z.filter((x) => !x.sp).length === z.length ? ganz : z.map((x) => x.ch).join('');
		const erstes = z[0];
		if (erstes && !erstes.sp) {
			if (/^(?:[-+]\s|[-+]$|>|#{1,6}(?:\s|$))/.test(start) || /^(?:-{3,}|_{3,}|={3,})\s*$/.test(start)) z[0] = { ...erstes, ch: '\\' + erstes.ch, sp: ++g };
			else {
				const m = /^(\d{1,9})([.)])(?:\s|$)/.exec(start);
				if (m) {
					const idx = m[1].length;
					if (z[idx] && !z[idx].sp) z[idx] = { ...z[idx], ch: '\\' + z[idx].ch, sp: ++g };
				}
			}
		}
	}
	const sicher = schreibeSicher({ text: '', praefix, z, marken: [], fremd: false });
	if (sicher) {
		// Gegenprobe: derselbe Anfang und derselbe Text
		const p = parse(sicher.text);
		if (p.praefix === praefix && klartext(p) === z.map((x) => x.ch).join('')) return sicher.text;
	}
	// Notlösung: Text ohne Formatierung, damit nichts verloren geht
	return serialisiere({ praefix, z: z.map((x) => ({ ...x, a: {} })) }).text;
}

/** Wandelt den ENML-Inhalt einer Notiz in Markdown um. */
export function enmlZuMarkdown(enml: string, dom: DomLeser, opt: Optionen): string {
	let html = enml.replace(/<\?xml[^>]*\?>/g, '').replace(/<!DOCTYPE[^>]*>/gi, '');
	// selbstschließende Tags ausschreiben, damit der HTML-Leser sie nicht als offen ansieht
	html = html.replace(/<(?!br\b|hr\b|img\b|input\b|col\b|area\b|base\b|meta\b|link\b|wbr\b)([a-zA-Z][\w-]*)((?:\s[^<>]*?)?)\/>/g, '<$1$2></$1>');
	const doc = dom.parseFromString(html, 'text/html');
	const wurzel = doc.querySelector('en-note') ?? doc.body;
	const w = new Wandler(opt);
	if (wurzel) for (const k of Array.from(wurzel.childNodes)) w.gehe(k, {});
	return w.fertig().join('\n');
}

export function dateiname(titel: string): string {
	const t = titel
		.replace(/[\\/:*?"<>|#^[\]]/g, ' ')
		.replace(/\s+/g, ' ')
		.replace(/^[. ]+|[. ]+$/g, '')
		.slice(0, 120)
		.trim();
	return t || tx('Ohne Titel');
}

function lokal(d: Date): string {
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function eigenschaften(n: EnexNotiz): string {
	const z: string[] = [];
	if (n.erstellt) z.push(tx('erstellt') + ': ' + lokal(n.erstellt));
	if (n.geaendert) z.push(tx('geändert') + ': ' + lokal(n.geaendert));
	const tags = n.tags.map((t) => t.replace(/[\s#,]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean);
	if (tags.length) z.push('tags:', ...tags.map((t) => `  - ${JSON.stringify(t)}`));
	if (/^https?:\/\//i.test(n.quelle)) z.push(tx('quelle') + ': ' + JSON.stringify(n.quelle));
	return z.length ? '---\n' + z.join('\n') + '\n---\n' : '';
}

// MD5 (Evernote nennt Anhänge im Text über ihren MD5-Wert)
export function md5(bytes: Uint8Array): string {
	const K = new Int32Array(64);
	for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
	const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
	const n = bytes.length;
	const laenge = (((n + 8) >>> 6) + 1) << 6;
	const buf = new Uint8Array(laenge);
	buf.set(bytes);
	buf[n] = 0x80;
	const dv = new DataView(buf.buffer);
	dv.setUint32(laenge - 8, (n << 3) >>> 0, true);
	dv.setUint32(laenge - 4, Math.floor(n / 536870912), true);
	let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
	const M = new Int32Array(16);
	for (let off = 0; off < laenge; off += 64) {
		for (let i = 0; i < 16; i++) M[i] = dv.getInt32(off + i * 4, true);
		let A = a0, B = b0, C = c0, D = d0;
		for (let i = 0; i < 64; i++) {
			let F: number, g: number;
			if (i < 16) { F = (B & C) | (~B & D); g = i; }
			else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
			else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
			else { F = C ^ (B | ~D); g = (7 * i) % 16; }
			F = (F + A + K[i] + M[g]) | 0;
			A = D; D = C; C = B;
			const s = S[((i >> 4) << 2) + (i & 3)];
			B = (B + ((F << s) | (F >>> (32 - s)))) | 0;
		}
		a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
	}
	const hex = (v: number) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('');
	return hex(a0) + hex(b0) + hex(c0) + hex(d0);
}

export function base64ZuBytes(b64: string): Uint8Array {
	const bin = atob(b64);
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}
