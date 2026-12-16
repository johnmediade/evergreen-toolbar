import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from 'linkedom';
import { leseEnex, enmlZuMarkdown, eigenschaften, dateiname, md5, base64ZuBytes } from '../src/enex.ts';
import { setzeSprache } from '../src/sprache.ts';

const opt = { marker: ['#4ade8066', '#60a5fa66', '#f472b666'], anhang: (h: string) => (h === 'abc' ? '![[bild.png]]' : null) };
const md = (enml: string) => enmlZuMarkdown(`<en-note>${enml}</en-note>`, new DOMParser() as never, opt);

test('ENEX lesen: Titel, Datum, Tags, Anhang', () => {
	const xml = `<?xml version="1.0"?><en-export><note><title>A &amp; B: Test?</title><created>20261115T060314Z</created><updated>20261115T094113Z</updated><tag>Notiz</tag><tag>Markus 6</tag>
<content><![CDATA[<en-note><div>Hallo</div></en-note>]]></content><resource><data encoding="base64">aGFsbG8=</data><mime>image/png</mime><resource-attributes><file-name>x.png</file-name></resource-attributes></resource></note>
<note><title>Zwei</title><content><![CDATA[<en-note><div>B</div></en-note>]]></content></note></en-export>`;
	const n = [...leseEnex(xml)];
	assert.equal(n.length, 2);
	assert.equal(n[0].titel, 'A & B: Test?');
	assert.equal(dateiname(n[0].titel), 'A & B Test');
	assert.equal(n[0].erstellt?.toISOString(), '2026-11-15T06:03:14.000Z');
	assert.deepEqual(n[0].tags, ['Notiz', 'Markus 6']);
	assert.equal(n[0].anhaenge[0].name, 'x.png');
	setzeSprache('en');
	assert.match(eigenschaften(n[0]), /^---\ncreated: 2026-11-15T\d\d:03\nupdated: /);
	setzeSprache('de');
	assert.match(eigenschaften(n[0]), /^---\nerstellt: 2026-11-15T\d\d:03\ngeändert: .*\ntags:\n  - "Notiz"\n  - "Markus-6"\n---\n$/);
	assert.equal(eigenschaften(n[1]), '');
	assert.equal(md5(base64ZuBytes('aGFsbG8=')), '598d4c200461b81522a3328565c25f7c');
	assert.equal(md5(new Uint8Array(0)), 'd41d8cd98f00b204e9800998ecf8427e');
});

test('Farben, Größe, Unterstreichung, Marker', () => {
	assert.equal(md('<div><span style="color:rgb(24, 168, 65);--inversion-type-color:simple;">Vers</span></div>'), '<span style="color:#18a841">Vers</span>');
	assert.equal(md('<div><span style="font-size: 18px;"><span style="color:rgb(251, 95, 44);">Frage</span></span></div>'), '<span style="color:#fb5f2c"><span style="font-size:1.25em">Frage</span></span>');
	assert.equal(md('<div>Und ich war <b><span style="color:rgb(252, 18, 51);">nie so happy</span></b> damit</div>'), 'Und ich war **<span style="color:#fc1233">nie so happy</span>** damit');
	assert.equal(md('<div><span style="color:rgb(182, 41, 212);">Probe, <u>denn er wusste</u></span></div>'), '<span style="color:#b629d4">Probe, <u>denn er wusste</u></span>');
	assert.equal(md('<div>a <span style="--en-highlight:yellow;background-color: #ffef9e;">gelb</span> b</div>'), 'a ==gelb== b');
	assert.equal(md('<div>a <span style="--en-highlight:green;background-color: #aaffaa;">grün</span> b</div>'), 'a <mark style="background:#4ade8066">grün</mark> b');
	assert.equal(md('<div><span style="color:rgb(0, 0, 0);">schwarz bleibt normal</span></div>'), 'schwarz bleibt normal');
});

test('Absätze, Leerzeilen, Listen, Überschriften', () => {
	assert.equal(md('<div>eins</div><div><br/></div><div>zwei</div><h2>Titel</h2><div>drei</div>'), 'eins\n\nzwei\n## Titel\ndrei');
	assert.equal(md('<div>Text:</div><ul><li><div>A</div></li><ul><li><div>B</div></li></ul><li><div>C</div></li></ul><div>danach</div>'), 'Text:\n- A\n\t- B\n- C\n\ndanach');
	assert.equal(md('<ol><li><div>Eins</div></li><li><div>Zwei</div></li></ol>'), '1. Eins\n2. Zwei');
	assert.equal(md('<ul style="--en-todo:true;"><li style="--en-checked:true;"><div>fertig</div></li><li style="--en-checked:false;"><div>offen</div></li></ul>'), '- [x] fertig\n- [ ] offen');
	assert.equal(md('<div><en-todo checked="true"/>alt erledigt</div>'), '- [x] alt erledigt');
	assert.equal(md('<div>a</div><hr/><div>b</div>'), 'a\n\n---\n\nb');
	assert.equal(md('<div>Zeile eins\nZeile zwei</div>'), 'Zeile eins\nZeile zwei');
	assert.equal(md('<ul><li><div><br/></div></li><li><div>nur einer</div></li></ul>'), '- nur einer');
});

test('Sonderzeichen werden geschützt, nichts geht verloren', () => {
	assert.equal(md('<div>5 * 3 und a_b und *stern*</div>'), '5 \\* 3 und a_b und \\*stern\\*');
	assert.equal(md('<div># kein Titel</div><div>- kein Punkt</div><div>1. keine Liste</div>'), '\\# kein Titel\n\\- kein Punkt\n1\\. keine Liste');
	assert.equal(md('<div>&lt;b&gt;kein Tag&lt;/b&gt;</div>'), '\\<b>kein Tag\\</b>');
	assert.equal(md('<div>[Klammer] bleibt</div>'), '[Klammer] bleibt');
});

test('Link, Code, Tabelle, Anhang', () => {
	assert.equal(md('<div>Siehe <a href="https://example.com/a b">die Seite</a>.</div>'), 'Siehe [die Seite](https://example.com/a%20b).');
	assert.equal(md('<div><a href="https://example.com">https://example.com</a></div>'), 'https://example.com');
	assert.equal(md('<div>vor</div><div style="--en-codeblock:true;"><div>a = 1</div><div>b = 2</div></div><div>nach</div>'), 'vor\n\n```\na = 1\nb = 2\n```\n\nnach');
	assert.equal(md('<table><tr><td><div>A</div></td><td><div>B</div></td></tr><tr><td><div>1</div></td><td><div>2|3</div></td></tr></table>'), '| A | B |\n| --- | --- |\n| 1 | 2\\|3 |');
	assert.equal(md('<div><en-media hash="ABC" type="image/png"/></div><div><en-media hash="fehlt" type="image/png"/></div>'), '![[bild.png]]');
});
