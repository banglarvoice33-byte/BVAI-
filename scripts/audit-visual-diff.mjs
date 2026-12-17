import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const CHROME_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = process.env.AUDIT_URL || 'http://127.0.0.1:3000';
const GOLDEN_DIR = path.resolve(process.cwd(), '.visual-regression/golden');
const CURRENT_DIR = path.resolve(process.cwd(), '.visual-regression/current');
const MAX_PIXEL_DRIFT_RATIO = 0.001;

fs.mkdirSync(GOLDEN_DIR, { recursive: true });
fs.mkdirSync(CURRENT_DIR, { recursive: true });

async function captureStates(outputDir) {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();

    // 1. Reader Light State
    await page.goto(`${BASE_URL}/?app=reader&theme=light`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(outputDir, 'reader-light.png') });

    // 2. Reader Breaking Banner State
    await page.getByTestId('reader-breaking-banner').screenshot({
      path: path.join(outputDir, 'reader-breaking-banner.png'),
    });

    // 3. Reader Hover State (on lead headline button)
    const leadBtn = page.getByRole('region', { name: 'প্রধান সংবাদ' }).locator('h1 button');
    await leadBtn.hover();
    await page.waitForTimeout(80);
    await page.screenshot({ path: path.join(outputDir, 'reader-hover.png') });

    // 4. Reader Dark State
    await page.goto(`${BASE_URL}/?app=reader&theme=dark`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(outputDir, 'reader-dark.png') });

    // 5. TV D-Pad Focus State
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`${BASE_URL}/?app=tv&theme=dark`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="tv-queue-item-0"]');
    await page.locator('[data-surface="tv"]').focus();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outputDir, 'tv-dpad-focus.png') });
  } finally {
    await browser.close();
  }
}

async function computePixelDriftRatio(goldenPath, currentPath) {
  const [g, c] = await Promise.all([
    sharp(goldenPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(currentPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);

  assert.equal(g.info.width, c.info.width, `Width mismatch for ${path.basename(goldenPath)}`);
  assert.equal(g.info.height, c.info.height, `Height mismatch for ${path.basename(goldenPath)}`);

  const totalPixels = g.info.width * g.info.height;
  let diffPixels = 0;
  for (let i = 0; i < g.data.length; i += 4) {
    const dr = Math.abs(g.data[i] - c.data[i]);
    const dg = Math.abs(g.data[i + 1] - c.data[i + 1]);
    const db = Math.abs(g.data[i + 2] - c.data[i + 2]);
    if (dr > 8 || dg > 8 || db > 8) {
      diffPixels += 1;
    }
  }
  return {
    diffPixels,
    totalPixels,
    ratio: diffPixels / totalPixels,
  };
}

async function run() {
  const stateFiles = [
    'reader-light.png',
    'reader-dark.png',
    'reader-hover.png',
    'tv-dpad-focus.png',
    'reader-breaking-banner.png',
  ];

  const missingGolden = stateFiles.some((f) => !fs.existsSync(path.join(GOLDEN_DIR, f)));
  if (missingGolden || process.env.UPDATE_GOLDEN === '1') {
    console.log('Capturing fresh Golden Master snapshots to .visual-regression/golden/...');
    await captureStates(GOLDEN_DIR);
  }

  console.log('Capturing current verification pass to .visual-regression/current/...');
  await captureStates(CURRENT_DIR);

  for (const file of stateFiles) {
    const goldenPath = path.join(GOLDEN_DIR, file);
    const currentPath = path.join(CURRENT_DIR, file);
    const result = await computePixelDriftRatio(goldenPath, currentPath);
    console.log(
      `[visual-diff:${file}] drift=${(result.ratio * 100).toFixed(4)}% (${result.diffPixels}/${result.totalPixels} px)`,
    );
    assert.ok(
      result.ratio <= MAX_PIXEL_DRIFT_RATIO,
      `Visual regression pixel drift ${result.ratio.toFixed(5)} > ${MAX_PIXEL_DRIFT_RATIO} on ${file}`,
    );
  }

  console.log('ALL VISUAL REGRESSION PIXEL-DIFF CHECKS PASSED (<= 0.001 DRIFT)');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
