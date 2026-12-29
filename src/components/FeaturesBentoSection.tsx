import { useState } from 'react';
import {
  Download,
  Film,
  Grid,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';

type FeatureCat = 'all' | 'playback' | 'content' | 'tools';

interface FeatureItem {
  id: string;
  cat: Exclude<FeatureCat, 'all'>;
  wide?: boolean;
  accent?: boolean;
  icon: typeof Zap;
  iconStyle: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  tags: string[];
}

const FEATURES: FeatureItem[] = [
  {
    id: 'hd-player',
    cat: 'playback',
    wide: true,
    accent: true,
    icon: Zap,
    iconStyle:
      'bg-gradient-to-br from-[#ff5e6c] via-[#e50914] to-[#9b0812] text-white border-t border-white/40 shadow-[0_8px_18px_-4px_rgba(229,9,20,0.6),inset_0_2px_3px_rgba(255,255,255,0.35),inset_0_-3px_5px_rgba(0,0,0,0.3)]',
    titleEn: 'Instant 1080p & 4K Cinema Player',
    titleBn: 'সুপার ফাস্ট 1080p ও 4K সিনেমা প্লেয়ার',
    descEn:
      'Lightweight hardware-accelerated player built for fast loading, instant resolution switching, smooth seeking, and multi-audio support across phones and Android TV.',
    descBn:
      'যেকোনো নেটওয়ার্কে দ্রুত লোডিং, তাৎক্ষণিক রেজোলিউশন পরিবর্তন এবং ফোন ও Android TV-তে স্মুথ প্লেব্যাকের জন্য অপ্টিমাইজড।',
    tags: ['1080p / 4K', 'Fast Seeking', 'Multi-Audio', 'Lightweight'],
  },
  {
    id: 'live-sports',
    cat: 'content',
    icon: Film,
    iconStyle:
      'bg-gradient-to-br from-[#fbbf24] via-[#f97316] to-[#c2410c] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(249,115,22,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Live Sports & Regional Hubs',
    titleBn: 'লাইভ স্পোর্টস ও রিজিওনাল হাব',
    descEn:
      'Watch Chorki, Bongo, Hoichoi, C-Drama, J-Drama, Bangla Natok, and live football fixtures including LaLiga & Serie A in one app.',
    descBn:
      'Chorki, Bongo, Hoichoi, সি-ড্রামা, জে-ড্রামা, বাংলা নাটক এবং LaLiga ও Serie A লাইভ ফুটবল ম্যাচ এক অ্যাপেই দেখুন।',
    tags: ['Chorki / Hoichoi', 'Live Football'],
  },
  {
    id: 'fresh-drops',
    cat: 'content',
    icon: Sparkles,
    iconStyle:
      'bg-gradient-to-br from-[#e879f9] via-[#a855f7] to-[#6d28d9] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(168,85,247,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Last 24h Updates & Top 10',
    titleBn: 'গত ২৪ ঘণ্টার আপডেট ও Top 10',
    descEn:
      'Discover fresh daily 1080p uploads, Trending Top 10 charts, and Hindi dubbed WEB-DL releases right from the home spotlight.',
    descBn:
      'প্রতিদিনের নতুন 1080p আপলোড, ট্রেন্ডিং Top 10 চার্ট এবং হিন্দি ডাবড WEB-DL রিলিজ সহজেই খুঁজে নিন।',
    tags: ['Last 24h', 'Trending Top 10', 'Hindi Dub'],
  },
  {
    id: 'offline-vault',
    cat: 'tools',
    icon: Download,
    iconStyle:
      'bg-gradient-to-br from-[#4ade80] via-[#10b981] to-[#047857] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(16,185,129,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Offline Saves & JSON Backup',
    titleBn: 'অফলাইন সেভ ও JSON ব্যাকআপ',
    descEn:
      'Save movies offline, organize Favorites and Watch Later shelves, and back up or restore your entire library with one JSON file.',
    descBn:
      'মুভি অফলাইনে সেভ করুন, Favorites ও Watch Later সাজান এবং এক ক্লিকে পুরো লাইব্রেরি JSON ফাইলে ব্যাকআপ ও রিস্টোর করুন।',
    tags: ['Offline Saves', 'JSON Backup'],
  },
  {
    id: 'az-catalog',
    cat: 'content',
    icon: Grid,
    iconStyle:
      'bg-gradient-to-br from-[#60a5fa] via-[#3b82f6] to-[#1d4ed8] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(59,130,246,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Full A–Z Instant Catalog',
    titleBn: 'সম্পূর্ণ A–Z ইনস্ট্যান্ট ক্যাটালগ',
    descEn:
      'Browse thousands of movies and web series alphabetically with clean genre filtering and fast title requests.',
    descBn:
      'বর্ণানুক্রমিক A–Z গ্রিড এবং দ্রুত সার্চ ফিল্টারের মাধ্যমে যেকোনো মুভি বা ওয়েব সিরিজ মুহূর্তেই খুঁজে বের করুন।',
    tags: ['A–Z Grid', 'Title Request'],
  },
  {
    id: 'android-tv',
    cat: 'playback',
    icon: Tv,
    iconStyle:
      'bg-gradient-to-br from-[#38bdf8] via-[#0ea5e9] to-[#0369a1] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(14,165,233,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Dedicated Android TV Edition',
    titleBn: 'আলাদা Android TV এডিশন',
    descEn:
      '10-foot Leanback interface built specifically for Mi Box, Fire TV, Google TV, and TV remotes with crisp D-Pad focus highlights.',
    descBn:
      'Mi Box, Fire TV এবং Google TV-র রিমোট D-Pad নেভিগেশনের জন্য তৈরি আলাদা ১০-ফুট লিনব্যাক ইন্টারফেস।',
    tags: ['D-Pad Remote', 'Google TV', 'Mi Box'],
  },
  {
    id: 'family-safe',
    cat: 'playback',
    icon: ShieldCheck,
    iconStyle:
      'bg-gradient-to-br from-[#2dd4bf] via-[#14b8a6] to-[#0f766e] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(20,184,166,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Family Safe & Quality Lock',
    titleBn: 'ফ্যামিলি সেফ ও কোয়ালিটি কন্ট্রোল',
    descEn:
      'Enable Family Safe Mode, switch catalog languages, and lock your preferred default 1080p/4K playback quality.',
    descBn:
      'Family Safe Mode চালু করুন, ভাষা পরিবর্তন করুন এবং ডিফল্ট 1080p/4K স্ট্রিম কোয়ালিটি সেট করে রাখুন।',
    tags: ['Family Safe', 'Quality Lock'],
  },
  {
    id: 'fast-cdn',
    cat: 'tools',
    icon: Wifi,
    iconStyle:
      'bg-gradient-to-br from-[#fb7185] via-[#ec4899] to-[#be185d] text-white border-t border-white/45 shadow-[0_8px_18px_-4px_rgba(236,72,153,0.55),inset_0_2px_3px_rgba(255,255,255,0.4),inset_0_-3px_5px_rgba(0,0,0,0.28)]',
    titleEn: 'Zero Ads & Compact 2 MB Build',
    titleBn: 'কোনো অ্যাড নেই · মাত্র ২ MB অ্যাপ',
    descEn:
      'Ultra-lightweight signed Android APK (~2 MB) with zero intrusive popups, zero subscription fees, and safe in-place updates.',
    descBn:
      'মাত্র ~২ MB সাইজের সাইনড Android APK—কোনো বিরক্তিকর বিজ্ঞাপন বা সাবস্ক্রিপশন ফি ছাড়াই নিরাপদ আপডেট।',
    tags: ['~2 MB APK', 'Zero Ads', 'Signed'],
  },
];

interface FeaturesBentoSectionProps {
  lang: PortalLang;
}

export function FeaturesBentoSection({ lang }: FeaturesBentoSectionProps) {
  const t = PORTAL_I18N[lang];
  const [filter, setFilter] = useState<FeatureCat>('all');

  const visibleFeatures =
    filter === 'all' ? FEATURES : FEATURES.filter((f) => f.cat === filter);

  return (
    <section id="features" className="scroll-mt-[76px] pt-2 pb-16">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="cn-kicker">{t.why_eyebrow}</div>
          <h2 className="font-display text-[clamp(1.6rem,4vw,2.2rem)] font-bold leading-[1.15] tracking-[-0.025em] text-white text-balance">
            {t.why_title}
          </h2>
          <p className="max-w-[560px] text-[0.92rem] text-zinc-400">
            {t.why_sub}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter features"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E8C882]/18 bg-[#11121a] p-1 shrink-0"
        >
          {(
            [
              ['all', t.flt_all],
              ['playback', t.flt_playback],
              ['content', t.flt_content],
              ['tools', t.flt_tools],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-[0.76rem] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? 'bg-[#E8C882] text-[#0b0a07]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleFeatures.map((item, idx) => {
          const Icon = item.icon;
          const isWide = item.wide && filter === 'all';
          return (
            <article
              key={item.id}
              className={`flex flex-col gap-3 rounded-[20px] border p-5 sm:p-6 transition-colors ${
                isWide ? 'lg:col-span-2' : ''
              } ${
                item.accent
                  ? 'border-[#E8C882]/28 bg-gradient-to-br from-[#E8C882]/[0.09] via-[#11121a] to-[#11121a]'
                  : 'border-white/[0.085] bg-[#11121a] hover:border-[#E8C882]/28'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border ${
                    item.accent
                      ? 'border-[#E8C882]/40 bg-[#E8C882]/15 text-[#F4DFB0]'
                      : 'border-white/[0.1] bg-[#171923] text-[#E8C882]'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                </div>
                <span className="font-mono text-[0.72rem] text-zinc-500 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </div>

              <h3 className="text-[1.02rem] font-bold leading-snug text-white">
                {lang === 'bn' ? item.titleBn : item.titleEn}
              </h3>

              <p className="flex-1 text-[0.87rem] leading-relaxed text-zinc-400">
                {lang === 'bn' ? item.descBn : item.descEn}
              </p>

              {/* Clean unboxed metadata separated by typographic middots */}
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/[0.07] pt-3 text-[0.74rem] font-medium text-zinc-400">
                {item.tags.map((tag, tagIdx) => (
                  <span key={tag} className="inline-flex items-center gap-2.5">
                    {tagIdx > 0 ? (
                      <span aria-hidden="true" className="text-[#E8C882]/40">
                        ·
                      </span>
                    ) : null}
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
              {item.id === 'zero-ads' ? (
                <Smartphone className="hidden" aria-hidden="true" />
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
