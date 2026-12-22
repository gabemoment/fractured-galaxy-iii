import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.argv[2] || 'dist-pages');
const html = fs.readFileSync('src/index.html', 'utf8');
const engine = fs.readFileSync('src/engine.js', 'utf8');
const ui = fs.readFileSync('src/ui.js', 'utf8');

if (/<\/script>/i.test(engine) || /<\/script>/i.test(ui)) {
  throw new Error('Unexpected closing </script> tag inside src/engine.js or src/ui.js');
}

const scriptTags = /<script\s+src="\/engine\.js"><\/script>\s*<script\s+src="\/ui\.js"><\/script>/;
if (!scriptTags.test(html)) {
  throw new Error('Could not find /engine.js and /ui.js script tags in src/index.html');
}

const bundled = html.replace(
  scriptTags,
  '<script>window.__FG3_STANDALONE__ = true;</script>\n  <script>\n' +
    engine +
    '\n  </script>\n  <script>\n' +
    ui +
    '\n  </script>'
);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), bundled, 'utf8');
console.log(`Built standalone static page at ${path.join(outDir, 'index.html')} (${bundled.length} bytes)`);
