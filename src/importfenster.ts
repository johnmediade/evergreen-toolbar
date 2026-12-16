import { type App, Modal, Notice, Setting, TFolder, normalizePath } from 'obsidian';
import type EvergreenToolbar from './main.ts';
import { base64ZuBytes, dateiname, eigenschaften, enmlZuMarkdown, leseEnex, md5, type EnexNotiz } from './enex.ts';
import { t as tx } from './sprache.ts';

const ENDUNG: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'audio/mpeg': 'mp3', 'audio/x-m4a': 'm4a', 'audio/wav': 'wav', 'video/mp4': 'mp4', 'text/plain': 'txt' };

export interface ImportErgebnis {
	neu: string[];
	uebersprungen: string[];
	fehler: string[];
}

async function ordnerSichern(app: App, pfad: string): Promise<void> {
	const teile = pfad.split('/').filter(Boolean);
	let akt = '';
	for (const t of teile) {
		akt = akt ? akt + '/' + t : t;
		const da = app.vault.getAbstractFileByPath(akt);
		if (!da) await app.vault.createFolder(akt);
		else if (!(da instanceof TFolder)) throw new Error(tx('„{pfad}“ ist eine Datei, kein Ordner.', { pfad: akt }));
	}
}

/** Importiert eine Notiz. Überschreibt nie: Gibt es die Datei schon, wird sie übersprungen oder bekommt eine Nummer. */
export async function importiereNotiz(plugin: EvergreenToolbar, n: EnexNotiz, ordner: string, ueberspringen: boolean, erg: ImportErgebnis): Promise<void> {
	const app = plugin.app;
	const name = dateiname(n.titel);
	let pfad = normalizePath(`${ordner}/${name}.md`);
	if (app.vault.getAbstractFileByPath(pfad)) {
		if (ueberspringen) {
			erg.uebersprungen.push(name);
			return;
		}
		for (let i = 2; ; i++) {
			pfad = normalizePath(`${ordner}/${name} ${i}.md`);
			if (!app.vault.getAbstractFileByPath(pfad)) break;
		}
	}
	// Anhänge, die im Text vorkommen, zuerst speichern
	const gebraucht = new Set([...n.enml.matchAll(/<en-media[^>]*\shash="([0-9a-fA-F]{32})"/g)].map((m) => m[1].toLowerCase()));
	const einbettung = new Map<string, string>();
	let nr = 0;
	for (const a of n.anhaenge) {
		if (!gebraucht.size) break;
		const bytes = base64ZuBytes(a.base64);
		const hash = md5(bytes);
		if (!gebraucht.has(hash) || einbettung.has(hash)) continue;
		nr++;
		const endung = ENDUNG[a.mime] ?? (a.mime.split('/')[1] ?? 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 5);
		let dn = dateiname(a.name || `${name} ${nr}.${endung}`);
		if (!/\.[a-z0-9]{1,5}$/i.test(dn)) dn += '.' + endung;
		const ziel = await app.fileManager.getAvailablePathForAttachment(dn, pfad);
		const datei = await app.vault.createBinary(ziel, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
		einbettung.set(hash, `![[${datei.name}]]`);
	}
	const md = eigenschaften(n) + enmlZuMarkdown(n.enml, new DOMParser(), { marker: plugin.einstellungen.markerfarben.map((f) => f.farbe), anhang: (h) => einbettung.get(h) ?? null });
	const zeit: { ctime?: number; mtime?: number } = {};
	if (n.erstellt) zeit.ctime = n.erstellt.getTime();
	if (n.geaendert) zeit.mtime = n.geaendert.getTime();
	await app.vault.create(pfad, md + '\n', zeit);
	erg.neu.push(pfad);
}

/** Importiert alle Notizen aus dem Text einer ENEX-Datei. Der Zielordner muss schon bestehen. */
export async function importiereEnex(plugin: EvergreenToolbar, xml: string, dateiName: string, ordner: string, ueberspringen: boolean, erg: ImportErgebnis, melde?: (titel: string) => void): Promise<void> {
	let gefunden = 0;
	for (const n of leseEnex(xml)) {
		gefunden++;
		melde?.(n.titel || tx('Ohne Titel'));
		try {
			await importiereNotiz(plugin, n, ordner, ueberspringen, erg);
		} catch (e) {
			erg.fehler.push(`${n.titel || tx('Ohne Titel')}: ${e instanceof Error ? e.message : String(e)}`);
		}
		await sleep(0);
	}
	if (!gefunden) erg.fehler.push(tx('{datei}: keine Notizen gefunden. Ist es eine ENEX-Datei?', { datei: dateiName }));
}

export async function importiereInOrdner(plugin: EvergreenToolbar, xml: string, dateiName: string, ordner: string, ueberspringen: boolean): Promise<ImportErgebnis> {
	const erg: ImportErgebnis = { neu: [], uebersprungen: [], fehler: [] };
	const ziel = normalizePath(ordner.trim() || 'Evernote Import');
	await ordnerSichern(plugin.app, ziel);
	await importiereEnex(plugin, xml, dateiName, ziel, ueberspringen, erg);
	return erg;
}

export class ImportFenster extends Modal {
	private dateien: File[] = [];
	private ordner: string;
	private ueberspringen = true;
	private laeuft = false;

	constructor(app: App, private plugin: EvergreenToolbar) {
		super(app);
		this.ordner = plugin.einstellungen.importOrdner;
	}

	onOpen(): void {
		this.setTitle(tx('Evernote-Datei importieren'));
		const el = this.contentEl;
		el.createEl('p', { text: tx('So bekommst du die Datei: In Evernote ein Notizbuch oder einzelne Notizen markieren, dann „Exportieren“ wählen und das Format ENEX nehmen.'), cls: 'setting-item-description' });
		const stand = createDiv('evl-import-stand');
		new Setting(el)
			.setName(tx('ENEX-Datei'))
			.setDesc(tx('Du kannst mehrere Dateien auf einmal wählen.'))
			.addButton((b) =>
				b.setButtonText(tx('Datei wählen …')).onClick(() => {
					const input = createEl('input', { type: 'file', attr: { accept: '.enex', multiple: 'true' } });
					input.addEventListener('change', () => {
						this.dateien = Array.from(input.files ?? []);
						stand.setText(this.dateien.length ? tx('Gewählt: {dateien}', { dateien: this.dateien.map((f) => f.name).join(', ') }) : tx('Noch keine Datei gewählt.'));
					});
					input.click();
				})
			);
		new Setting(el)
			.setName(tx('Zielordner'))
			.setDesc(tx('Ordner im Vault. Er wird angelegt, wenn es ihn noch nicht gibt.'))
			.addText((t) => t.setValue(this.ordner).onChange((v) => (this.ordner = v)));
		new Setting(el)
			.setName(tx('Vorhandene Notizen überspringen'))
			.setDesc(tx('An: Gibt es im Zielordner schon eine Notiz mit demselben Namen, bleibt sie unberührt. Aus: Die neue Notiz bekommt eine Nummer am Namen.'))
			.addToggle((t) => t.setValue(this.ueberspringen).onChange((v) => (this.ueberspringen = v)));
		el.appendChild(stand);
		stand.setText(tx('Noch keine Datei gewählt.'));
		new Setting(el)
			.addButton((b) => b.setButtonText(tx('Schließen')).onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText(tx('Importieren'))
					.setCta()
					.onClick(async () => {
						if (this.laeuft) return;
						if (!this.dateien.length) {
							new Notice(tx('Bitte zuerst eine ENEX-Datei wählen.'));
							return;
						}
						const ordner = normalizePath(this.ordner.trim() || 'Evernote Import');
						this.laeuft = true;
						b.setDisabled(true);
						const erg: ImportErgebnis = { neu: [], uebersprungen: [], fehler: [] };
						try {
							await ordnerSichern(this.app, ordner);
							this.plugin.einstellungen.importOrdner = ordner;
							await this.plugin.speichern();
							for (const datei of this.dateien) {
								try {
									await importiereEnex(this.plugin, await datei.text(), datei.name, ordner, this.ueberspringen, erg, (titel) => stand.setText(tx('Importiere: {titel} …', { titel })));
								} catch (e) {
									erg.fehler.push(`${datei.name}: ${e instanceof Error ? e.message : String(e)}`);
								}
							}
						} catch (e) {
							erg.fehler.push(e instanceof Error ? e.message : String(e));
						}
						this.laeuft = false;
						b.setDisabled(false);
						stand.empty();
						stand.createEl('p', { text: tx('Fertig: {neu} importiert, {uebersprungen} übersprungen, {fehler} Fehler. Ordner: {ordner}', { neu: erg.neu.length, uebersprungen: erg.uebersprungen.length, fehler: erg.fehler.length, ordner }) });
						if (erg.fehler.length) {
							const ul = stand.createEl('ul');
							for (const f of erg.fehler.slice(0, 30)) ul.createEl('li', { text: f });
						}
						if (erg.neu.length === 1) {
							const f = this.app.vault.getFileByPath(erg.neu[0]);
							if (f) {
								this.close();
								await this.app.workspace.getLeaf(false).openFile(f);
							}
						}
					})
			);
	}
	onClose(): void {
		this.contentEl.empty();
	}
}
