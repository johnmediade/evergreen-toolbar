// Die feste Leiste über dem Editor.
import { type MarkdownView, Menu, Modal, Platform, setIcon, setTooltip, type App } from 'obsidian';
import type EvergreenToolbar from './main.ts';
import type { Farbe } from './einstellungen.ts';
import { inTabellenzelle, type Zustand } from './befehle.ts';
import { EMOJI_GRUPPEN, emojiName, gruppenName, sucheEmojis, zerlege } from './emojis.ts';
import { t as tx } from './sprache.ts';

type Art = 'c' | 'bg';

/** Als Funktion, damit die Namen in der Sprache von Obsidian stehen. */
export const stile = (): { name: string; stufe: number; icon: string }[] => [
	{ name: tx('Normaler Text'), stufe: 0, icon: 'pilcrow' },
	{ name: tx('Überschrift 1'), stufe: 1, icon: 'heading-1' },
	{ name: tx('Überschrift 2'), stufe: 2, icon: 'heading-2' },
	{ name: tx('Überschrift 3'), stufe: 3, icon: 'heading-3' },
	{ name: tx('Überschrift 4'), stufe: 4, icon: 'heading-4' },
];

const einfuegen = (): { name: string; aktion: string; icon: string }[] => [
	{ name: tx('Tabelle'), aktion: 'tabelle', icon: 'table' },
	{ name: tx('Trennlinie'), aktion: 'linie', icon: 'minus' },
	{ name: tx('Zitat'), aktion: 'zitat', icon: 'quote' },
	{ name: tx('Bild oder Datei'), aktion: 'datei', icon: 'paperclip' },
];

export function farbenFuer(plugin: EvergreenToolbar, art: Art): Farbe[] {
	return art === 'c' ? plugin.einstellungen.schriftfarben : [{ name: tx('Gelb (Standard)'), farbe: '' }, ...plugin.einstellungen.markerfarben];
}
function musterStil(art: Art, farbe: string): string {
	return art === 'c' ? farbe : farbe || 'var(--text-highlight-bg)';
}
function taste(el: HTMLElement, tun: () => void): void {
	el.addEventListener('keydown', (e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			tun();
		}
	});
}

export interface EinfuegenOptionen {
	/** Suchfeld zeigen (nicht in Tabellenzellen: dort würde der Klick ins Feld die Zelle schließen). */
	suche: boolean;
	/** Suchfeld gleich aktiv machen, damit man sofort tippen kann. */
	fokus: boolean;
	/** Enter im Suchfeld: ersten Treffer einfügen. */
	enter: (zeichen: string) => void;
}

/** Inhalt des Menüs „Einfügen“: vier Bausteine, Suchfeld und die Emojis. Für das schwebende Feld (Mac) und das Fenster (iPhone). */
export function baueEinfuegen(el: HTMLElement, plugin: EvergreenToolbar, aktion: (a: string) => void, emoji: (e: string) => void, opt: EinfuegenOptionen): void {
	const liste = el.createDiv('evl-bausteine');
	for (const b of einfuegen()) {
		const k = liste.createDiv({ cls: 'evl-baustein', attr: { role: 'menuitem', tabindex: '0' } });
		setIcon(k.createSpan('evl-baustein-icon'), b.icon);
		k.createSpan({ text: b.name });
		k.addEventListener('click', () => aktion(b.aktion));
		taste(k, () => aktion(b.aktion));
	}
	const such = opt.suche ? el.createEl('input', { type: 'search', cls: 'evl-suche', attr: { placeholder: tx('Emoji suchen, zum Beispiel Feuer'), 'aria-label': tx('Emoji suchen'), spellcheck: 'false', enterkeyhint: 'done' } }) : null;
	const rollen = el.createDiv('evl-emojis');
	const gruppe = (name: string, zeichen: string[]) => {
		if (!zeichen.length) return;
		rollen.createDiv({ cls: 'evl-emoji-titel', text: name });
		const raster = rollen.createDiv('evl-emoji-raster');
		for (const z of zeichen) {
			const name = emojiName(z);
			const k = raster.createDiv({ cls: 'evl-emoji', text: z, attr: { role: 'menuitem', tabindex: '0', 'aria-label': tx('{name} einfügen', { name }) } });
			if (name !== z) setTooltip(k, name, { placement: 'bottom' });
			k.addEventListener('click', () => emoji(z));
			taste(k, () => emoji(z));
		}
	};
	const treffer = (): string[] => (such ? sucheEmojis(such.value, [...zerlege(plugin.einstellungen.emojiEigene), ...plugin.einstellungen.emojiZuletzt]) : []);
	const zeichne = () => {
		rollen.empty();
		rollen.scrollTop = 0;
		if (such && such.value.trim()) {
			const t = treffer();
			if (t.length) gruppe(tx('Treffer'), t);
			else rollen.createDiv({ cls: 'evl-emoji-leer', text: tx('Nichts gefunden. Versuch ein anderes Wort, zum Beispiel „Herz“ oder „Licht“.') });
			return;
		}
		gruppe(tx('Meine'), zerlege(plugin.einstellungen.emojiEigene));
		gruppe(tx('Zuletzt benutzt'), plugin.einstellungen.emojiZuletzt);
		for (const g of EMOJI_GRUPPEN) gruppe(gruppenName(g.name), g.emojis.map((e) => e.z));
	};
	zeichne();
	if (!such) return;
	such.addEventListener('input', zeichne);
	such.addEventListener('keydown', (e) => {
		if (e.key !== 'Enter' || e.isComposing) return;
		e.preventDefault();
		const t = treffer();
		if (t.length) opt.enter(t[0]);
	});
	if (opt.fokus) window.setTimeout(() => such.focus(), 0);
}

