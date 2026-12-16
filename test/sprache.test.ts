import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EN, setzeSprache, t } from '../src/sprache.ts';

test('Deutsch nur bei deutschem Obsidian, sonst Englisch', () => {
	setzeSprache('de');
	assert.equal(t('Fett'), 'Fett');
	setzeSprache('de-CH');
	assert.equal(t('Fett'), 'Fett');
	for (const code of ['en', 'fr', 'da', '', null, undefined]) {
		setzeSprache(code);
		assert.equal(t('Fett'), 'Bold', 'Sprache ' + code);
	}
});

test('Platzhalter werden gefüllt', () => {
	setzeSprache('en');
	assert.equal(t('{name} einfügen', { name: 'Fire' }), 'Insert Fire');
	assert.equal(t('{n} Zeilen konnten nicht sicher formatiert werden und blieben unverändert.', { n: 3 }), '3 lines could not be formatted safely and were left unchanged.');
	setzeSprache('de');
	assert.equal(t('Gewählt: {dateien}', { dateien: 'a.enex' }), 'Gewählt: a.enex');
});

test('jeder Text im Code hat eine englische Fassung mit denselben Platzhaltern', () => {
	const gefunden = new Set<string>();
	for (const datei of fs.readdirSync('src')) {
		const code = fs.readFileSync('src/' + datei, 'utf8');
		for (const m of code.matchAll(/(?<![\w.])tx?\('((?:[^'\\]|\\.)*)'/g)) gefunden.add(m[1]);
	}
	assert.ok(gefunden.size > 100, 'zu wenige Texte gefunden: ' + gefunden.size);
	const platzhalter = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
	for (const de of gefunden) {
		assert.ok(typeof EN[de] === 'string' && EN[de].length > 0, 'englische Fassung fehlt: ' + de);
		assert.equal(platzhalter(EN[de]), platzhalter(de), 'Platzhalter weichen ab: ' + de);
	}
	for (const de of Object.keys(EN)) assert.ok(gefunden.has(de), 'englischer Text ohne Verwendung im Code: ' + de);
});
