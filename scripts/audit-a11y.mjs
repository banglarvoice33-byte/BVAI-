import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const CHROME_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = process.env.AUDIT_URL || 'http://127.0.0.1:3000';
const APPS = ['Reader App', 'Reporter App', 'Studio App', 'Admin App', 'TV Playout'];

function srgbToLinear(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function parseRgb(str) {
  const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function relLuminance([r, g, b]) {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(fgStr, bgStr) {
  const fg = parseRgb(fgStr);
  const bg = parseRgb(bgStr);
  if (!fg || !bg) return 0;
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    for (const mode of ['light', 'dark']) {
      if (mode === 'dark') {
        await page.getByTestId('theme-toggle').click();
      }

      for (const appName of APPS) {
        await page
          .getByRole('navigation', { name: 'Primary sections' })
          .getByRole('button', { name: appName })
          .click();

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
          .analyze();

        assert.equal(
          results.violations.length,
          0,
          `axe-core violations on ${mode} / ${appName}: ${JSON.stringify(results.violations, null, 2)}`,
        );

        const bodyColors = await page.evaluate(() => {
          const bodyCs = getComputedStyle(document.body);
          const primaryProse = [...document.querySelectorAll('.editorial-prose')].map((el) => {
            const cs = getComputedStyle(el);
            let bg = cs.backgroundColor;
            let cur = el;
            while (cur && (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) {
              cur = cur.parentElement;
              if (cur) bg = getComputedStyle(cur).backgroundColor;
            }
            return {
              color: cs.color,
              bg: bg || bodyCs.backgroundColor,
            };
          });
          return {
            bodyColor: bodyCs.color,
            bodyBg: bodyCs.backgroundColor,
            primaryProse,
          };
        });

        const bodyRatio = contrastRatio(bodyColors.bodyColor, bodyColors.bodyBg);
        assert.ok(
          bodyRatio >= 7.0,
          `Body contrast ${bodyRatio.toFixed(2)} < 7.0 (WCAG AAA) on ${mode}/${appName}`,
        );

        let minProseRatio = bodyRatio;
        for (const item of bodyColors.primaryProse) {
          const r = contrastRatio(item.color, item.bg);
          if (r < minProseRatio) minProseRatio = r;
        }
        assert.ok(
          minProseRatio >= 7.0,
          `Editorial prose contrast ${minProseRatio.toFixed(2)} < 7.0 (WCAG AAA) on ${mode}/${appName}`,
        );

        console.log(
          `[axe:${mode}:${appName}] 0 violations · Body contrast=${bodyRatio.toFixed(2)}:1 (WCAG AAA) · Min prose=${minProseRatio.toFixed(2)}:1`,
        );
      }
    }

    // Verify Article Reader Modal & Audio Mini-Player in Light Mode
    await page.getByTestId('theme-toggle').click();
    await page
      .getByRole('navigation', { name: 'Primary sections' })
      .getByRole('button', { name: 'Reader App' })
      .click();
    await page.getByRole('button', { name: /অডিও বুলেটিন শুনুন/ }).click();
    await page.getByRole('region', { name: 'প্রধান সংবাদ' }).locator('h1 button').click();

    const modalResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze();
    assert.equal(
      modalResults.violations.length,
      0,
      `axe-core violations on Modal+Player: ${JSON.stringify(modalResults.violations, null, 2)}`,
    );
    console.log('[axe:light:Modal+AudioPlayer] 0 violations');
    console.log('ALL 5-APP AXE-CORE & WCAG AAA CONTRAST CHECKS PASSED');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
