// Render dist/deck.html -> dist/deck.pdf with Chromium (1280x720 slides).
const { chromium } = require('playwright');
const path = require('path');
const D = path.resolve(__dirname, '..', 'dist');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('file://' + path.join(D, 'deck.html')); await p.waitForTimeout(600);
  await p.pdf({ path: path.join(D, 'deck.pdf'), width: '1280px', height: '720px', printBackground: true, preferCSSPageSize: true });
  await b.close(); console.log('deck.pdf');
})();
