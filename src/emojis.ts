// Emoji-Auswahl im Menü „Einfügen“. Jede Zeile: Emoji, dann deutsche Stichwörter für die Suche.
// Das erste Stichwort ist der Name (Tooltip und Vorlesetext). Die englischen Namen und Stichwörter stehen in emojis_en.ts.
import { EMOJI_EN, EMOJI_GRUPPEN_EN } from './emojis_en.ts';
import { istDeutsch } from './sprache.ts';

const ROH: { name: string; liste: string[] }[] = [
	{
		name: 'Glaube',
		liste: [
			'🙏 Beten gebet danke bitte hände', '✝️ Kreuz jesus christus glaube', '📖 Bibel buch wort lesen bibelstelle', '🕊️ Taube geist heiliger frieden', '🔥 Feuer flamme brennen erweckung leidenschaft', '❤️ Herz liebe rot',
			'👑 Krone könig herrschaft reich', '🙌 Lobpreis hände erhoben halleluja jubel', '⛪ Kirche gemeinde gottesdienst', '🌿 Zweig pflanze wachstum grün', '🍞 Brot abendmahl versorgung essen', '🍷 Wein kelch abendmahl',
			'🐑 Schaf lamm hirte herde', '⚓ Anker hoffnung halt fest', '🌅 Sonnenaufgang morgen neu anfang', '✨ Funkeln glanz herrlichkeit wunder', '💧 Tropfen wasser taufe träne', '🌊 Welle wasser sturm meer see',
			'⛰️ Berg gipfel höhe', '🌈 Regenbogen bund verheißung', '🕯️ Kerze licht stille', '🎺 Posaune trompete ruf signal', '🗝️ Alter_Schlüssel schlüssel alt geheimnis zugang', '🛡️ Schild schutz glaube rüstung',
			'⚔️ Schwerter kampf schwert geist', '🌾 Ähre ernte weizen saat', '🍇 Trauben weinstock frucht', '👣 Fußspuren nachfolge weg schritte', '🚪 Tür eingang offen anklopfen', '💎 Edelstein schatz wertvoll diamant',
		],
	},
	{
		name: 'Hinweise',
		liste: [
			'💥 Knall wichtig kernsatz explosion boom', '⚡ Blitz kraft schnell energie achtung', '❗ Ausrufezeichen wichtig achtung', '❓ Fragezeichen frage', '✅ Haken richtig erledigt ja', '❌ Falsch kreuz falsch nein fehler',
			'⚠️ Warnung achtung vorsicht', '💡 Idee glühbirne gedanke erkenntnis licht', '🎯 Ziel treffer fokus punkt', '📌 Pinnnadel merken festhalten', '👉 Zeigefinger_rechts zeigen rechts hinweis finger', '👇 Zeigefinger_unten zeigen unten finger',
			'👀 Augen sehen blick schauen', '🔑 Schlüssel lösung wichtig', '⭐ Stern highlight wichtig', '🧠 Gehirn denken verstand', '💬 Sprechblase zitat reden sagen', '🎤 Mikrofon zeugnis reden predigt',
			'🎬 Klappe szene geschichte film start', '🤔 Nachdenken überlegen frage hmm', '📝 Notiz schreiben aufschreiben', '🔍 Lupe suchen genau hinsehen', '🔔 Glocke erinnerung aufwachen', '⏳ Sanduhr zeit warten geduld',
			'🚫 Verboten stopp nein nicht', '➡️ Pfeil_rechts pfeil rechts weiter', '⬆️ Pfeil_hoch pfeil hoch oben', '⬇️ Pfeil_runter pfeil runter unten', '🔁 Wiederholen nochmal kreis', '🏁 Zielflagge ziel ende schluss',
		],
	},
	{
		name: 'Zahlen',
		liste: [
			'1️⃣ Eins 1 erstens punkt', '2️⃣ Zwei 2 zweitens', '3️⃣ Drei 3 drittens', '4️⃣ Vier 4 viertens', '5️⃣ Fünf 5 fünftens', '6️⃣ Sechs 6', '7️⃣ Sieben 7', '8️⃣ Acht 8', '9️⃣ Neun 9', '🔟 Zehn 10',
			'0️⃣ Null 0', '#️⃣ Raute nummer', '➕ Plus dazu mehr', '➖ Minus weniger', '✖️ Mal multiplizieren', '➗ Geteilt teilen', '💯 Hundert voll ganz prozent', '🅰️ Buchstabe_A buchstabe a', '🅱️ Buchstabe_B buchstabe b', '🔢 Zahlen ziffern',
		],
	},
	{
		name: 'Gesichter',
		liste: [
			'😀 Lachen fröhlich freude', '😊 Lächeln freundlich froh', '😂 Freudentränen tränen lachen lustig', '🤣 Lachanfall kringeln lachen lustig', '🙂 Leichtes_Lächeln lächeln ok', '😉 Zwinkern', '😍 Verliebt herzaugen begeistert', '🥰 Geliebt herzen warm',
			'😇 Engel heilig unschuldig', '😎 Cool sonnenbrille', '🤩 Begeistert staunen wow sterne', '🥹 Gerührt dankbar tränen', '😢 Traurig weinen träne', '😭 Heulen weinen sehr traurig', '😮 Staunen überrascht oh',
			'😳 Verlegen ertappt rot', '😔 Bedrückt nachdenklich traurig', '😤 Trotzig schnauben ärger', '😡 Wütend zorn ärger', '😱 Schock angst erschrocken', '🤯 Kopf_platzt kopf platzen überwältigt wow', '😴 Müde schlafen',
			'🤗 Umarmen herzlich', '🫣 Verstecken angst schauen', '🙄 Augenrollen genervt', '😬 Zähne unangenehm peinlich', '🥳 Feiern party freude', '🤨 Skeptisch zweifel', '😌 Erleichtert ruhe frieden', '🫠 Schmelzen überfordert',
		],
	},
	{
		name: 'Menschen',
		liste: [
			'👍 Daumen_hoch daumen hoch gut ja', '👎 Daumen_runter daumen runter schlecht nein', '👏 Klatschen applaus bravo', '🤝 Handschlag hände schütteln einigung bund', '💪 Stark kraft muskel', '🫶 Herzhände liebe', '✋ Hand stopp halt', '🤲 Offene_Hände hände offen empfangen geben',
			'☝️ Finger_hoch finger hoch eins gott achtung', '✌️ Frieden sieg zwei', '🤞 Daumen_drücken daumen drücken hoffen', '👋 Winken hallo tschüss', '🫵 Du zeigen dich', '🧎 Knien beten demut', '🚶 Gehen laufen weg', '🏃 Rennen laufen eile',
			'👨‍👩‍👧 Familie eltern kind', '👶 Baby kind neugeboren', '👦 Junge sohn kind', '👧 Mädchen tochter kind', '👨 Mann vater', '👩 Frau mutter', '👴 Alter_Mann mann alt opa', '👵 Alte_Frau frau alt oma',
			'🧑‍🤝‍🧑 Zwei_Menschen menschen zwei gemeinschaft freunde', '👥 Gruppe menschen leute', '🗣️ Sprechen reden stimme verkünden', '👂 Ohr hören zuhören', '👁️ Auge sehen', '🫂 Umarmung trost nähe',
		],
	},
	{
		name: 'Herzen',
		liste: [
			'❤️ Herz rot liebe', '🧡 Herz_orange herz orange', '💛 Herz_gelb herz gelb', '💚 Herz_grün herz grün', '💙 Herz_blau herz blau', '💜 Herz_lila herz lila', '🤍 Herz_weiß herz weiß rein', '🖤 Herz_schwarz herz schwarz', '🤎 Herz_braun herz braun', '💔 Gebrochenes_Herz herz gebrochen schmerz verletzt',
			'❤️‍🔥 Brennendes_Herz herz brennen leidenschaft feuer', '❤️‍🩹 Heilendes_Herz herz heilen heilung verbunden', '💕 Zwei_Herzen herzen herz liebe', '💖 Funkelndes_Herz herz funkeln liebe', '💝 Herz_als_Geschenk herz geschenk liebe',
		],
	},
	{
		name: 'Natur',
		liste: [
			'☀️ Sonne licht tag warm', '🌙 Mond nacht', '⭐ Stern', '🌟 Leuchtender_Stern stern leuchten glanz', '☁️ Wolke himmel', '🌧️ Regen wolke', '⛈️ Gewitter sturm blitz', '❄️ Schnee kalt winter', '🌪️ Wirbelsturm sturm wind chaos',
			'🌍 Erde welt globus', '🌱 Keim saat wachstum anfang', '🌳 Baum wurzeln stark', '🌻 Sonnenblume blume', '🌹 Rose blume liebe', '🍂 Herbst blätter vergehen', '🍎 Apfel frucht', '🐟 Fisch fische',
			'🦁 Löwe juda stark mut', '🦅 Adler flügel aufsteigen', '🐝 Biene fleiß honig', '🐜 Ameise fleiß klein', '🐍 Schlange versuchung feind', '🕷️ Spinne netz', '🐴 Pferd', '🐪 Kamel wüste nadelöhr',
			'🪨 Fels stein fundament', '🏜️ Wüste trocken einsam', '🏝️ Insel', '🌋 Vulkan ausbruch', '🌄 Sonnenaufgang berge morgen',
		],
	},
	{
		name: 'Alltag',
		liste: [
			'🏠 Haus zuhause heim', '🏗️ Baustelle bauen aufbau', '🚗 Auto fahren', '✈️ Flugzeug reise fliegen', '🚀 Rakete start durchbruch schnell', '⛵ Boot segeln schiff see', '🚦 Ampel stopp warten', '⏰ Wecker zeit aufwachen',
			'📅 Kalender datum termin', '📱 Handy telefon', '💻 Laptop computer arbeit', '📚 Bücher lernen lesen', '✏️ Stift schreiben', '🎁 Geschenk gabe gnade', '🎉 Feier party konfetti', '🎵 Musik note lied',
			'🎸 Gitarre musik lobpreis', '🏆 Pokal sieg gewinner', '⚽ Fußball sport', '💶 Euro geld finanzen', '💰 Geldsack geld reichtum', '🧮 Rechnen zählen abakus', '⚖️ Waage gerechtigkeit gericht', '🔨 Hammer bauen arbeit',
			'🧱 Ziegel mauer bauen', '🪜 Leiter aufstieg stufen', '🧭 Kompass richtung führung', '🗺️ Karte weg plan', '🔦 Taschenlampe licht dunkel', '🧩 Puzzle teil zusammen',
		],
	},
];