/** Fenster fürs iPhone und für Befehle ohne Leiste. */
export class EinfuegenFenster extends Modal {
	constructor(app: App, private plugin: EvergreenToolbar, private aktion: (a: string) => void, private emoji: (e: string) => void) {
		super(app);
	}
	onOpen(): void {
		this.setTitle(tx('Einfügen'));
		this.contentEl.addClass('evl-einfuegen');
		const waehle = (e: string) => {
			this.close();
			this.emoji(e);
		};
		baueEinfuegen(
			this.contentEl,
			this.plugin,
			(a) => {
				this.close();
				this.aktion(a);
			},
			waehle,
			// am Handy nicht sofort ins Suchfeld springen: die Tastatur würde die Auswahl verdecken
			{ suche: true, fokus: !Platform.isMobile, enter: waehle }
		);
	}
	onClose(): void {
		this.contentEl.empty();
	}
}

/** Auswahlfenster fürs iPhone: große Flächen mit Namen. */
export class FarbFenster extends Modal {
	constructor(app: App, private plugin: EvergreenToolbar, private art: Art, private waehle: (farbe: string | null) => void) {
		super(app);
	}
	onOpen(): void {
		this.setTitle(this.art === 'c' ? tx('Schriftfarbe') : tx('Textmarker'));
		const liste = this.contentEl.createDiv('evl-fenster-liste');
		for (const f of farbenFuer(this.plugin, this.art)) {
			const b = liste.createEl('button', { cls: 'evl-fenster-knopf' });
			const m = b.createSpan('evl-muster');
			m.style.backgroundColor = musterStil(this.art, f.farbe);
			b.createSpan({ text: f.name });
			b.addEventListener('click', () => {
				this.close();
				this.waehle(f.farbe);
			});
		}
		const weg = liste.createEl('button', { cls: 'evl-fenster-knopf' });
		setIcon(weg.createSpan('evl-muster evl-muster-leer'), 'ban');
		weg.createSpan({ text: this.art === 'c' ? tx('Farbe entfernen') : tx('Marker entfernen') });
		weg.addEventListener('click', () => {
			this.close();
			this.waehle(null);
		});
	}
	onClose(): void {
		this.contentEl.empty();
	}
}

export class Leiste {
	el: HTMLElement;
	private palette: HTMLElement | null = null;
	private zu: (() => void) | null = null;
	private striche: Partial<Record<Art, HTMLElement>> = {};
	private knoepfe: Record<string, HTMLElement> = {};
	private aa: HTMLElement | null = null;

	constructor(private plugin: EvergreenToolbar, public view: MarkdownView) {
		this.el = createDiv({ cls: 'evl-leiste', attr: { role: 'toolbar', 'aria-label': tx('Formatierung') } });
		// Klicks dürfen dem Editor weder Fokus noch Markierung nehmen
		this.el.addEventListener('mousedown', (e) => e.preventDefault());
		this.baue();
	}

	private knopf(eltern: HTMLElement, icon: string, titel: string, tun: (e: MouseEvent) => void, cls = ''): HTMLElement {
		const b = eltern.createDiv({ cls: 'clickable-icon evl-knopf ' + cls, attr: { role: 'button', tabindex: '0', 'aria-label': titel } });
		if (icon) setIcon(b, icon);
		setTooltip(b, titel, { placement: 'bottom' });
		b.addEventListener('click', (e) => {
			e.preventDefault();
			tun(e);
		});
		taste(b, () => b.click());
		return b;
	}

	/** Knopf für eine einfache Aktion. Er wird gemerkt, damit er anzeigen kann, ob die Aktion gerade aktiv ist. */
	private akt(eltern: HTMLElement, icon: string, titel: string, aktion: string): void {
		this.knoepfe[aktion] = this.knopf(eltern, icon, titel, () => this.plugin.tue(this.view, aktion));
	}

	private gruppe(): HTMLElement {
		return this.el.createDiv('evl-gruppe');
	}

