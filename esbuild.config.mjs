import esbuild from 'esbuild';
import fs from 'node:fs';

await esbuild.build({
	entryPoints: ['src/main.ts'],
	bundle: true,
	external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*'],
	format: 'cjs',
	target: 'es2020',
	logLevel: 'info',
	outfile: 'plugin/main.js',
});
fs.copyFileSync('manifest.json', 'plugin/manifest.json');
fs.copyFileSync('styles.css', 'plugin/styles.css');