export interface Emoji {
	z: string;
	/** deutscher Name */
	name: string;
	/** englischer Name */
	nameEn: string;
	/** Stichwörter beider Sprachen, vereinfacht */
	suche: string;
}

function vereinfache(s: string): string {
	return s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
}

export const EMOJI_GRUPPEN: { name: string; emojis: Emoji[] }[] = ROH.map((g) => ({
	name: g.name,
	emojis: g.liste.map((eintrag) => {
		const k = eintrag.indexOf(' ');
		const z = eintrag.slice(0, k);
		const worte = eintrag.slice(k + 1);
		// Unterstrich im ersten Wort steht für ein Leerzeichen im Namen (z. B. Brennendes_Herz)
		const en = EMOJI_EN[z] ?? '';
		return {
			z,
			name: worte.split(' ')[0].replace(/_/g, ' '),
			nameEn: en.split(' ')[0].replace(/_/g, ' '),
			suche: vereinfache([worte, g.name, en, EMOJI_GRUPPEN_EN[g.name] ?? ''].join(' ').replace(/_/g, ' ')),
		};
	}),
}));

const NACH_ZEICHEN = new Map<string, Emoji>();
for (const g of EMOJI_GRUPPEN) for (const e of g.emojis) if (!NACH_ZEICHEN.has(e.z)) NACH_ZEICHEN.set(e.z, e);

