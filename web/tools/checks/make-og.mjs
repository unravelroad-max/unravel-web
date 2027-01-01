// Makes assets/brand/og-default.png (1200x630): the stacked logo, unchanged, centred on cream.
import { launch, BASE } from './lib.mjs';
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<body style="margin:0;height:630px;display:grid;place-items:center;background:#FBF5E9"><img src="${BASE}/assets/brand/logo.svg" style="height:400px"></body>`);
await page.waitForLoadState('networkidle');
await page.screenshot({ path: new URL('../../public_html/assets/brand/og-default.png', import.meta.url).pathname.replace(/%20/g, ' ') });
await browser.close();
