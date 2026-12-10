import type { Metadata } from 'next';
import { LegalArticle, LegalDateAnchor, LegalEmailLink, LegalH1, LegalList, LegalParagraph, LegalSection, LegalSummaryBox, LEGAL_EMAIL, LEGAL_SITE } from '../legal';

export const metadata: Metadata = {
  title: 'যোগাযোগ',
  description: `বাংলার ভয়েসের সাথে যোগাযোগ — সংবাদ টিপ, বিজ্ঞাপন, সংশোধন, কপিরাইট/DMCA ও গোপনীয়তা সংক্রান্ত অনুরোধ। ইমেইল: ${LEGAL_EMAIL}`,
  alternates: { canonical: '/contact' },
};

export const dynamic = 'force-static';

const desks: { desk: string; subject: string; sla: string; note: string }[] = [
  { desk: 'নিউজ টিপ ও তথ্য', subject: 'News Tip', sla: '২৪–৪৮ ঘণ্টা', note: 'সূত্র/প্রমাণ (লিংক, ছবি, নথি) সংযুক্ত করলে যাচাই দ্রুত হয়।' },
  { desk: 'সংশোধন ও ভুল-তথ্য', subject: 'Correction', sla: '২৪ ঘণ্টা', note: 'নিবন্ধের লিংক ও ভুলটি কোথায়, তা লিখুন।' },
  { desk: 'কপিরাইট / DMCA', subject: 'DMCA Takedown', sla: '৪৮ ঘণ্টা', note: 'মূল কাজের প্রমাণ ও আপত্তিকর লিংক দিন।' },
  { desk: 'গোপনীয়তা ও ডেটা মুছে ফেলা', subject: 'Privacy', sla: '৩০ দিনের মধ্যে সম্পন্ন', note: 'যে ইমেইলে নিবন্ধিত, সেই ঠিকানা থেকে লিখুন।' },
  { desk: 'বিজ্ঞাপন ও অংশীদারিত্ব', subject: 'Advertising', sla: '২–৩ কার্যদিবস', note: 'প্রতিষ্ঠানের নাম, লক্ষ্য ও সময়সীমা জানান।' },
  { desk: 'সাধারণ অনুসন্ধান', subject: 'General', sla: '২৪–৪৮ ঘণ্টা', note: 'অন্য যেকোনো প্রশ্ন বা পরামর্শ।' },
];

const contactLd = {
  '@context': 'https://schema.org',
  '@type': 'ContactPage',
  name: 'যোগাযোগ — বাংলার ভয়েস',
  url: `https://${LEGAL_SITE}/contact`,
  inLanguage: 'bn-BD',
  mainEntity: {
    '@type': 'NewsMediaOrganization',
    name: 'বাংলার ভয়েস',
    alternateName: 'Banglar Voice',
    url: `https://${LEGAL_SITE}`,
    email: LEGAL_EMAIL,
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer support', email: LEGAL_EMAIL, availableLanguage: ['bn', 'en'], areaServed: 'BD' }],
  },
};

export default function ContactPage() {
  return (
    <LegalArticle>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contactLd) }} />
      <LegalDateAnchor />
      <LegalH1>যোগাযোগ — Contact</LegalH1>

      <LegalSummaryBox title="যোগাযোগের মাধ্যম (সারসংক্ষেপ)" tone="default">
        <p>
          সব ধরনের যোগাযোগের জন্য একটিই ঠিকানা: <LegalEmailLink />। ইমেইলের বিষয়ে (Subject) নিচের তালিকা
          অনুযায়ী শিরোনাম দিলে সংশ্লিষ্ট ডেস্কে দ্রুত পৌঁছায়।
        </p>
      </LegalSummaryBox>

      <LegalSection id="email" title="ইমেইল">
        <LegalParagraph>
          <LegalEmailLink />
        </LegalParagraph>
        <LegalParagraph>
          পরিচালনা: {'বাংলার ভয়েস প্রোডাকশন হাউস'} · ওয়েবসাইট: <a className="font-semibold underline decoration-primary/40 underline-offset-4" href={`https://${LEGAL_SITE}`}>{LEGAL_SITE}</a>
        </LegalParagraph>
      </LegalSection>

      <LegalSection id="desks" title="কোন বিষয়ে কোন শিরোনাম">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-[15px]">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-neutral-500">
                <th scope="col" className="py-2 pr-4 font-semibold">বিষয়</th>
                <th scope="col" className="py-2 pr-4 font-semibold">ইমেইল শিরোনাম</th>
                <th scope="col" className="py-2 pr-4 font-semibold">সাড়ার সময়</th>
              </tr>
            </thead>
            <tbody>
              {desks.map((d) => (
                <tr key={d.subject} className="border-b border-border/60 align-top">
                  <th scope="row" className="py-3 pr-4 font-semibold text-ink dark:text-paper">
                    {d.desk}
                    <span className="mt-0.5 block text-[13px] font-normal text-neutral-500">{d.note}</span>
                  </th>
                  <td className="py-3 pr-4 font-mono text-[13px]">“{d.subject}”</td>
                  <td className="py-3 pr-4">{d.sla}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <LegalParagraph>
          সংশোধন ও DMCA বিষয়ক বিস্তারিত প্রক্রিয়া <a className="underline decoration-primary/40 underline-offset-4" href="/correction">সংশোধন নীতি</a> ও{' '}
          <a className="underline decoration-primary/40 underline-offset-4" href="/copyright">কপিরাইট নীতি</a>-তে দেওয়া আছে।
        </LegalParagraph>
      </LegalSection>

      <LegalSection id="before-writing" title="লেখার আগে">
        <LegalList
          items={[
            <>নিবন্ধ বা ভিডিও নিয়ে লিখলে সেটির লিংক দিন।</>,
            <>ব্যক্তিগত তথ্য (পাসওয়ার্ড, ব্যাংক/কার্ড নম্বর) কখনো ইমেইলে পাঠাবেন না — আমরা তা চাই না।</>,
            <>“বাংলার ভয়েস” পরিচয়ে অন্য কোনো ঠিকানা থেকে অর্থ বা তথ্য চাওয়া হলে তা আমাদের নয়; আমাদের একমাত্র অফিসিয়াল ঠিকানা <LegalEmailLink />।</>,
          ]}
        />
      </LegalSection>

      <LegalSection id="office" title="অবস্থান">
        <LegalParagraph>
          আমাদের কার্যক্রম অনলাইনে পরিচালিত; সাংগঠনিক ও আইনি এখতিয়ার ঢাকা, বাংলাদেশ।
        </LegalParagraph>
      </LegalSection>

      <p className="mt-10 border-t border-border/70 pt-4 text-xs text-neutral-500 dark:text-neutral-400">
        © ২০২৬ বাংলার ভয়েস · {LEGAL_EMAIL}
      </p>
    </LegalArticle>
  );
}
