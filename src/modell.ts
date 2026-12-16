// Zeilenmodell: liest eine Markdown-Zeile in Zeichen mit Eigenschaften und schreibt sie wieder.
// Regel beim Schreiben: Markdown-Zeichen (** * ~~ ==) stehen immer AUSSEN, HTML-Tags INNEN.
// Grund: Obsidian wertet Markdown innerhalb von HTML im Schreibmodus nicht aus.

export interface Attrs {
	b?: true; // fett
	i?: true; // kursiv
	s?: true; // durchgestrichen
	u?: true; // unterstrichen
	gr?: true; // große Schrift
	c?: string; // Schriftfarbe
	bg?: string; // Textmarker: '' = Standard (==), sonst Farbe
}
export type AttrKey = keyof Attrs;
export const ALLE_KEYS: AttrKey[] = ['b', 'i', 's', 'u', 'gr', 'c', 'bg'];

export interface Z {
	ch: string;
	pos: number; // Stelle in der ganzen Zeile
	a: Attrs; // alle Eigenschaften
	h: Attrs; // nur die aus HTML-Tags (für die Anzeige)
	sp: number; // 0 = normaler Text, >0 = gesperrte Gruppe (Link-Adresse, Code, fremdes HTML)
	lit?: true; // wörtliches * oder _
}
export interface Marke {
	von: number;
	bis: number;
	html: boolean;
	auf: boolean;
	partner: number; // Index der Gegenmarke
	a?: Attrs; // nur bei öffnenden HTML-Marken
}
export interface Zeile {
	text: string;
	praefix: string;
	z: Z[];
	marken: Marke[];
	fremd: boolean; // enthält HTML, das nicht von uns ist oder nicht aufgeht
}

