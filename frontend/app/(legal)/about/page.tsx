import type { Metadata } from 'next';
import { LegalArticle, LegalDateAnchor, LegalEmailLink, LegalH1, LegalList, LegalParagraph, LegalSection, LegalSummaryBox, LEGAL_EMAIL, LEGAL_SITE } from '../legal';

export const metadata: Metadata = {
  title: 'আমাদের সম্পর্কে',
  description:
    'বাংলার ভয়েস — বাংলাদেশ ও বিশ্বের সংবাদ বাংলায়: সূত্র উল্লেখ করা সংবাদ, এআই-সহায়তায় প্রস্তুত সংক্ষিপ্ত ভিডিও ও ই-পেপার। আমাদের সম্পাদকীয় প্রক্রিয়া, সংশোধন নীতি ও যোগাযোগ।',
  alternates: { canonical: '/about' },
};

export const dynamic = 'force-static';

const aboutLd = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  name: 'আমাদের সম্পর্কে — বাংলার ভয়েস',
  url: `https://${LEGAL_SITE}/about`,
  inLanguage: 'bn-BD',
  mainEntity: {
    '@type': 'NewsMediaOrganization',
    name: 'বাংলার ভয়েস',
    alternateName: 'Banglar Voice',
    url: `https://${LEGAL_SITE}`,
    email: LEGAL_EMAIL,
    publishingPrinciples: `https://${LEGAL_SITE}/ai-policy`,
    correctionsPolicy: `https://${LEGAL_SITE}/correction`,
  },
};

const link = 'underline decoration-primary/40 underline-offset-4';

export default function AboutPage() {
  return (
    <LegalArticle>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutLd) }} />
      <LegalDateAnchor />
      <LegalH1>আমাদের সম্পর্কে — About Banglar Voice</LegalH1>

      <LegalSummaryBox title="এক নজরে" tone="default">
        <p>
          <strong>বাংলার ভয়েস (Banglar Voice)</strong> বাংলাদেশ ও বিশ্বের গুরুত্বপূর্ণ সংবাদ বাংলায় পৌঁছে দেয়।
          প্রতিটি সংবাদে মূল সূত্রের উল্লেখ থাকে; আমরা এআই-সহায়তায় সংবাদ সংক্ষিপ্ত করি ও ভিডিও তৈরি করি, এবং
          সেই প্রক্রিয়া ও তার সীমাবদ্ধতা পাঠককে খোলাখুলি জানাই। পরিচালনা: বাংলার ভয়েস প্রোডাকশন হাউস, ঢাকা।
        </p>
      </LegalSummaryBox>

      <LegalSection id="what-we-do" title="আমরা কী প্রকাশ করি">
        <LegalList
          items={[
            <><strong>সংবাদ:</strong> জাতীয়, আন্তর্জাতিক, অর্থনীতি, খেলা, প্রযুক্তি ও বিনোদন — বাংলায়।</>,
            <><strong>সংক্ষিপ্ত ভিডিও:</strong> ৪০–৪৫ সেকেন্ডের সংবাদ-ভিডিও (YouTube-এ ও এই সাইটে)। যেখানে ঘটনার প্রকৃত ছবি/ফুটেজ পাওয়া যায় না, সেখানে ছবির কোণে “প্রতীকী ভিজ্যুয়াল” লেখা থাকে।</>,
            <><strong>ই-পেপার:</strong> দৈনিক সংবাদের সংকলন।</>,
          ]}
        />
      </LegalSection>

      <LegalSection id="process" title="আমাদের সম্পাদকীয় প্রক্রিয়া">
        <LegalList
          items={[
            <><strong>সূত্র উল্লেখ:</strong> প্রতিটি সংবাদে মূল প্রকাশকের নাম ও লিংক দেওয়া হয়; সংবাদ-ভিডিওর বিবরণেও সূত্র থাকে।</>,
            <><strong>বক্তব্য অপরিবর্তিত:</strong> ভিডিওর ভাষ্য মূল প্রতিবেদনের বাক্য থেকে নির্বাচিত — আমরা নতুন তথ্য বা উদ্ধৃতি বানাই না।</>,
            <><strong>এআই-সহায়তা:</strong> সংক্ষেপন, ভয়েস-ওভার ও ভিডিও সংযোজনে প্রযুক্তি ব্যবহার করা হয়। বিস্তারিত <a className={link} href="/ai-policy">এআই নীতি</a>-তে।</>,
            <><strong>ছবি ও ফুটেজের লাইসেন্স:</strong> শুধু উন্মুক্ত বা অনুমোদিত লাইসেন্সের (যেমন CC0, পাবলিক ডোমেইন, CC BY) ছবি/ভিডিও ব্যবহার করা হয়; ক্রেডিট ভিডিওতে ও বিবরণে দেওয়া হয়।</>,
            <><strong>সংবেদনশীল সংবাদ:</strong> সহিংসতা ও অপরাধ-সংক্রান্ত সংবাদে বিভ্রান্তিকর বা অপ্রাসঙ্গিক ছবি ব্যবহার করা হয় না।</>,
          ]}
        />
      </LegalSection>

      <LegalSection id="corrections" title="ভুল হলে">
        <LegalParagraph>
          ভুল চোখে পড়লে আমাদের জানান — যাচাই করে সংশোধন প্রকাশ করা হয়। প্রক্রিয়া ও সময়সীমা:{' '}
          <a className={link} href="/correction">সংশোধন নীতি</a>। কপিরাইট আপত্তির জন্য: <a className={link} href="/copyright">কপিরাইট / DMCA</a>।
        </LegalParagraph>
      </LegalSection>

      <LegalSection id="policies" title="নীতিমালা">
        <LegalParagraph>
          <a className={link} href="/privacy">গোপনীয়তা নীতি</a> · <a className={link} href="/terms">ব্যবহারের শর্তাবলি</a> ·{' '}
          <a className={link} href="/cookies">কুকি নীতি</a> · <a className={link} href="/disclaimer">দাবিত্যাগ</a> ·{' '}
          <a className={link} href="/ai-policy">এআই নীতি</a>
        </LegalParagraph>
      </LegalSection>

      <LegalSection id="contact" title="যোগাযোগ">
        <LegalParagraph>
          নিউজ টিপ, সংশোধন, বিজ্ঞাপন বা আইনি অনুসন্ধান: <LegalEmailLink /> — বিস্তারিত{' '}
          <a className={link} href="/contact">যোগাযোগ পাতায়</a>।
        </LegalParagraph>
      </LegalSection>

      <p className="mt-10 border-t border-border/70 pt-4 text-xs text-neutral-500 dark:text-neutral-400">
        © ২০২৬ বাংলার ভয়েস · {LEGAL_EMAIL}
      </p>
    </LegalArticle>
  );
}
