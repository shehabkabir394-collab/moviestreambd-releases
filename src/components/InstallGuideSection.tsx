import { useEffect, useState } from 'react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import type { AppEdition } from '../data/releases';

interface InstallGuideSectionProps {
  lang: PortalLang;
  edition: AppEdition;
}

export function InstallGuideSection({
  lang,
  edition,
}: InstallGuideSectionProps) {
  const t = PORTAL_I18N[lang];
  const [tab, setTab] = useState<AppEdition>(edition);

  useEffect(() => {
    setTab(edition);
  }, [edition]);

  const mobileSteps =
    lang === 'bn'
      ? [
          <>
            উপরের <strong>Android মোবাইল</strong> বাটনে ট্যাপ করে অফিশিয়াল{' '}
            <strong>MovieStreamBD-latest.apk</strong> ফাইলটি ডাউনলোড করুন।
          </>,
          <>
            ফাইলটি খুলে যদি অনুমতি চায়, আপনার ব্রাউজার বা Files অ্যাপের জন্য{' '}
            <strong>Install unknown apps</strong> চালু করুন।
          </>,
          <>
            <strong>Install</strong> (অথবা আগে থেকে থাকলে <strong>Update</strong>) চাপুন—আপনার সেভ করা লাইব্রেরি ও ওয়াচলিস্ট নিরাপদ থাকবে।
          </>,
        ]
      : [
          <>
            Tap <strong>Android Mobile</strong> above to download the official{' '}
            <strong>MovieStreamBD-latest.apk</strong> file.
          </>,
          <>
            Open the APK from your notifications or Files app. If prompted, allow{' '}
            <strong>Install unknown apps</strong> for your browser.
          </>,
          <>
            Tap <strong>Install</strong> and launch MovieStream BD. Updating over an older build keeps your saved watchlist and library intact.
          </>,
        ];

  const tvSteps =
    lang === 'bn'
      ? [
          <>
            আপনার Android TV বা Fire TV-তে <strong>Downloader</strong> অ্যাপ খুলুন অথবা ফোনে{' '}
            <strong>TV লিংক কপি</strong> করে <strong>Send Files to TV</strong> দিয়ে পাঠান।
          </>,
          <>
            Downloader-এ লিংক পেস্ট করুন অথবা TV File Manager থেকে{' '}
            <strong>MovieStream BD TV APK</strong> ওপেন করুন।
          </>,
          <>
            TV Settings → Security থেকে <strong>Install unknown apps</strong> চালু করে Install করুন এবং টিভি রিমোট দিয়েই উপভোগ করুন।
          </>,
        ]
      : [
          <>
            Open the <strong>Downloader</strong> app on Android TV / Fire TV, or tap{' '}
            <strong>Copy TV Link</strong> above and send via{' '}
            <strong>Send Files to TV</strong>.
          </>,
          <>
            Paste the copied link into Downloader or open the transferred{' '}
            <strong>MovieStream BD TV APK</strong> from your TV file manager.
          </>,
          <>
            Enable <strong>Install unknown apps</strong> when prompted, tap Install, and launch MovieStream BD right from your TV Apps row.
          </>,
        ];

  const steps = tab === 'tv' ? tvSteps : mobileSteps;

  return (
    <section id="guide" className="scroll-mt-[72px] pt-2 pb-14">
      <div className="mb-5 flex flex-col gap-2">
        <div className="cn-kicker">{t.guide_eyebrow}</div>
        <h2 className="font-display text-[clamp(1.55rem,4.5vw,2.15rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          {t.guide_title}
        </h2>
      </div>

      <div className="rounded-[22px] border border-white/[0.085] bg-[#121319] p-5">
        <div
          role="tablist"
          aria-label="Installation platform"
          className="mb-5 inline-flex flex-wrap gap-1.5 rounded-[13px] border border-white/[0.085] bg-[#060608] p-1"
        >
          <button
            type="button"
            onClick={() => setTab('mobile')}
            className={`rounded-[9px] px-4 py-2 text-[0.82rem] font-bold transition-colors ${
              tab === 'mobile'
                ? 'bg-[#e50914] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.tab_mobile}
          </button>
          <button
            type="button"
            onClick={() => setTab('tv')}
            className={`rounded-[9px] px-4 py-2 text-[0.82rem] font-bold transition-colors ${
              tab === 'tv'
                ? 'bg-[#e50914] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.tab_tv}
          </button>
        </div>

        <ol className="flex flex-col gap-3.5">
          {steps.map((content, idx) => (
            <li
              key={`${tab}-${idx}`}
              className="flex items-start gap-3 text-[0.9rem] text-zinc-400"
            >
              <span className="mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border border-[#ff293b]/35 bg-[#e50914]/[0.14] font-mono text-[0.78rem] font-extrabold text-[#ff808b] tabular-nums">
                {idx + 1}
              </span>
              <span className="leading-relaxed [&_strong]:text-white">
                {content}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