export const GROSS_STIL = 'font-size:1.25em';
const PRAEFIX = /^(\s*(?:>\s?)*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[^\]]\][ \t]+)?)?(?:#{1,6}[ \t]+)?)/;
const NAMEN_ZU = new Set(['span', 'font', 'mark', 'u', 'ins', 'b', 'strong', 'i', 'em', 's', 'del', 'strike']);

export function normFarbe(roh: string): string | null {
	const v = roh.trim().toLowerCase();
	let m = /^#([0-9a-f]{3,8})$/.exec(v);
	if (m) {
		const h = m[1];
		if (h.length === 3 || h.length === 4) return '#' + h.split('').map((x) => x + x).join('');
		if (h.length === 6 || h.length === 8) return '#' + h;
		return null;
	}
	m = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(v);
	if (m) {
		const hx = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
		let out = '#' + hx(+m[1]) + hx(+m[2]) + hx(+m[3]);
		if (m[4] !== undefined) {
			const al = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
			if (al < 1) out += hx(al * 255);
		}
		return out;
	}
	if (/^[a-z]{3,20}$/.test(v) && v !== 'inherit' && v !== 'initial' && v !== 'unset') return v;
	return null;
}

function istGross(wert: string): boolean {
	const v = wert.trim().toLowerCase();
	let m = /^([\d.]+)px$/.exec(v);
	if (m) return parseFloat(m[1]) >= 17;
	m = /^([\d.]+)r?em$/.exec(v);
	if (m) return parseFloat(m[1]) > 1.05;
	m = /^([\d.]+)%$/.exec(v);
	if (m) return parseFloat(m[1]) > 105;
	m = /^([\d.]+)pt$/.exec(v);
	if (m) return parseFloat(m[1]) >= 13;
	return v === 'large' || v === 'larger' || v === 'x-large' || v === 'xx-large';
}

/** Liest eine style-Angabe. null = enthält etwas, das wir nicht kennen. */
export function leseStil(stil: string, alsMarker: boolean): Attrs | null {
	const a: Attrs = {};
	for (const teil of stil.split(';')) {
		const t = teil.trim();
		if (!t) continue;
		const k = t.indexOf(':');
		if (k < 0) return null;
		const prop = t.slice(0, k).trim().toLowerCase();
		const wert = t.slice(k + 1).trim();
		if (prop.startsWith('--')) continue;
		if (prop === 'color') {
			const f = normFarbe(wert);
			if (!f) return null;
			a.c = f;
		} else if (prop === 'background' || prop === 'background-color') {
			const f = normFarbe(wert);
			if (!f) return null;
			a.bg = f;
		} else if (prop === 'font-size') {
			if (istGross(wert)) a.gr = true;
		} else if (prop === 'font-weight') {
			if (/^(bold|bolder|[6-9]00)$/.test(wert.toLowerCase())) a.b = true;
		} else if (prop === 'font-style') {
			if (wert.toLowerCase() === 'italic') a.i = true;
		} else if (prop === 'text-decoration' || prop === 'text-decoration-line') {
			if (/underline/.test(wert)) a.u = true;
			if (/line-through/.test(wert)) a.s = true;
		} else return null;
	}
	if (alsMarker && a.bg === undefined) a.bg = '';
	return a;
}

interface Tok {
	art: 'text' | 'sperre' | 'auf' | 'zu' | 'delim';
	von: number;
	bis: number;
	gruppe?: number;
	name?: string;
	a?: Attrs;
	partner?: number; // Tokenindex
	// delim:
	ch?: string;
	n?: number;
	kannAuf?: boolean;
	kannZu?: boolean;
	verbraucht?: { von: number; bis: number; key: AttrKey; auf: boolean; paar: number }[];
}

function leseEigenesTag(s: string, i: number): { len: number; zu: boolean; name: string; a?: Attrs } | null {
	const m = /^<(\/?)([a-zA-Z]+)((?:\s[^<>]*)?)>/.exec(s.slice(i, i + 300));
	if (!m) return null;
	const name = m[2].toLowerCase();
	if (!NAMEN_ZU.has(name)) return null;
	const rest = m[3].trim();
	if (m[1]) return rest ? null : { len: m[0].length, zu: true, name };
	let a: Attrs | null = null;
	if (name === 'u' || name === 'ins') a = rest ? null : { u: true };
	else if (name === 'b' || name === 'strong') a = rest ? null : { b: true };
	else if (name === 'i' || name === 'em') a = rest ? null : { i: true };
	else if (name === 's' || name === 'del' || name === 'strike') a = rest ? null : { s: true };
	else if (name === 'font') {
		const f = /^color\s*=\s*(?:"([^"]*)"|'([^']*)')$/i.exec(rest);
		const farbe = f ? normFarbe(f[1] ?? f[2]) : null;
		a = farbe ? { c: farbe } : null;
	} else {
		// span, mark
		if (!rest) a = name === 'mark' ? { bg: '' } : null;
		else {
			const st = /^style\s*=\s*(?:"([^"]*)"|'([^']*)')$/i.exec(rest);
			a = st ? leseStil(st[1] ?? st[2], name === 'mark') : null;
		}
	}
	return a ? { len: m[0].length, zu: false, name, a } : null;
}

const WS = /\s/;
const PUNKT = /[\p{P}\p{S}]/u;
type Klasse = 'ws' | 'punkt' | 'sonst';
function klasse(ch: string | undefined): Klasse {
	if (ch === undefined || WS.test(ch)) return 'ws';
	return PUNKT.test(ch) ? 'punkt' : 'sonst';
}

