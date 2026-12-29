import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';

interface FaqSectionProps {
  lang: PortalLang;
}

const FAQ_ITEMS = [
  {
    qEn: 'Is MovieStream BD free and safe to install?',
    qBn: 'MovieStream BD কি সম্পূর্ণ ফ্রি এবং নিরাপদ?',
    aEn: 'Yes! MovieStream BD is 100% free with no subscription or hidden fees. Every APK build is compiled and published directly via our official release channel.',
    aBn: 'হ্যাঁ! MovieStream BD সম্পূর্ণ ফ্রি এবং কোনো সাবস্ক্রিপশন ফি নেই। প্রতিটি APK সরাসরি আমাদের অফিশিয়াল রিলিজ চ্যানেল থেকে পাবলিশ করা হয়।',
  },
  {
    qEn: 'What is the difference between Phone and Android TV versions?',
    qBn: 'Phone ও Android TV ভার্সনের মধ্যে পার্থক্য কী?',
    aEn: 'The Phone APK is tailored for touch screens, A–Z browsing, offline saves, and JSON library backups. The Android TV edition is built for large TVs with D-Pad remote navigation and Leanback layout.',
    aBn: 'Phone APK টাচ স্ক্রিন, A–Z ব্রাউজিং, অফলাইন সেভ ও JSON ব্যাকআপের জন্য তৈরি। আর Android TV ভার্সনটি বড় টিভির জন্য রিমোট D-Pad ফোকাস ও Leanback ডিজাইনে তৈরি।',
  },
  {
    qEn: 'Will I lose my watchlist or offline saves when updating?',
    qBn: 'অ্যাপ আপডেট করলে কি আমার ওয়াচলিস্ট বা অফলাইন সেভ মুছে যাবে?',
    aEn: 'No. Install the newer APK directly over your existing MovieStream BD app — your watchlist, Favorites, and offline library remain safely intact. You can also export a JSON backup anytime.',
    aBn: 'না। আগের অ্যাপের উপরেই নতুন APK ইনস্টল করলে আপনার ওয়াচলিস্ট, Favorites এবং অফলাইন লাইব্রেরি সুরক্ষিত থাকবে। চাইলে JSON ব্যাকআপও রাখতে পারেন।',
  },
  {
    qEn: 'How do I install MovieStream BD on Android TV or Fire TV?',
    qBn: 'Android TV বা Fire TV-তে কীভাবে ইনস্টল করবো?',
    aEn: 'Click "Copy TV Link" in the Android TV card above, open the Downloader app on your TV, paste the link, and install — or transfer the APK from your phone using Send Files to TV.',
    aBn: 'উপরের Android TV কার্ড থেকে "TV লিংক কপি" করে টিভির Downloader অ্যাপে পেস্ট করুন অথবা ফোনে APK নামিয়ে Send Files to TV দিয়ে টিভিতে পাঠান।',
  },
  {
    qEn: 'Can I use MovieStream BD on Windows or Linux PC?',
    qBn: 'Windows বা Linux পিসিতে কি MovieStream BD চালানো যাবে?',
    aEn: 'Yes! Download the Windows installer (.exe), Windows portable (.exe), Linux .deb, or universal .AppImage from the platform section above. No Node.js is required, and future updates appear automatically as an in-app popup.',
    aBn: 'হ্যাঁ! উপরের প্ল্যাটফর্ম সেকশন থেকে Windows ইনস্টলার (.exe), পোর্টেবল (.exe), Linux .deb অথবা ইউনিভার্সাল .AppImage ডাউনলোড করুন। আলাদা Node.js লাগে না এবং নতুন আপডেট অ্যাপের ভেতরেই পপআপ হিসেবে চলে আসে।',
  },
];

export function FaqSection({ lang }: FaqSectionProps) {
  const t = PORTAL_I18N[lang];
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-[76px] pt-2 pb-16">
      <div className="mb-6 flex flex-col gap-2">
        <div className="cn-kicker">{t.faq_eyebrow}</div>
        <h2 className="font-display text-balance text-[clamp(1.55rem,4.5vw,2.2rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          {t.faq_title}
        </h2>
      </div>

      <div className="flex flex-col gap-2.5">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={item.qEn}
              className={`overflow-hidden rounded-[16px] border bg-[#11121a] transition-colors ${
                isOpen
                  ? 'border-[#E8C882]/30'
                  : 'border-white/[0.085] hover:border-[#E8C882]/20'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-3.5 px-[18px] py-4 text-left text-[0.93rem] font-bold text-white"
              >
                <span>{lang === 'bn' ? item.qBn : item.qEn}</span>
                <ChevronDown
                  className={`h-[18px] w-[18px] shrink-0 transition-transform duration-150 ${
                    isOpen ? 'rotate-180 text-[#E8C882]' : 'text-zinc-400'
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen ? (
                <div className="px-[18px] pb-4 text-[0.86rem] leading-relaxed text-zinc-400">
                  {lang === 'bn' ? item.aBn : item.aEn}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