	private baue(): void {
		const p = this.plugin;
		const v = this.view;
		let g = this.gruppe();
		const ein = this.knopf(g, 'circle-plus', tx('Einfügen: Tabelle, Trennlinie, Zitat, Bild, Emoji'), () => this.oeffneEinfuegen(ein), 'evl-breit evl-einfuegen-knopf');
		ein.createSpan({ text: tx('Einfügen'), cls: 'evl-wort' });
		setIcon(ein.createSpan('evl-pfeil'), 'chevron-down');
		ein.setAttr('aria-haspopup', 'true');

		g = this.gruppe();
		this.akt(g, 'undo-2', tx('Rückgängig'), 'undo');
		this.akt(g, 'redo-2', tx('Wiederholen'), 'redo');

		g = this.gruppe();
		const stil = this.knopf(g, '', tx('Textstil: normaler Text oder Überschrift'), (e) => p.stilMenue(v, e), 'evl-breit');
		this.aa = stil.createSpan({ text: 'Aa', cls: 'evl-aa' });
		setIcon(stil.createSpan('evl-pfeil'), 'chevron-down');
		this.knoepfe.stil = stil;
		this.akt(g, 'a-large-small', tx('Große Schrift an oder aus'), 'gross');

		g = this.gruppe();
		this.farbKnopf(g, 'c', 'baseline', tx('Schriftfarbe'));

		g = this.gruppe();
		this.akt(g, 'bold', tx('Fett'), 'fett');
		this.akt(g, 'italic', tx('Kursiv'), 'kursiv');
		this.akt(g, 'underline', tx('Unterstrichen'), 'unterstrichen');
		this.akt(g, 'strikethrough', tx('Durchgestrichen'), 'durchgestrichen');

		g = this.gruppe();
		this.farbKnopf(g, 'bg', 'highlighter', tx('Textmarker'));

		g = this.gruppe();
		this.akt(g, 'list', tx('Aufzählung'), 'aufzaehlung');
		this.akt(g, 'list-ordered', tx('Nummerierung'), 'nummerierung');
		this.akt(g, 'list-checks', tx('Checkliste'), 'checkliste');

		g = this.gruppe();
		this.akt(g, 'link', tx('Link einfügen'), 'link');

		g = this.gruppe();
		this.akt(g, 'indent-increase', tx('Einrücken (in Listen)'), 'einruecken');
		this.akt(g, 'indent-decrease', tx('Ausrücken (in Listen)'), 'ausruecken');

		g = this.gruppe();
		this.akt(g, 'remove-formatting', tx('Formatierung entfernen'), 'entfernen');
		this.aktualisiere();
	}

	private farbKnopf(g: HTMLElement, art: Art, icon: string, name: string): void {
		const p = this.plugin;
		const paar = g.createDiv('evl-paar');
		const haupt = this.knopf(paar, icon, tx('{name}: zuletzt benutzte Farbe anwenden oder entfernen', { name }), () => p.farbe(this.view, art, art === 'c' ? p.einstellungen.letzteSchrift : p.einstellungen.letzterMarker), 'evl-farbknopf');
		this.striche[art] = haupt.createSpan('evl-strich');
		this.knoepfe[art] = haupt;
		const pfeil = this.knopf(paar, 'chevron-down', tx('{name}: Farbe wählen', { name }), () => this.oeffnePalette(art, paar), 'evl-pfeilknopf');
		pfeil.setAttr('aria-haspopup', 'true');
	}

	aktualisiere(): void {
		const e = this.plugin.einstellungen;
		if (this.striche.c) this.striche.c.style.backgroundColor = e.letzteSchrift;
		if (this.striche.bg) this.striche.bg.style.backgroundColor = musterStil('bg', e.letzterMarker);
	}

	/** Zeigt an den Knöpfen, was an der Schreibmarke aktiv ist. */
	zeige(z: Zustand): void {
		const an: Record<string, boolean> = {
			fett: z.b,
			kursiv: z.i,
			durchgestrichen: z.s,
			unterstrichen: z.u,
			gross: z.gr,
			c: z.c !== null,
			bg: z.bg !== null,
			stil: z.stufe > 0,
			aufzaehlung: z.liste === 'punkt',
			nummerierung: z.liste === 'nummer',
			checkliste: z.liste === 'aufgabe',
		};
		for (const [k, wert] of Object.entries(an)) {
			const b = this.knoepfe[k];
			if (!b) continue;
			b.toggleClass('is-active', wert);
			b.setAttr('aria-pressed', wert ? 'true' : 'false');
		}
		if (this.aa) this.aa.setText(z.stufe > 0 ? tx('Ü') + z.stufe : 'Aa');
	}

