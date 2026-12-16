import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, schreibeSicher, serialisiere, unterschied, index, kuerze, hatAlle, setze, loescheAlles, klartext, brauchtOrdnung, istUnserHtml, type AttrKey } from '../src/modell.ts';

function rund(t: string): string { return serialisiere(parse(t)).text; }
function wende(t: string, wort: string, key: AttrKey, wert: string | true | undefined): string {
	const z = parse(t);
	const roh = klartext(z); const k = roh.indexOf(wort);
	assert.ok(k >= 0, 'Wort nicht gefunden: ' + wort);
	setze(z, k, k + wort.length, key, wert);
	const neu = serialisiere(z);
	// Änderungen anwenden und prüfen, dass sie zum selben Text führen
	let out = t; for (const c of unterschied(parse(t), neu).reverse()) out = out.slice(0, c.von) + c.text + out.slice(c.bis);
	assert.equal(out, neu.text);
	assert.equal(klartext(parse(neu.text)), roh, 'Klartext verändert');
	return neu.text;
}

test('bleibt gleich, wenn nichts zu tun ist', () => {
	for (const t of [
		'Normaler Text.', '## Überschrift', '- Punkt **fett** und *kursiv*', '1. Eins ~~weg~~ ==markiert==',
		'<span style="color:#18a841">30 Die Apostel kehrten zurück.</span>', '**<span style="color:#fc1233">rot fett</span>**',
		'Text mit [Link](https://example.org/a_b*c) und `code *x*` und [[Notiz|Name]].', '5 * 3 = 15 und a_b_c', '- [ ] Aufgabe <u>wichtig</u>',
		'<mark style="background:#ffd00066">gelb</mark> und <span style="font-size:1.25em">groß</span>', '> Zitat **fett**', 'Tag #notiz und \\*kein\\* Stern',
	]) assert.equal(rund(t), t);
});

test('Farbe setzen und wieder entfernen', () => {
	const a = wende('Jesus weiß bereits, was er tun will.', 'weiß bereits', 'c', '#18a841');
	assert.equal(a, 'Jesus <span style="color:#18a841">weiß bereits</span>, was er tun will.');
	assert.equal(wende(a, 'weiß bereits', 'c', undefined), 'Jesus weiß bereits, was er tun will.');
});

test('Markdown steht außen, HTML innen', () => {
	assert.equal(wende('<span style="color:#18a841">Und ich war nie so happy damit</span>', 'nie so happy', 'b', true),
		'<span style="color:#18a841">Und ich war </span>**<span style="color:#18a841">nie so happy</span>**<span style="color:#18a841"> damit</span>');
	assert.equal(rund('<span style="color:#18a841">a **b** c</span>'), '<span style="color:#18a841">a </span>**<span style="color:#18a841">b</span>**<span style="color:#18a841"> c</span>');
	assert.equal(wende('**ganz fett**', 'ganz fett', 'c', '#fc1233'), '**<span style="color:#fc1233">ganz fett</span>**');
});

test('Farbe wechseln, verschachteln, teilen', () => {
	const t = '<span style="color:#18a841">eins zwei drei</span>';
	assert.equal(wende(t, 'zwei', 'c', '#fc1233'), '<span style="color:#18a841">eins</span> <span style="color:#fc1233">zwei</span> <span style="color:#18a841">drei</span>');
	assert.equal(wende(t, 'zwei', 'u', true), '<span style="color:#18a841">eins <u>zwei</u> drei</span>');
	assert.equal(wende(t, 'zwei', 'c', undefined), '<span style="color:#18a841">eins</span> zwei <span style="color:#18a841">drei</span>');
});

test('Link und Code bleiben heil', () => {
	const L = 'Siehe [die Seite](https://example.org) dort';
	assert.equal(wende(L, L, 'c', '#18a841'),
		'<span style="color:#18a841">Siehe</span> [<span style="color:#18a841">die Seite</span>](https://example.org) <span style="color:#18a841">dort</span>');
	assert.equal(wende(L, L, 'b', true), '**Siehe [die Seite](https://example.org) dort**');
	assert.equal(wende('a `x` b', 'a `x` b', 'c', '#18a841'), '<span style="color:#18a841">a</span> `x` <span style="color:#18a841">b</span>');
});

test('Marker: Standard als ==, Farbe als mark', () => {
	assert.equal(wende('ein Wort hier', 'Wort', 'bg', ''), 'ein ==Wort== hier');
	assert.equal(wende('ein Wort hier', 'Wort', 'bg', '#7bf59b66'), 'ein <mark style="background:#7bf59b66">Wort</mark> hier');
	assert.equal(wende('ein ==Wort== hier', 'Wort', 'bg', '#7bf59b66'), 'ein <mark style="background:#7bf59b66">Wort</mark> hier');
});

