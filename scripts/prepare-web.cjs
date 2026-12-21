const fs = require('node:fs');
const path = require('node:path');

const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = html.replace(/<html(?:\s+lang="[^"]*")?\s*>/i, '<html lang="pt-BR">');
html = html.replace(/<title>[^<]*<\/title>/i, '<title>Címbalo</title>');
html = html.replace('</head>', [
  '  <link rel="manifest" href="/manifest.webmanifest">',
  '  <link rel="apple-touch-icon" href="/cimbalo-icon-180.png">',
  '  <meta name="theme-color" content="#153D30">',
  '  <meta name="apple-mobile-web-app-title" content="Címbalo">',
  '</head>',
].join('\n'));
fs.writeFileSync(indexPath, html);
