import { type App, Notice, PluginSettingTab, Setting } from 'obsidian';
import type EvergreenToolbar from './main.ts';
import { normFarbe } from './modell.ts';
import { EMOJI_START, zerlege } from './emojis.ts';
import { t as tx } from './sprache.ts';

export interface Farbe {
	name: string;
	farbe: string;
}
export interface Einstellungen {
	schriftfarben: Farbe[];
	markerfarben: Farbe[];
	letzteSchrift: string;
	letzterMarker: string;
	leisteAmHandy: boolean;
	farbenAnpassen: boolean;
	bearbeitenWieEvernote: boolean;
	importOrdner: string;
	emojiZuletzt: string[];
	emojiEigene: string;
}

// Die ersten sieben sind die Schriftfarben von Evernote, damit importierte und neue Farben gleich sind.
// Als Funktion, damit die Namen in der Sprache von Obsidian stehen.
export const schriftStandard = (): Farbe[] => [
	{ name: tx('Rot'), farbe: '#fc1233' },
	{ name: tx('Orange'), farbe: '#fb5f2c' },
	{ name: tx('Gelb'), farbe: '#e59e25' },
	{ name: tx('Grün'), farbe: '#18a841' },
	{ name: tx('Türkis'), farbe: '#1aa9b2' },
	{ name: tx('Blau'), farbe: '#2f6fe4' },
	{ name: tx('Lila'), farbe: '#b629d4' },
	{ name: tx('Pink'), farbe: '#e5338f' },
	{ name: tx('Braun'), farbe: '#8a5a2b' },
	{ name: tx('Grau'), farbe: '#5a5a5a' },
];
// Halb durchsichtig, damit der Text darauf in hell und dunkel lesbar bleibt.
export const markerStandard = (): Farbe[] => [
	{ name: tx('Grün'), farbe: '#4ade8066' },
	{ name: tx('Türkis'), farbe: '#22d3ee66' },
	{ name: tx('Blau'), farbe: '#60a5fa66' },
	{ name: tx('Lila'), farbe: '#c084fc66' },
	{ name: tx('Rosa'), farbe: '#f472b666' },
	{ name: tx('Orange'), farbe: '#fb923c66' },
	{ name: tx('Rot'), farbe: '#f8717166' },
];
export const standard = (): Einstellungen => ({
	schriftfarben: schriftStandard(),
	markerfarben: markerStandard(),
	letzteSchrift: '#fc1233',
	letzterMarker: '',
	leisteAmHandy: false,
	farbenAnpassen: true,
	bearbeitenWieEvernote: true,
	importOrdner: 'Evernote Import',
	emojiZuletzt: EMOJI_START,
	emojiEigene: '',
});

function sauber(liste: unknown, ersatz: () => Farbe[]): Farbe[] {
	if (!Array.isArray(liste)) return ersatz();
	const out: Farbe[] = [];
	for (const e of liste) {
		const f = e && typeof e.farbe === 'string' ? normFarbe(e.farbe) : null;
		if (f && f.startsWith('#')) out.push({ name: typeof e.name === 'string' && e.name.trim() ? e.name.trim() : f, farbe: f });
	}
	return out.length ? out : ersatz();
}

/** Macht aus gespeicherten Daten gültige Einstellungen, auch wenn die Datei beschädigt ist. */
export function leseEinstellungen(roh: unknown): Einstellungen {
	const r = (roh && typeof roh === 'object' ? roh : {}) as Partial<Einstellungen>;
	const STANDARD = standard();
	const e: Einstellungen = {
		schriftfarben: sauber(r.schriftfarben, schriftStandard),
		markerfarben: sauber(r.markerfarben, markerStandard),
		letzteSchrift: typeof r.letzteSchrift === 'string' ? r.letzteSchrift : STANDARD.letzteSchrift,
		letzterMarker: typeof r.letzterMarker === 'string' ? r.letzterMarker : '',
		leisteAmHandy: r.leisteAmHandy === true,
		farbenAnpassen: r.farbenAnpassen !== false,
		bearbeitenWieEvernote: r.bearbeitenWieEvernote !== false,
		importOrdner: typeof r.importOrdner === 'string' && r.importOrdner.trim() ? r.importOrdner.trim() : STANDARD.importOrdner,
		emojiZuletzt: Array.isArray(r.emojiZuletzt) && r.emojiZuletzt.length ? r.emojiZuletzt.filter((x) => typeof x === 'string' && x.length > 0 && x.length < 30).slice(0, 12) : [...EMOJI_START],
		emojiEigene: typeof r.emojiEigene === 'string' ? r.emojiEigene.slice(0, 2000) : '',
	};
	if (!e.schriftfarben.some((f) => f.farbe === e.letzteSchrift)) e.letzteSchrift = e.schriftfarben[0].farbe;
	if (e.letzterMarker !== '' && !e.markerfarben.some((f) => f.farbe === e.letzterMarker)) e.letzterMarker = '';
	return e;
}

export class EinstellungsSeite extends PluginSettingTab {
	plugin: EvergreenToolbar;
	private frage = ''; // was gerade auf den zweiten Klick wartet
	constructor(app: App, plugin: EvergreenToolbar) {
		super(app, plugin);
		this.plugin = plugin;
	}

	hide(): void {
		this.frage = '';
	}