test('Sternchen-Sonderfälle werden zu HTML', () => {
	assert.equal(wende('Wort(x) mehr', '(x)', 'b', true), 'Wort<b>(x)</b> mehr');
	const t = wende('fett kursiv', 'fett', 'b', true);
	assert.equal(wende(t, 'kursiv', 'i', true), '**fett** *kursiv*');
	const eng = wende(wende('abcd', 'ab', 'b', true), 'cd', 'i', true);
	assert.equal(klartext(parse(eng)), 'abcd');
});

test('fremde Schreibweisen werden gelesen', () => {
	assert.equal(rund('<font color="#FF0000">rot</font>'), '<span style="color:#ff0000">rot</span>');
	assert.equal(rund('<span style="color:rgb(24, 168, 65);--inversion-type-color:simple;">grün</span>'), '<span style="color:#18a841">grün</span>');
	assert.equal(rund('_kursiv_ und __fett__'), '*kursiv* und **fett**');
	assert.equal(rund('<b>fett</b> <i>kursiv</i>'), '**fett** *kursiv*');
	assert.equal(rund('<span style="font-size: 18px;"><span style="color:#fb5f2c">Frage</span></span>'), '<span style="color:#fb5f2c"><span style="font-size:1.25em">Frage</span></span>');
});

test('Fremdes HTML bleibt unangetastet', () => {
	const t = 'a <span class="x">b</span> c <br> <span style="color:#18a841">d';
	assert.equal(rund(t), t);
	assert.equal(parse(t).fremd, true);
	assert.equal(istUnserHtml('<span style="color:#18a841">d</span>'), true);
	assert.equal(istUnserHtml('<span class="x">d</span>'), false);
	assert.equal(istUnserHtml('<span style="color:#18a841">a<br>b</span>'), false);
});

test('Ordnung nötig, wenn Markdown im HTML steht', () => {
	assert.equal(brauchtOrdnung(parse('<span style="color:#18a841">a **b** c</span>')), true);
	assert.equal(brauchtOrdnung(parse('**<span style="color:#18a841">b</span>**')), false);
});

test('Alles entfernen', () => {
	const z = parse('- **<span style="color:#18a841">fett grün</span>** und <u>unter</u> ==gelb==');
	loescheAlles(z, 0, z.z.length);
	assert.equal(serialisiere(z).text, '- fett grün und unter gelb');
});

test('Bereich, Kürzen, hatAlle', () => {
	const z = parse('- <span style="color:#18a841">grün</span> rest');
	const [a, b] = kuerze(z, ...index(z, 0, z.text.length));
	assert.equal(hatAlle(z, a, b, 'c', '#18a841'), 'nein');
	const [c, d] = index(z, z.text.indexOf('grün'), z.text.indexOf('grün') + 4);
	assert.equal(hatAlle(z, c, d, 'c', '#18a841'), 'ja');
});

test('Zufall: Klartext bleibt immer erhalten und Ergebnis ist stabil', () => {
	const teile = ['Wort', ' ', 'zwei', ', ', '(x)', '**', '*', '_', '~~', '==', '<u>', '</u>', '<span style="color:#18a841">', '</span>', '<mark>', '</mark>', '[a](b)', '`c`', ' 5 * 3 ', '💥', '„Zitat“', '<br>', '\\*', 'https://x.de/a_b', '#tag'];
	let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
	const keys: [AttrKey, string | true][] = [['b', true], ['i', true], ['s', true], ['u', true], ['gr', true], ['c', '#fc1233'], ['bg', ''], ['bg', '#ffd00066']];
	let abgelehnt = 0; const instabil: string[] = [];
	for (let n = 0; n < 6000; n++) {
		let t = ''; const len = 1 + Math.floor(rnd() * 9);
		for (let i = 0; i < len; i++) t += teile[Math.floor(rnd() * teile.length)];
		const z = parse(t);
		if (z.z.length) {
			const a = Math.floor(rnd() * z.z.length); const b = a + 1 + Math.floor(rnd() * (z.z.length - a));
			const [k, v] = keys[Math.floor(rnd() * keys.length)];
			setze(z, a, b, k, rnd() < 0.3 ? undefined : v);
		}
		const neu = schreibeSicher(z);
		if (!neu) { abgelehnt++; continue; }
		assert.equal(neu.pos.length, z.z.length);
		const nochmal = schreibeSicher(parse(neu.text));
		assert.ok(nochmal, 'zweites Schreiben abgelehnt: ' + JSON.stringify(neu.text));
		const ohne = (x: string) => x.replace(/\\/g, '');
		assert.equal(ohne(klartext(parse(nochmal.text))), ohne(klartext(parse(neu.text))));
		if (nochmal.text !== neu.text && instabil.length < 6) instabil.push(JSON.stringify(neu.text) + ' -> ' + JSON.stringify(nochmal.text));
	}
	assert.ok(abgelehnt < 300, 'zu viele Ablehnungen: ' + abgelehnt);
	console.log('abgelehnt', abgelehnt, instabil.join('\n'));
});
