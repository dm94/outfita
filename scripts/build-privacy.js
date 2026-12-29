const fs = require('node:fs');
const policy = require('../src/domain/privacy.json');
const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const blocks = policy.sections
  .map(([title, text]) => '<h2>' + escapeHtml(title) + '</h2><p>' + escapeHtml(text) + '</p>')
  .join('\n');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(policy.title)}</title>
<style>body{max-width:45rem;margin:auto;padding:3rem 1.25rem 6rem;background:#fffaf1;color:#203e34;font:1.1rem/1.65 system-ui,sans-serif}h1{font: bold 2.7rem Georgia,serif}h2{font-size:1.3rem;margin:2rem 0 .4rem}p{margin:0}a{color:#93442c;overflow-wrap:anywhere}</style></head>
<body><main><h1>${escapeHtml(policy.title)}</h1>
${blocks}
<a href="mailto:${escapeHtml(policy.contact)}">${escapeHtml(
  policy.contact,
)}</a></main></body></html>
`;
const path = 'docs/privacy/index.html';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== html)
    throw Error('Refresh the public privacy page with node scripts/build-privacy.js');
} else {
  fs.mkdirSync('docs/privacy', { recursive: true });
  fs.writeFileSync(path, html);
}