	display(): void {
		const el = this.containerEl;
		el.empty();
		const p = this.plugin;
		const speichern = async () => {
			await p.speichern();
		};

		this.palette(el, tx('Schriftfarben'), tx('Diese Farben zeigt der Knopf „Schriftfarbe“. Ändere Name oder Farbe, lösche eine Farbe oder füge eine hinzu.'), p.einstellungen.schriftfarben, schriftStandard, false);
		this.palette(el, tx('Textmarker'), tx('Der erste Marker ist immer der gelbe Standard-Marker von Obsidian. Diese Farben kommen dazu.'), p.einstellungen.markerfarben, markerStandard, true);

		new Setting(el).setName(tx('Emojis')).setHeading();
		new Setting(el)
			.setName(tx('Eigene Emojis'))
			.setDesc(tx('Diese Emojis stehen im Menü „Einfügen“ ganz oben unter „Meine“. Einfach hintereinander eintippen oder einfügen.'))
			.addTextArea((t) => {
				t.setPlaceholder(tx('zum Beispiel 💥 ⚡ 📖'))
					.setValue(p.einstellungen.emojiEigene)
					.onChange(async (v) => {
						p.einstellungen.emojiEigene = zerlege(v).join(' ');
						await speichern();
					});
				t.inputEl.rows = 2;
			});

		new Setting(el).setName(tx('Anzeige')).setHeading();
		new Setting(el)
			.setName(tx('Farben gut lesbar machen'))
			.setDesc(tx('Passt zu helle oder zu dunkle Schriftfarben in der Anzeige an das helle oder dunkle Design an. Die Notiz selbst bleibt unverändert.'))
			.addToggle((t) =>
				t.setValue(p.einstellungen.farbenAnpassen).onChange(async (v) => {
					p.einstellungen.farbenAnpassen = v;
					await speichern();
				})
			);
		new Setting(el)
			.setName(tx('Farbigen Text wie in Evernote bearbeiten'))
			.setDesc(tx('An: Der Code der Formatierung bleibt beim Schreiben versteckt. Aus: Obsidian zeigt farbige Stellen als festen Block und blendet beim Hineinklicken den Code ein.'))
			.addToggle((t) =>
				t.setValue(p.einstellungen.bearbeitenWieEvernote).onChange(async (v) => {
					p.einstellungen.bearbeitenWieEvernote = v;
					await speichern();
				})
			);

		new Setting(el).setName(tx('iPhone')).setHeading();
		new Setting(el)
			.setName(tx('Knöpfe in die Leiste über der Tastatur legen'))
			.setDesc(tx('Trägt die Knöpfe dieser Leiste in Obsidians eigene Leiste über der Handy-Tastatur ein. Ändern kannst du das später unter Einstellungen → Werkzeugleiste.'))
			.addButton((b) =>
				b.setButtonText(tx('Jetzt eintragen')).onClick(() => {
					new Notice(p.handyLeisteEinrichten() ? tx('Die Knöpfe sind eingetragen.') : tx('Das hat nicht geklappt. Bitte die Knöpfe unter Einstellungen → Werkzeugleiste von Hand hinzufügen.'));
				})
			);
		new Setting(el)
			.setName(tx('Eigene Leiste auch auf dem iPhone oben zeigen'))
			.setDesc(tx('Normal aus: Auf dem iPhone nutzt du die Leiste über der Tastatur. Sie verdeckt keinen Text.'))
			.addToggle((t) =>
				t.setValue(p.einstellungen.leisteAmHandy).onChange(async (v) => {
					p.einstellungen.leisteAmHandy = v;
					await speichern();
				})
			);

		new Setting(el).setName(tx('Evernote')).setHeading();
		new Setting(el)
			.setName(tx('Evernote-Datei importieren'))
			.setDesc(tx('Liest eine ENEX-Datei aus Evernote und behält Farben, Marker, große Schrift und Unterstreichung. Bestehende Notizen werden nie überschrieben.'))
			.addButton((b) => b.setButtonText(tx('Datei wählen …')).onClick(() => p.importOeffnen()));
	}

	private palette(el: HTMLElement, titel: string, hilfe: string, liste: Farbe[], standard: () => Farbe[], alpha: boolean): void {
		const p = this.plugin;
		new Setting(el).setName(titel).setDesc(hilfe).setHeading();
		liste.forEach((f, i) => {
			const s = new Setting(el);
			s.settingEl.addClass('evl-farbzeile');
			s.addColorPicker((c) =>
				c.setValue(f.farbe.slice(0, 7)).onChange(async (v) => {
					f.farbe = alpha ? v.toLowerCase() + '66' : v.toLowerCase();
					await p.speichern();
				})
			);
			s.addText((t) => {
				t.setPlaceholder(tx('Name'))
					.setValue(f.name)
					.onChange(async (v) => {
						f.name = v.trim() || f.farbe;
						await p.speichern();
					});
				t.inputEl.setAttr('aria-label', tx('Name der Farbe'));
			});
			const id = titel + ':' + i;
			if (liste.length > 1) {
				s.addButton((b) => {
					b.setButtonText(this.frage === id ? tx('Wirklich löschen') : tx('Löschen')).onClick(async () => {
						if (this.frage !== id) {
							this.frage = id;
							this.display();
							return;
						}
						this.frage = '';
						liste.splice(i, 1);
						await p.speichern();
						this.display();
					});
					if (this.frage === id) b.setWarning();
				});
			}
		});
		new Setting(el)
			.addButton((b) =>
				b.setButtonText(tx('Farbe hinzufügen')).onClick(async () => {
					liste.push({ name: tx('Neue Farbe'), farbe: alpha ? '#facc1566' : '#0ea5e9' });
					await p.speichern();
					this.display();
				})
			)
			.addButton((b) => {
				const id = titel + ':standard';
				b.setButtonText(this.frage === id ? tx('Wirklich zurücksetzen') : tx('Auf Standard zurücksetzen')).onClick(async () => {
					if (this.frage !== id) {
						this.frage = id;
						this.display();
						return;
					}
					this.frage = '';
					liste.splice(0, liste.length, ...standard());
					await p.speichern();
					this.display();
				});
				if (this.frage === id) b.setWarning();
			});
	}
}