/** Name eines Emojis für Tooltip und Vorlesetext. Unbekannte (eigene) Emojis heißen wie sie aussehen. */
export function emojiName(z: string): string {
	const e = NACH_ZEICHEN.get(z);
	if (!e) return z;
	return istDeutsch() ? e.name : e.nameEn || e.name;
}

/** Name einer Emoji-Gruppe in der Sprache von Obsidian. */
export function gruppenName(name: string): string {
	return istDeutsch() ? name : (EMOJI_GRUPPEN_EN[name] ?? name);
}

/**
 * Sucht Emojis. Mehrere Wörter müssen alle passen. Treffer am Wortanfang stehen vorn.
 * eigene: Emojis aus „Meine“ und „Zuletzt benutzt“, die über ihr Zeichen gefunden werden können.
 */
export function sucheEmojis(frage: string, eigene: string[] = []): string[] {
	const teile = vereinfache(frage).split(/\s+/).filter(Boolean);
	if (!teile.length) return [];
	const vorn: string[] = [];
	const hinten: string[] = [];
	const gesehen = new Set<string>();
	const roh = frage.trim();
	for (const z of eigene) {
		if (z === roh && !gesehen.has(z)) {
			gesehen.add(z);
			vorn.push(z);
		}
	}
	for (const g of EMOJI_GRUPPEN) {
		for (const e of g.emojis) {
			if (gesehen.has(e.z)) continue;
			if (e.z === roh) {
				gesehen.add(e.z);
				vorn.push(e.z);
				continue;
			}
			const worte = e.suche.split(' ');
			if (!teile.every((t) => worte.some((w) => w.includes(t)))) continue;
			gesehen.add(e.z);
			if (teile.every((t) => worte.some((w) => w.startsWith(t)))) vorn.push(e.z);
			else hinten.push(e.z);
		}
	}
	return [...vorn, ...hinten];
}

export const EMOJI_START = ['💥', '⚡', '📖', '🙏', '🔥', '🎬', '🍞', '🌊', '👀', '🎤', '🤔', '🕊️'];

/** Zerlegt einen Text in einzelne Emojis (auch zusammengesetzte wie 👨‍👩‍👧 oder 1️⃣). */
export function zerlege(text: string): string[] {
	const out: string[] = [];
	const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
	const teile = Seg ? [...new Seg('de', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : text.split(/\s+/);
	for (const t of teile) {
		const s = t.trim();
		if (s && !out.includes(s)) out.push(s);
	}
	return out;
}