	/** Öffnet ein schwebendes Feld unter dem Knopf. */
	private oeffneFeld(anker: HTMLElement, cls: string, fuelle: (feld: HTMLElement) => void): void {
		if (this.palette) {
			this.schliessePalette();
			return;
		}
		const doc = anker.ownerDocument;
		const pal = doc.body.createDiv({ cls: 'evl-palette menu ' + cls, attr: { role: 'menu' } });
		// Klicks nehmen dem Editor den Fokus nicht weg. Ausnahme: das Suchfeld, dort muss man tippen können.
		pal.addEventListener('mousedown', (e) => {
			if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
		});
		fuelle(pal);
		const r = anker.getBoundingClientRect();
		pal.style.top = r.bottom + 4 + 'px';
		pal.style.left = Math.max(8, Math.min(r.left, doc.documentElement.clientWidth - pal.offsetWidth - 8)) + 'px';
		pal.style.maxHeight = Math.max(160, doc.documentElement.clientHeight - r.bottom - 16) + 'px';
		this.palette = pal;
		const aussen = (e: Event) => {
			if (!pal.contains(e.target as Node) && !anker.contains(e.target as Node)) this.schliessePalette();
		};
		const esc = (e: KeyboardEvent) => {
			if (e.key === 'Escape') this.schliessePalette();
		};
		doc.addEventListener('mousedown', aussen, true);
		doc.addEventListener('keydown', esc, true);
		this.zu = () => {
			doc.removeEventListener('mousedown', aussen, true);
			doc.removeEventListener('keydown', esc, true);
		};
	}

	private oeffneEinfuegen(anker: HTMLElement): void {
		const p = this.plugin;
		if (Platform.isPhone) {
			p.einfuegenFenster(this.view);
			return;
		}
		const zelle = inTabellenzelle(this.view.editor);
		this.oeffneFeld(anker, 'evl-einfuegen', (feld) =>
			baueEinfuegen(
				feld,
				p,
				(a) => {
					this.schliessePalette();
					p.tue(this.view, a);
				},
				(e) => {
					// offen lassen: oft kommen mehrere Emojis hintereinander
					p.emoji(this.view, e);
				},
				{
					suche: !zelle,
					fokus: !zelle,
					enter: (e) => {
						this.schliessePalette();
						p.emoji(this.view, e);
					},
				}
			)
		);
	}

	private oeffnePalette(art: Art, anker: HTMLElement): void {
		const p = this.plugin;
		if (Platform.isPhone) {
			new FarbFenster(p.app, p, art, (f) => p.farbe(this.view, art, f)).open();
			return;
		}
		this.oeffneFeld(anker, '', (pal) => {
			const raster = pal.createDiv('evl-raster');
			const aktuell = art === 'c' ? p.einstellungen.letzteSchrift : p.einstellungen.letzterMarker;
			for (const f of farbenFuer(p, art)) {
				const b = raster.createDiv({ cls: 'evl-muster evl-wahl' + (f.farbe === aktuell ? ' evl-aktiv' : ''), attr: { role: 'menuitem', tabindex: '0', 'aria-label': f.name } });
				b.style.backgroundColor = musterStil(art, f.farbe);
				setTooltip(b, f.name, { placement: 'bottom' });
				const waehle = () => {
					this.schliessePalette();
					p.farbe(this.view, art, f.farbe);
				};
				b.addEventListener('click', waehle);
				taste(b, waehle);
			}
			const weg = pal.createDiv({ cls: 'evl-ohne', attr: { role: 'menuitem', tabindex: '0' } });
			setIcon(weg.createSpan(), 'ban');
			weg.createSpan({ text: art === 'c' ? tx('Farbe entfernen') : tx('Marker entfernen') });
			const entferne = () => {
				this.schliessePalette();
				p.farbe(this.view, art, null);
			};
			weg.addEventListener('click', entferne);
			taste(weg, entferne);
		});
	}

	schliessePalette(): void {
		this.zu?.();
		this.zu = null;
		// stand der Fokus im Suchfeld, geht er zurück in den Text
		const zurueck = !!this.palette && this.palette.contains(this.palette.ownerDocument.activeElement);
		this.palette?.remove();
		this.palette = null;
		if (zurueck) this.view.editor.focus();
	}

	zerstoere(): void {
		this.schliessePalette();
		this.el.remove();
	}
}

export function stilMenue(plugin: EvergreenToolbar, view: MarkdownView, e: MouseEvent | null): void {
	const menu = new Menu();
	for (const s of stile()) menu.addItem((i) => i.setTitle(s.name).setIcon(s.icon).onClick(() => plugin.stil(view, s.stufe)));
	if (e) {
		const r = (e.currentTarget as HTMLElement | null)?.getBoundingClientRect();
		if (r) menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
		else menu.showAtMouseEvent(e);
	} else menu.showAtPosition({ x: window.innerWidth / 2 - 80, y: 120 });
}
