import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const CHROME_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE_URL = process.env.AUDIT_URL || 'http://127.0.0.1:3000';

const IP_VIOLATION_REGEX = /\b(new\s+york\s+times|nytimes|cheltenham|karnak|imperial\s+bt)\b/i;

async function postJson(urlPath, body) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  console.log('1. Testing Server-Side Editorial Policy Gates & RBAC Enforcement...');

  // Block unlicensed asset
  const unlicensed = await postJson('/api/reporter/submissions', {
    actorRole: 'Field Reporter',
    headlineBn: 'যাচাইবিহীন ছবি পরীক্ষার শিরোনাম',
    sourceCitation: 'https://banglarvoice24news.com/test',
    visualType: 'stock',
    mandatoryScreenLabelBn: 'প্রতীকী ছবি',
    licenseVerified: false,
    licenseProofUrl: '',
    taslCredit: 'Test | Author | Source | CC0',
  });
  assert.equal(unlicensed.status, 422, 'Expected 422 blocking unlicensed submission');

  // Block incomplete TASL
  const badTasl = await postJson('/api/reporter/submissions', {
    actorRole: 'Field Reporter',
    headlineBn: 'অসম্পূর্ণ টিএএসএল পরীক্ষার শিরোনাম',
    sourceCitation: 'https://banglarvoice24news.com/test',
    visualType: 'archive',
    mandatoryScreenLabelBn: 'আর্কাইভ ফুটেজ',
    licenseVerified: true,
    licenseProofUrl: 'https://archive.org/test',
    taslCredit: 'OnlyTitle',
  });
  assert.equal(badTasl.status, 422, 'Expected 422 blocking incomplete TASL');

  // Block missing mandatory screen label on non-exact footage
  const missingLabel = await postJson('/api/reporter/submissions', {
    actorRole: 'Field Reporter',
    headlineBn: 'লেবেলবিহীন আর্কাইভ ছবি পরীক্ষা',
    sourceCitation: 'https://banglarvoice24news.com/test',
    visualType: 'archive',
    mandatoryScreenLabelBn: null,
    licenseVerified: true,
    licenseProofUrl: 'https://archive.org/test',
    taslCredit: 'Title | Author | Archive | PD',
  });
  assert.equal(missingLabel.status, 422, 'Expected 422 blocking non-exact footage without screen label');

  // RBAC: Field Reporter cannot toggle Kill-Switch (HTTP 403)
  const deniedSwitch = await postJson('/api/admin/kill-switches', {
    actorRole: 'Field Reporter',
    switchKey: 'emergency_broadcast_freeze',
    enabled: true,
  });
  assert.equal(deniedSwitch.status, 403, 'Expected 403 denying Field Reporter kill-switch control');

  // RBAC: Editor-in-Chief CAN activate Emergency Broadcast Freeze -> blocks Studio pipeline & TV playout
  const freezeOn = await postJson('/api/admin/kill-switches', {
    actorRole: 'Editor-in-Chief',
    switchKey: 'emergency_broadcast_freeze',
    enabled: true,
  });
  assert.equal(freezeOn.status, 200);

  const blockedPipeline = await postJson('/api/pipeline/produce', {
    actorRole: 'Broadcast Producer',
    topicQuery: 'Bangladesh port economy update',
  });
  assert.equal(blockedPipeline.status, 423, 'Expected 423 blocking pipeline when freeze active');

  const tvFrozenRes = await fetch(`${BASE_URL}/api/tv/playout`);
  const tvFrozen = await tvFrozenRes.json();
  assert.ok(
    tvFrozen.items.every((item) => item.policyResult.allowed === false),
    'Expected all TV playout items blocked during Emergency Broadcast Freeze',
  );

  // Restore freeze switch cleanly
  const freezeOff = await postJson('/api/admin/kill-switches', {
    actorRole: 'Editor-in-Chief',
    switchKey: 'emergency_broadcast_freeze',
    enabled: false,
  });
  assert.equal(freezeOff.status, 200);
  console.log('[api:policy-rbac-killswitch] PASS');

  // 2. Playwright UI Integration & Clean-Room IP Boundary Check across all 5 apps
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    for (const appKey of ['reader', 'reporter', 'studio', 'admin', 'tv']) {
      await page.goto(`${BASE_URL}/?app=${appKey}`, { waitUntil: 'networkidle' });
      const visibleText = await page.evaluate(() => document.body.innerText);
      assert.equal(
        IP_VIOLATION_REGEX.test(visibleText),
        false,
        `Clean-room IP trademark/font leak detected in ${appKey}`,
      );
      console.log(`[clean-room:${appKey}] 0 proprietary IP leaks`);
    }

    // Verify Reporter UI blocks submission when TASL is cleared
    await page.goto(`${BASE_URL}/?app=reporter`, { waitUntil: 'networkidle' });
    await page.locator('#rep-tasl').fill('Incomplete');
    const badgeText = await page.getByTestId('reporter-policy-badge').innerText();
    assert.equal(badgeText.trim(), 'BLOCKED');
    await page.getByTestId('reporter-submit-btn').click();
    const alertText = await page.getByTestId('reporter-status-alert').innerText();
    assert.ok(alertText.includes('Policy Gate Blocked'), `Expected UI block alert, got: ${alertText}`);
    console.log('[ui:reporter-gate] PASS');

    // Verify TV Playout displays AIRING BLOCKED BY POLICY GATE for the unverified/unlabeled slot
    await page.goto(`${BASE_URL}/?app=tv`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="tv-queue-item-0"]');
    const queueCount = await page.locator('[data-testid^="tv-queue-item-"]').count();
    await page.getByTestId(`tv-queue-item-${queueCount - 1}`).click();
    const blockedOverlay = await page.getByTestId('tv-policy-blocked-overlay').innerText();
    assert.ok(blockedOverlay.includes('AIRING BLOCKED BY POLICY GATE'));
    console.log('[ui:tv-policy-block] PASS');

    console.log('ALL POLICY, LEGAL, RBAC & CLEAN-ROOM IP GATE TESTS PASSED');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
