import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWordBudget,
  integerToBanglaWords,
  normalizeBanglaBroadcastScriptWithEntities,
} from './normalizerCore';
import {
  computeJaccardOverlap,
  getBdtTimestamp,
  hammingDistanceHex64,
} from './memoryUtils';
import { evaluateBroadcastQcGate } from './qcGate';
import type { StrictNewsContract } from './types';

test('normalizes dates, percentages, currencies, and abbreviations in spoken Bengali', () => {
  const input =
    '২৫/১১/২০২৬ তারিখে ইউএন ও ডিএমপি জানিয়েছে, শহরের পরিবহন ব্যয় ১০% কমে ১২৯৯ টাকা হয়েছে।';
  const result = normalizeBanglaBroadcastScriptWithEntities(input);
  assert.match(result.normalizedText, /পঁচিশ নভেম্বর দুই হাজার ছাব্বিশ/);
  assert.match(result.normalizedText, /জাতিসংঘ/);
  assert.match(result.normalizedText, /ঢাকা মেট্রোপলিটন পুলিশ/);
  assert.match(result.normalizedText, /দশ শতাংশ/);
  assert.match(result.normalizedText, /এক হাজার দুইশ নিরানব্বই টাকা/);
  assert.equal(/[0-9০-৯%$৳?!]/.test(result.normalizedText), false);
});

test('breaks numbers exceeding 6 digits with comma pauses and handles ranges + clock times', () => {
  const largeNum = integerToBanglaWords(1234567);
  assert.equal(largeNum, 'বারো লক্ষ, চৌত্রিশ হাজার, পাঁচশ সাতষট্টি');

  const timeAndRange = normalizeBanglaBroadcastScriptWithEntities(
    'সকাল ১০:৩০ মিনিটে ৪0-৪৫ শতাংশ অগ্রগতি দেখা গেছে।',
  );
  assert.match(timeAndRange.normalizedText, /দশটা ত্রিশ মিনিট/);
  assert.match(timeAndRange.normalizedText, /চল্লিশ থেকে পঁয়তাল্লিশ শতাংশ/);
});

test('strips raw URLs, markdown, and emotional punctuation from broadcast script', () => {
  const dirty =
    'সরকার নতুন **প্রকল্প** ঘোষণা করেছে! বিস্তারিত https://example.com/news দেখুন?';
  const result = normalizeBanglaBroadcastScriptWithEntities(dirty);
  assert.equal(result.normalizedText.includes('https://'), false);
  assert.equal(result.normalizedText.includes('!'), false);
  assert.equal(result.normalizedText.includes('?'), false);
  assert.equal(result.normalizedText.includes('*'), false);
});

test('computes accurate 149 WPM word budgets for 40s-45s scripts', () => {
  const b40 = computeWordBudget(40);
  assert.equal(b40.minWords, 95);
  assert.equal(b40.maxWords, 100);

  const b45 = computeWordBudget(45);
  assert.equal(b45.minWords, 108);
  assert.equal(b45.maxWords, 112);
});

test('formats strict YYYY-MM-DDTHH:MM:SS+06:00 BDT timestamp and 64-bit pHash distance', () => {
  const ts = getBdtTimestamp(new Date('2026-12-15T12:00:00.500Z'));
  assert.equal(ts, '2026-12-15T18:00:00+06:00');
  assert.equal(hammingDistanceHex64('ffffffffffffffff', 'fffffffffffffff0'), 4);
  assert.ok(
    computeJaccardOverlap(
      'Dhaka metro corridor economic investment update',
      'Dhaka metro corridor investment update report',
    ) >= 0.65,
  );
});

test('QC Gate blocks raw URLs, unnormalized digits, and missing mandatory non-exact labels', () => {
  const compliantContract: StrictNewsContract = {
    pipeline_meta: {
      outlet: 'বাংলার ভয়েস',
      cadence_type: 'peak_hour_video',
      publish_slot_bdt: '2026-12-15T20:30:00+06:00',
      memory_dedup_hash: 'abc123',
      verification_status: 'VERIFIED',
    },
    editorial_article: {
      headline_bn: 'ঢাকার মেট্রো করিডোরে নতুন বিনিয়োগ',
      rewritten_body_bn: 'ঢাকায় নতুন বিনিয়োগ এসেছে। পরিবহন ব্যয় কমেছে।',
      sources: [
        {
          name: 'Reuters',
          url: 'https://www.reuters.com/world/asia-pacific',
          relevance_score: 0.95,
        },
      ],
    },
    broadcast_script: {
      target_duration_sec: 42,
      wpm_standard: 149,
      word_count: 102,
      normalized_tts_script_bn:
        'ঢাকার মেট্রো করিডোরে নতুন বিনিয়োগ শুরু হয়েছে। এর ফলে পরিবহন ব্যয় আঠারো শতাংশ কমবে।',
      phonetic_glossary: [],
      tts_engine_order: ['gemini_api', 'azure_bn_bd_nabanita', 'gcp_chirp3_hd'],
    },
    visual_assets: [
      {
        fallback_tier: 3,
        visual_type: 'cc_pd',
        mandatory_screen_label_bn: 'প্রতীকী ছবি',
        source_platform: 'Wikimedia Commons',
        license_verified: true,
        license_proof_url: 'https://creativecommons.org/licenses/by/4.0/',
        tasl_credit: 'Dhaka Metro | Author | Wikimedia Commons | CC BY 4.0',
        forensics: {
          reverse_search_engines: ['Google Lens', 'Yandex', 'Bing', 'TinEye'],
          tineye_earliest_date: '2026-12-10',
          exif_verified: true,
          c2pa_status: 'absent',
          contextual_weather_shadow_match: true,
        },
      },
    ],
    render_directives: {
      engine: 'remotion_ffmpeg',
      aspect_ratio: '16:9',
      base_color: '#0A0F1A',
      accent_color: '#D4AF37',
      motion_easing: '0.5s ease-out',
      screen_elements: {
        visual_count: 1,
        headline_text: 'ঢাকার মেট্রো করিডোরে নতুন বিনিয়োগ',
        micro_label: 'বাংলার ভয়েস · প্রতীকী ছবি',
      },
    },
  };

  const passReport = evaluateBroadcastQcGate(compliantContract);
  assert.equal(passReport.passed, true);
  assert.equal(passReport.blockingFailures.length, 0);

  const badContract: StrictNewsContract = {
    ...compliantContract,
    editorial_article: {
      ...compliantContract.editorial_article,
      rewritten_body_bn: 'দেখুন https://leak.example.com এবং test@gmail.com',
    },
    broadcast_script: {
      ...compliantContract.broadcast_script,
      normalized_tts_script_bn: 'ব্যয় ১০% বেড়েছে!',
    },
  };

  const failReport = evaluateBroadcastQcGate(badContract);
  assert.equal(failReport.passed, false);
  assert.ok(failReport.blockingFailures.length >= 2);
});
