// Generuje prawdziwe screenshoty UI do README (docs/*.png).
// Uruchomienie: npm run build && npm run preview (port 4175) && node scripts/screenshot.mjs
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:4175';

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Wczytaj dane demo' }).click();
await page.getByRole('heading', { name: 'Kolejka zatwierdzeń' }).waitFor();

// jedna decyzja człowieka: zatwierdź pierwszą pozycję, odrzuć drugą (z komentarzem)
await page.getByRole('button', { name: 'Zatwierdź', exact: true }).first().click();
await page.getByRole('button', { name: 'Odrzuć', exact: true }).first().click();
await page.getByRole('textbox').first().fill('duplikat księgowania');
await page.getByRole('button', { name: 'Odrzuć' }).last().click();
await page.waitForTimeout(600);

await page.screenshot({ path: 'docs/screenshot-workspace.png', fullPage: true });

// dark mode: przełącznik cykluje system -> light -> dark
await page.getByRole('button', { name: /Przełącz motyw/ }).click();
await page.getByRole('button', { name: /Przełącz motyw/ }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: 'docs/screenshot-dark.png', fullPage: true });

// ekran startowy (hero) — osobna karta, świeża strona, jasny motyw
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'docs/screenshot-hero.png', fullPage: true });

await browser.close();

if (errors.length > 0) {
  console.error('Błędy strony podczas screenshota:', errors);
  process.exit(1);
}
console.log('Zapisano: docs/screenshot-hero.png, docs/screenshot-workspace.png, docs/screenshot-dark.png');
