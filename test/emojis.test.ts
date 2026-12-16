import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMOJI_GRUPPEN, emojiName, gruppenName, sucheEmojis, zerlege } from '../src/emojis.ts';
import { setzeSprache } from '../src/sprache.ts';

test('jede Zeile ergibt genau ein Emoji mit Namen und Stichwörtern', () => {
	let anzahl = 0;
	for (const g of EMOJI_GRUPPEN) {
		for (const e of g.emojis) {
			anzahl++;
			assert.deepEqual(zerlege(e.z), [e.z], 'kein einzelnes Emoji: ' + JSON.stringify(e.z));
			assert.ok(e.name.length > 1 && /^\p{Lu}/u.test(e.name), 'Name fehlt bei ' + e.z);
			assert.ok(e.nameEn.length > 1 && /^\p{Lu}/u.test(e.nameEn), 'englischer Name fehlt bei ' + e.z);
			assert.ok(!/\p{Extended_Pictographic}/u.test(e.suche), 'Emoji in den Stichwörtern bei ' + e.z);
		}
	}
	assert.ok(anzahl > 200);
});

test('Suche findet nach deutschen Wörtern', () => {
	assert.equal(sucheEmojis('feuer')[0], '🔥');
	assert.equal(sucheEmojis('Bibel')[0], '📖');
	assert.equal(sucheEmojis('beten')[0], '🙏');
	assert.ok(sucheEmojis('herz').includes('❤️') && sucheEmojis('herz').includes('💔'));
	assert.ok(sucheEmojis('löwe').includes('🦁') && sucheEmojis('lowe').includes('🦁'));
	assert.equal(sucheEmojis('3')[0], '3️⃣');
	assert.deepEqual(sucheEmojis('herz gebrochen'), ['💔']);
	assert.deepEqual(sucheEmojis('xyzxyz'), []);
	assert.deepEqual(sucheEmojis('   '), []);
});

test('Treffer am Wortanfang stehen vorn, nichts doppelt', () => {
	const t = sucheEmojis('licht');
	assert.ok(t.length >= 3);
	assert.equal(new Set(t).size, t.length);
	const k = sucheEmojis('kreuz');
	assert.equal(k[0], '✝️');
});

test('Namen und eigene Emojis', () => {
	setzeSprache('de');
	assert.equal(emojiName('🔥'), 'Feuer');
	assert.equal(emojiName('❤️‍🔥'), 'Brennendes Herz');
	assert.equal(sucheEmojis('brennendes herz')[0], '❤️‍🔥');
	assert.equal(emojiName('🦄'), '🦄');
	assert.deepEqual(sucheEmojis('🦄', ['🦄']), ['🦄']);
	assert.deepEqual(sucheEmojis('🔥'), ['🔥']);
});

test('Englisch: Namen, Gruppen und Suche', () => {
	setzeSprache('en');
	assert.equal(emojiName('🔥'), 'Fire');
	assert.equal(emojiName('❤️‍🔥'), 'Heart on fire');
	assert.equal(emojiName('🦄'), '🦄');
	for (const g of EMOJI_GRUPPEN) assert.notEqual(gruppenName(g.name), g.name, 'englischer Gruppenname fehlt: ' + g.name);
	assert.equal(sucheEmojis('fire')[0], '🔥');
	assert.equal(sucheEmojis('bible')[0], '📖');
	assert.equal(sucheEmojis('pray')[0], '🙏');
	assert.deepEqual(sucheEmojis('broken heart'), ['💔']);
	assert.ok(sucheEmojis('lion').includes('🦁'));
	// Deutsch findet weiter, egal welche Sprache eingestellt ist
	assert.equal(sucheEmojis('feuer')[0], '🔥');
	setzeSprache('de');
	assert.equal(gruppenName('Glaube'), 'Glaube');
});