export function parse(text: string): Zeile {
	const praefix = PRAEFIX.exec(text)![1];
	const toks: Tok[] = [];
	let fremd = false;
	let gruppe = 0;
	let i = praefix.length;
	const n = text.length;
	const linkEnden = new Map<number, number>(); // Stelle von "](" -> Ende
	const sperre = (von: number, bis: number) => {
		toks.push({ art: 'sperre', von, bis, gruppe: ++gruppe });
		i = bis;
	};
	while (i < n) {
		const ch = text[i];
		const rest = text.slice(i);
		if (linkEnden.has(i)) {
			sperre(i, linkEnden.get(i)!);
			continue;
		}
		if (ch === '\\' && i + 1 < n) {
			sperre(i, i + 2);
			continue;
		}
		if (ch === '`') {
			const lauf = /^`+/.exec(rest)![0];
			let j = i + lauf.length;
			let ende = -1;
			while (j < n) {
				const k = text.indexOf('`', j);
				if (k < 0) break;
				const l2 = /^`+/.exec(text.slice(k))![0];
				if (l2.length === lauf.length) {
					ende = k + l2.length;
					break;
				}
				j = k + l2.length;
			}
			if (ende > 0) {
				sperre(i, ende);
				continue;
			}
			toks.push({ art: 'text', von: i, bis: i + lauf.length });
			i += lauf.length;
			continue;
		}
		let m: RegExpExecArray | null;
		if ((m = /^!?\[\[[^\]\n]*\]\]/.exec(rest)) || (m = /^%%.*?%%/.exec(rest)) || (m = /^<!--.*?-->/.exec(rest)) || (m = /^!\[[^\]]*\]\([^)]*\)/.exec(rest)) || (m = /^\[\^[^\]\s]+\]/.exec(rest))) {
			sperre(i, i + m[0].length);
			continue;
		}
		if (ch === '[') {
			m = /^\[((?:[^\[\]\\]|\\.)*)\]\((?:[^()\s]|\([^()\s]*\))*(?:\s+"[^"]*")?\)/.exec(rest);
			if (m) {
				const zu = i + 1 + m[1].length;
				linkEnden.set(zu, i + m[0].length);
				sperre(i, i + 1);
				continue;
			}
		}
		if ((ch === 'h' || ch === 'H') && (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1])) && (m = /^https?:\/\/[^\s<>]+/i.exec(rest))) {
			let len = m[0].length;
			for (const e of linkEnden.keys()) if (e > i && e < i + len) len = e - i;
			sperre(i, i + len);
			continue;
		}
		if (ch === '#' && (i === 0 || WS.test(text[i - 1])) && (m = /^#[\p{L}\p{N}_/-]*[\p{L}_/-][\p{L}\p{N}_/-]*/u.exec(rest))) {
			sperre(i, i + m[0].length);
			continue;
		}
		if (ch === '<') {
			const t = leseEigenesTag(text, i);
			if (t) {
				toks.push({ art: t.zu ? 'zu' : 'auf', von: i, bis: i + t.len, name: t.name, a: t.a });
				i += t.len;
				continue;
			}
			m = /^<\/?[a-zA-Z][^<>\n]*>/.exec(rest);
			if (m) {
				fremd = true;
				sperre(i, i + m[0].length);
				continue;
			}
		}
		if (ch === '*' || ch === '_' || ch === '~' || ch === '=') {
			let len = 1;
			while (i + len < n && text[i + len] === ch) len++;
			if ((ch === '~' || ch === '=') && len !== 2) {
				for (let k = 0; k < len; k++) toks.push({ art: 'text', von: i + k, bis: i + k + 1 });
			} else toks.push({ art: 'delim', von: i, bis: i + len, ch, n: len, verbraucht: [] });
			i += len;
			continue;
		}
		toks.push({ art: 'text', von: i, bis: i + 1 });
		i++;
	}

	// HTML-Paare bilden
	const stapel: number[] = [];
	for (let t = 0; t < toks.length; t++) {
		const tk = toks[t];
		if (tk.art === 'auf') stapel.push(t);
		else if (tk.art === 'zu') {
			let d = stapel.length - 1;
			while (d >= 0 && toks[stapel[d]].name !== tk.name) d--;
			if (d < 0) {
				tk.art = 'sperre';
				tk.gruppe = ++gruppe;
				fremd = true;
				continue;
			}
			for (let x = stapel.length - 1; x > d; x--) {
				const o = toks[stapel[x]];
				o.art = 'sperre';
				o.gruppe = ++gruppe;
				fremd = true;
			}
			toks[stapel[d]].partner = t;
			tk.partner = stapel[d];
			stapel.length = d;
		}
	}
	for (const x of stapel) {
		toks[x].art = 'sperre';
		toks[x].gruppe = ++gruppe;
		fremd = true;
	}

	// Markdown-Zeichen paaren (vereinfachtes CommonMark-Verfahren)
	const nachbar = (t: number, richtung: -1 | 1): Klasse => {
		const tk = toks[t + richtung];
		if (!tk) return 'ws';
		if (tk.art === 'text') return klasse(text[richtung < 0 ? tk.bis - 1 : tk.von]);
		return 'punkt';
	};
	const delims: number[] = [];
	for (let t = 0; t < toks.length; t++) {
		const tk = toks[t];
		if (tk.art !== 'delim') continue;
		const vor = nachbar(t, -1);
		const nach = nachbar(t, 1);
		const links = nach !== 'ws' && (nach !== 'punkt' || vor !== 'sonst');
		const rechts = vor !== 'ws' && (vor !== 'punkt' || nach !== 'sonst');
		if (tk.ch === '*') {
			tk.kannAuf = links;
			tk.kannZu = rechts;
		} else if (tk.ch === '_') {
			tk.kannAuf = links && (!rechts || vor === 'punkt');
			tk.kannZu = rechts && (!links || nach === 'punkt');
		} else {
			tk.kannAuf = nach !== 'ws';
			tk.kannZu = vor !== 'ws';
		}
		delims.push(t);
	}
	const laenge = new Map<number, number>();
	for (const d of delims) laenge.set(d, toks[d].n!);
	const tot = new Set<number>();
	let paarNr = 0;
	for (let ci = 0; ci < delims.length; ci++) {
		const c = toks[delims[ci]];
		if (!c.kannZu || tot.has(delims[ci])) continue;
		while (c.n! > 0) {
			let oi = ci - 1;
			let gefunden = -1;
			for (; oi >= 0; oi--) {
				const o = toks[delims[oi]];
				if (tot.has(delims[oi]) || o.ch !== c.ch || !o.kannAuf || o.n! <= 0) continue;
				if (c.ch === '*' || c.ch === '_') {
					const lo = laenge.get(delims[oi])!;
					const lc = laenge.get(delims[ci])!;
					if ((o.kannZu || c.kannAuf) && (lo + lc) % 3 === 0 && !(lo % 3 === 0 && lc % 3 === 0)) continue;
				}
				gefunden = oi;
				break;
			}
			if (gefunden < 0) break;
			const o = toks[delims[gefunden]];
			let nutz = 2;
			let key: AttrKey;
			if (c.ch === '*' || c.ch === '_') {
				nutz = o.n! >= 2 && c.n! >= 2 ? 2 : 1;
				key = nutz === 2 ? 'b' : 'i';
			} else key = c.ch === '~' ? 's' : 'bg';
			const nr = ++paarNr;
			o.verbraucht!.push({ von: o.von + o.n! - nutz, bis: o.von + o.n!, key, auf: true, paar: nr });
			const cStart = c.von + (laenge.get(delims[ci])! - c.n!);
			c.verbraucht!.push({ von: cStart, bis: cStart + nutz, key, auf: false, paar: nr });
			o.n! -= nutz;
			c.n! -= nutz;
			for (let x = gefunden + 1; x < ci; x++) tot.add(delims[x]);
		}
	}

	// Zeichen und Marken aufbauen
	const z: Z[] = [];
	const marken: Marke[] = [];
	interface Lage { a: Attrs; html: boolean; id: string }
	const aktiv: Lage[] = [];
	const offen = new Map<string, number>(); // id -> Markenindex
	const mische = (): { a: Attrs; h: Attrs } => {
		const a: Attrs = {};
		const h: Attrs = {};
		for (const l of aktiv) {
			Object.assign(a, l.a);
			if (l.html) Object.assign(h, l.a);
		}
		return { a, h };
	};
	const zeichen = (von: number, bis: number, sp: number, lit: boolean) => {
		for (let p = von; p < bis; p++) {
			const { a, h } = mische();
			const zz: Z = { ch: text[p], pos: p, a, h, sp };
			if (lit) zz.lit = true;
			z.push(zz);
		}
	};
	const markeAuf = (von: number, bis: number, html: boolean, id: string, a: Attrs) => {
		marken.push(html ? { von, bis, html, auf: true, partner: -1, a } : { von, bis, html, auf: true, partner: -1 });
		offen.set(id, marken.length - 1);
		aktiv.push({ a, html, id });
	};
	const markeZu = (von: number, bis: number, html: boolean, id: string) => {
		const p = offen.get(id)!;
		marken.push({ von, bis, html, auf: false, partner: p });
		marken[p].partner = marken.length - 1;
		const idx = aktiv.findIndex((l) => l.id === id);
		if (idx >= 0) aktiv.splice(idx, 1);
	};
	for (let t = 0; t < toks.length; t++) {
		const tk = toks[t];
		if (tk.art === 'text') zeichen(tk.von, tk.bis, 0, false);
		else if (tk.art === 'sperre') zeichen(tk.von, tk.bis, tk.gruppe!, false);
		else if (tk.art === 'auf') markeAuf(tk.von, tk.bis, true, 'h' + t, tk.a!);
		else if (tk.art === 'zu') markeZu(tk.von, tk.bis, true, 'h' + tk.partner);
		else {
			// delim: verbrauchte Teile sind Marken, der Rest wörtlicher Text
			const teile = tk.verbraucht!.slice().sort((x, y) => x.von - y.von);
			let p = tk.von;
			for (const v of teile) {
				if (v.von > p) zeichen(p, v.von, 0, true);
				if (v.auf) markeAuf(v.von, v.bis, false, 'm' + v.paar, { [v.key]: v.key === 'bg' ? '' : true } as Attrs);
				else markeZu(v.von, v.bis, false, 'm' + v.paar);
				p = v.bis;
			}
			if (p < tk.bis) zeichen(p, tk.bis, 0, true);
		}
	}
	return { text, praefix, z, marken, fremd };
}

// ---------- Schreiben ----------

type WKey = 'b' | 'i' | 's' | 'm' | 'hb' | 'hi' | 'hs' | 'hm' | 'u' | 'bg' | 'c' | 'gr';
type W = Partial<Record<WKey, string>>;
const MD_KEYS: WKey[] = ['b', 'i', 's', 'm'];
const HTML_KEYS: WKey[] = ['hb', 'hi', 'hs', 'hm', 'u', 'bg', 'c', 'gr'];
const ERSATZ: Record<string, WKey> = { b: 'hb', i: 'hi', s: 'hs', m: 'hm' };

function auf(k: WKey, v: string): string {
	switch (k) {
		case 'b': return '**';
		case 'i': return '*';
		case 's': return '~~';
		case 'm': return '==';
		case 'hb': return '<b>';
		case 'hi': return '<i>';
		case 'hs': return '<s>';
		case 'hm': return '<mark>';
		case 'u': return '<u>';
		case 'bg': return `<mark style="background:${v}">`;
		case 'c': return `<span style="color:${v}">`;
		case 'gr': return `<span style="${GROSS_STIL}">`;
	}
}
function zu(k: WKey): string {
	switch (k) {
		case 'b': return '**';
		case 'i': return '*';
		case 's': return '~~';
		case 'm': return '==';
		case 'hb': return '</b>';
		case 'hi': return '</i>';
		case 'hs': return '</s>';
		case 'hm': case 'bg': return '</mark>';
		case 'u': return '</u>';
		case 'c': case 'gr': return '</span>';
	}
}

function bereiche(w: W[], k: WKey): [number, number][] {
	const out: [number, number][] = [];
	let s = -1;
	for (let i = 0; i <= w.length; i++) {
		const hat = i < w.length && w[i][k] !== undefined;
		if (hat && s < 0) s = i;
		if (!hat && s >= 0) {
			out.push([s, i]);
			s = -1;
		}
	}
	return out;
}

export function serialisiere(zeile: Pick<Zeile, 'praefix' | 'z'>): { text: string; pos: number[] } {
	const zs = zeile.z;
	const n = zs.length;
	const w: W[] = zs.map((z) => {
		const o: W = {};
		if (z.a.b) o.b = '1';
		if (z.a.i) o.i = '1';
		if (z.a.s) o.s = '1';
		if (z.a.bg === '') o.m = '1';
		if (!z.sp) {
			if (z.a.u) o.u = '1';
			if (z.a.gr) o.gr = '1';
			if (z.a.c) o.c = z.a.c;
			if (z.a.bg) o.bg = z.a.bg;
		}
		return o;
	});
	const leer = (i: number) => WS.test(zs[i].ch);
	// Leerzeichen am Rand von Markdown-Bereichen herausnehmen
	for (const k of MD_KEYS) {
		for (let [s, e] of bereiche(w, k)) {
			while (s < e && leer(s)) delete w[s++][k];
			while (e > s && leer(e - 1)) delete w[--e][k];
			// Grenzen dürfen nicht mitten in einer gesperrten Gruppe liegen
			if (s < e && zs[s].sp && s > 0 && zs[s - 1].sp === zs[s].sp) for (let x = s; x < e && zs[x].sp === zs[s].sp; x++) delete w[x][k];
			if (s < e && zs[e - 1].sp && e < n && zs[e].sp === zs[e - 1].sp) for (let x = e - 1; x >= s && zs[x].sp === zs[e - 1].sp; x--) delete w[x][k];
		}
	}
	// Leerzeichen am Rand von HTML-Bereichen ebenfalls (sauberer Text)
	for (const k of ['u', 'bg', 'c', 'gr'] as WKey[]) {
		for (let s = 0; s < n; ) {
			const v = w[s][k];
			let e = s + 1;
			if (v === undefined) {
				s = e;
				continue;
			}
			while (e < n && w[e][k] === v) e++;
			const ende = e;
			while (s < e && leer(s)) delete w[s++][k];
			while (e > s && leer(e - 1)) delete w[--e][k];
			s = ende;
		}
	}
	const hatHtml = (i: number) => HTML_KEYS.some((k) => w[i][k] !== undefined);
	const zuHtml = (k: WKey, s: number, e: number) => {
		for (let x = s; x < e; x++) {
			delete w[x][k];
			if (!zs[x].sp) w[x][ERSATZ[k]] = '1';
		}
	};
	// Sternchen-Regeln: was als Markdown nicht sicher aufgeht, wird als HTML geschrieben
	for (let runde = 0; runde < 4; runde++) {
		let geaendert = false;
		for (const k of ['b', 'i'] as WKey[]) {
			const anderer: WKey = k === 'b' ? 'i' : 'b';
			for (const [s, e] of bereiche(w, k)) {
				let ok = true;
				for (let x = s; x < e; x++) if (zs[x].lit || (!zs[x].sp && (zs[x].ch === '*' || zs[x].ch === '_'))) ok = false;
				const endetHier = (i: number, kk: WKey) => i >= 0 && w[i][kk] !== undefined && (i + 1 >= n || w[i + 1][kk] === undefined);
				const beginntHier = (i: number, kk: WKey) => i < n && w[i][kk] !== undefined && (i === 0 || w[i - 1][kk] === undefined);
				// direkt angrenzende Sternchen-Bereiche
				if (endetHier(s - 1, anderer) || beginntHier(e, anderer)) ok = false;
				if (k === 'i' && beginntHier(s, 'b') !== endetHier(e - 1, 'b')) ok = false;
				const andereMd = (i: number, j: number) => MD_KEYS.some((kk) => kk !== k && w[i][kk] !== undefined && (j < 0 || j >= n || w[j][kk] === undefined));
				const vor: Klasse = s === 0 ? 'ws' : hatHtml(s - 1) || andereMd(s - 1, s) ? 'punkt' : klasse(zs[s - 1].ch);
				const erst: Klasse = hatHtml(s) || andereMd(s, s - 1) ? 'punkt' : klasse(zs[s].ch);
				const letzt: Klasse = hatHtml(e - 1) || andereMd(e - 1, e) ? 'punkt' : klasse(zs[e - 1].ch);
				const nach: Klasse = e === n ? 'ws' : hatHtml(e) || andereMd(e, e - 1) ? 'punkt' : klasse(zs[e].ch);
				if (erst === 'punkt' && vor === 'sonst') ok = false;
				if (letzt === 'punkt' && nach === 'sonst') ok = false;
				if (!ok) {
					zuHtml(k, s, e);
					geaendert = true;
				}
			}
		}
		if (!geaendert) break;
	}
	// ausgeben
	const stapel: { k: WKey; v: string }[] = [];
	const pos: number[] = [];
	let out = zeile.praefix;
	const weite = (k: WKey, v: string, i: number) => {
		let j = i;
		while (j < n && w[j][k] === v) j++;
		return j - i;
	};
	for (let i = 0; i <= n; i++) {
		const soll: W = i < n ? w[i] : {};
		let halten = stapel.length;
		for (let j = 0; j < stapel.length; j++) {
			if (soll[stapel[j].k] !== stapel[j].v) {
				halten = j;
				break;
			}
		}
		const fehlt = (k: WKey) => soll[k] !== undefined && !stapel.slice(0, halten).some((e) => e.k === k);
		if (MD_KEYS.some(fehlt)) {
			const ersteHtml = stapel.slice(0, halten).findIndex((e) => HTML_KEYS.includes(e.k));
			if (ersteHtml >= 0) halten = ersteHtml;
		}
		while (stapel.length > halten) out += zu(stapel.pop()!.k);
		for (const gruppe of [MD_KEYS, HTML_KEYS]) {
			const neu = gruppe.filter(fehlt).map((k) => ({ k, v: soll[k]!, w: weite(k, soll[k]!, i) }));
			neu.sort((x, y) => y.w - x.w);
			for (const e of neu) {
				out += auf(e.k, e.v);
				stapel.push({ k: e.k, v: e.v });
			}
		}
		if (i < n) {
			pos.push(out.length);
			out += zs[i].ch;
		}
	}
	return { text: out, pos };
}

/** Kleinste Änderungen zwischen alter Zeile und neuem Text (Stellen relativ zum Zeilenanfang). */
export function unterschied(alt: Zeile, neu: { text: string; pos: number[] }): { von: number; bis: number; text: string }[] {
	const out: { von: number; bis: number; text: string }[] = [];
	let a = alt.praefix.length;
	let b = alt.praefix.length;
	for (let i = 0; i <= alt.z.length; i++) {
		const aEnd = i < alt.z.length ? alt.z[i].pos : alt.text.length;
		const bEnd = i < alt.z.length ? neu.pos[i] : neu.text.length;
		const altL = alt.text.slice(a, aEnd);
		const neuL = neu.text.slice(b, bEnd);
		if (altL !== neuL) out.push({ von: a, bis: aEnd, text: neuL });
		a = aEnd + 1;
		b = bEnd + 1;
	}
	return out;
}

/** Zeichenbereich [a,b) zu Stellen in der Zeile. */
export function index(zeile: Zeile, vonOff: number, bisOff: number): [number, number] {
	let a = zeile.z.findIndex((z) => z.pos >= vonOff);
	if (a < 0) a = zeile.z.length;
	let b = zeile.z.findIndex((z) => z.pos >= bisOff);
	if (b < 0) b = zeile.z.length;
	return [a, Math.max(a, b)];
}

export function kuerze(zeile: Zeile, a: number, b: number): [number, number] {
	while (a < b && WS.test(zeile.z[a].ch)) a++;
	while (b > a && WS.test(zeile.z[b - 1].ch)) b--;
	return [a, b];
}

const HTML_ATTR = new Set<AttrKey>(['u', 'gr', 'c', 'bg']);
function zaehlt(z: Z, key: AttrKey, wert: string | true): boolean {
	if (WS.test(z.ch)) return false;
	if (z.sp && HTML_ATTR.has(key) && !(key === 'bg' && wert === '')) return false;
	return true;
}

/** Haben alle Zeichen im Bereich die Eigenschaft? 'leer' = kein zählbares Zeichen. */
export function hatAlle(zeile: Zeile, a: number, b: number, key: AttrKey, wert: string | true): 'ja' | 'nein' | 'leer' {
	let gesehen = false;
	for (let i = a; i < b; i++) {
		const z = zeile.z[i];
		if (!zaehlt(z, key, wert)) continue;
		gesehen = true;
		if (z.a[key] !== wert) return 'nein';
	}
	return gesehen ? 'ja' : 'leer';
}

export function setze(zeile: Zeile, a: number, b: number, key: AttrKey, wert: string | true | undefined): void {
	for (let i = a; i < b; i++) {
		if (wert === undefined) delete zeile.z[i].a[key];
		else (zeile.z[i].a as Record<string, string | true>)[key] = wert;
	}
}

export function loescheAlles(zeile: Zeile, a: number, b: number): void {
	for (let i = a; i < b; i++) zeile.z[i].a = {};
}

/** Wort an der Schreibmarke (für Klick ohne Markierung). */
export function wortBei(zeile: Zeile, off: number): [number, number] | null {
	const wort = /[\p{L}\p{N}]/u;
	let i = zeile.z.findIndex((z) => z.pos >= off);
	if (i < 0) i = zeile.z.length;
	let a = i;
	let b = i;
	while (a > 0 && wort.test(zeile.z[a - 1].ch) && !zeile.z[a - 1].sp) a--;
	while (b < zeile.z.length && wort.test(zeile.z[b].ch) && !zeile.z[b].sp) b++;
	return b > a ? [a, b] : null;
}

/** Steht Markdown oder Gesperrtes innerhalb eines unserer HTML-Paare? Dann muss die Zeile neu geschrieben werden. */
export function brauchtOrdnung(zeile: Zeile): boolean {
	const html = zeile.marken.filter((m) => m.html && m.auf);
	if (!html.length) return false;
	for (const m of html) {
		const ende = zeile.marken[m.partner].von;
		for (const x of zeile.marken) if (!x.html && x.von >= m.bis && x.bis <= ende) return true;
		for (const z of zeile.z) if (z.sp && z.pos >= m.bis && z.pos < ende) return true;
	}
	return false;
}

/** Besteht der HTML-Schnipsel nur aus unseren Tags (für das Abschalten von Obsidians Einbettung)? */
export function istUnserHtml(html: string): boolean {
	if (html.includes('\n') || html.length > 5000) return false;
	const z = parse(html);
	return !z.fremd && z.marken.some((m) => m.html);
}

export function klartext(zeile: Zeile): string {
	return zeile.z.map((z) => z.ch).join('');
}

/** Vergleicht Soll und gelesenes Ergebnis. Leerzeichen am Anfang dürfen in den Zeilenanfang gewandert sein. */
function passt(sollPraefix: string, soll: Z[], ist: Zeile): boolean {
	const d = soll.length - ist.z.length;
	if (d < 0) return false;
	let kopf = '';
	for (let i = 0; i < d; i++) {
		if (!WS.test(soll[i].ch) || soll[i].sp) return false;
		kopf += soll[i].ch;
	}
	if (sollPraefix + kopf !== ist.praefix) return false;
	for (let i = 0; i < ist.z.length; i++) {
		const s = soll[i + d];
		const x = ist.z[i];
		if (s.ch !== x.ch) return false;
		if (WS.test(s.ch) || s.sp || x.sp) continue;
		for (const k of ALLE_KEYS) if (s.a[k] !== x.a[k]) return false;
	}
	return true;
}

/**
 * Schreibt die Zeile und prüft durch erneutes Lesen, dass Text und Formatierung stimmen.
 * Stören einzelne wörtliche Sternchen, werden sie mit \ geschützt. Geht es dann noch nicht auf: null.
 */
export function schreibeSicher(zeile: Zeile): { text: string; pos: number[] } | null {
	// Soll-Zustand: so, wie das Schreiben ihn bereinigt (Leerzeichen an Rändern), daher Vergleich nur auf Nicht-Leerzeichen
	const erst = serialisiere(zeile);
	const gelesen = parse(erst.text);
	if (passt(zeile.praefix, zeile.z, gelesen)) return erst;
	const geschuetzt: Z[] = [];
	let g = 100000;
	for (const z of zeile.z) {
		if (!z.sp && (z.lit || z.ch === '*' || z.ch === '_')) {
			g++;
			geschuetzt.push({ ...z, ch: '\\', sp: g, a: { ...z.a } }, { ...z, sp: g, a: { ...z.a } });
		} else geschuetzt.push(z);
	}
	const zwei = serialisiere({ praefix: zeile.praefix, z: geschuetzt });
	const gelesen2 = parse(zwei.text);
	if (!passt(zeile.praefix, geschuetzt, gelesen2)) return null;
	// pos auf die ursprünglichen Zeichen zurückführen
	const pos: number[] = [];
	let j = 0;
	for (const z of zeile.z) {
		if (!z.sp && (z.lit || z.ch === '*' || z.ch === '_')) {
			pos.push(zwei.pos[j]);
			j += 2;
		} else pos.push(zwei.pos[j++]);
	}
	return { text: zwei.text, pos };
}
