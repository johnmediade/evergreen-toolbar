// Farben für hell und dunkel lesbar machen (nur Anzeige, die Datei bleibt unverändert).
export type RGB = [number, number, number];

export function hexZuRgb(hex: string): RGB | null {
	const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
	if (!m) return null;
	const n = parseInt(m[1], 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hell(c: RGB): number {
	const f = (v: number) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	};
	return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
export function kontrast(a: RGB, b: RGB): number {
	const x = hell(a);
	const y = hell(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function zuHex(c: RGB): string {
	return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Hellt die Farbe auf oder dunkelt sie ab, bis sie auf dem Hintergrund gut lesbar ist (WCAG AA, 4,5 : 1). */
export function lesbar(farbe: string, hintergrund: RGB, ziel = 4.5): string {
	const c = hexZuRgb(farbe);
	if (!c || farbe.length !== 7) return farbe;
	if (kontrast(c, hintergrund) >= ziel) return farbe;
	const zielFarbe: RGB = hell(hintergrund) < 0.5 ? [255, 255, 255] : [0, 0, 0];
	let lo = 0;
	let hi = 1;
	let best: RGB = zielFarbe;
	for (let i = 0; i < 12; i++) {
		const t = (lo + hi) / 2;
		const m: RGB = [c[0] + (zielFarbe[0] - c[0]) * t, c[1] + (zielFarbe[1] - c[1]) * t, c[2] + (zielFarbe[2] - c[2]) * t];
		if (kontrast(m, hintergrund) >= ziel) {
			best = m;
			hi = t;
		} else lo = t;
	}
	return zuHex(best);
}

export function leseHintergrund(doc: Document): RGB {
	const probe = doc.body.createDiv();
	probe.style.cssText = 'position:absolute;visibility:hidden;background-color:var(--background-primary)';
	const v = getComputedStyle(probe).backgroundColor;
	probe.remove();
	const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(v);
	if (m) return [+m[1], +m[2], +m[3]];
	return doc.body.classList.contains('theme-dark') ? [30, 30, 30] : [255, 255, 255];
}
