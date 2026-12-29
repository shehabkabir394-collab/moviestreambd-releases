import { useEffect, useState, type ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import type { AppEdition } from '../data/releases';

type GuideTab = AppEdition | 'windows' | 'linux';

interface InstallGuideSectionProps {
  lang: PortalLang;
  edition: AppEdition;
  onCopyCommand?: (command: string) => void;
}

export function InstallGuideSection({
  lang,
  edition,
  onCopyCommand,
}: InstallGuideSectionProps) {
  const t = PORTAL_I18N[lang];
  const [tab, setTab] = useState<GuideTab>(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      if (/windows/i.test(ua)) return 'windows';
      if (/linux/i.test(ua) && !/android|cros/i.test(ua)) return 'linux';
    }
    return edition;
  });

  useEffect(() => {
    setTab((current) =>
      current === 'windows' || current === 'linux' ? current : edition
    );
  }, [edition]);

  const renderCommand = (cmd: string) => (
    <div className="mt-2 flex flex-col gap-2 rounded-[10px] border border-[#E8C882]/15 bg-[#07070b] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <code className="min-w-0 break-all font-mono text-[0.75rem] leading-relaxed text-zinc-200 sm:break-normal sm:whitespace-pre-wrap">
        {cmd}
      </code>
      {onCopyCommand ? (
        <button
          type="button"
          onClick={() => onCopyCommand(cmd)}
          className="inline-flex shrink-0 self-start items-center gap-1 rounded-[7px] border border-white/[0.12] bg-[#171923] px-2.5 py-1.5 text-[0.72rem] font-bold text-zinc-300 transition-colors hover:border-[#E8C882]/40 hover:text-[#F4DFB0] sm:self-center"
        >
          <Copy className="h-3 w-3" aria-hidden="true" />
          <span>{t.copy_cmd}</span>
        </button>
      ) : null}
    </div>
  );

  const mobileSteps: ReactNode[] =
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

  const tvSteps: ReactNode[] =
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

  const windowsSteps: ReactNode[] =
    lang === 'bn'
      ? [
          <>
            উপরের <strong>Windows PC</strong> কার্ড থেকে{' '}
            <strong>MovieStreamBD-Setup.exe</strong> (ইনস্টলার) অথবা{' '}
            <strong>MovieStreamBD-Portable.exe</strong> (ডাইরেক্ট রান) ডাউনলোড করুন।
          </>,
          <>
            ফাইলটি ডাবল-ক্লিক করে চালু করুন। যদি <strong>Windows SmartScreen</strong> ওয়ার্নিং আসে,{' '}
            <strong>More info → Run anyway</strong> সিলেক্ট করুন।
          </>,
          <>
            ইনস্টল শেষ হলে অ্যাপটি খুলুন—ভবিষ্যতের সব আপডেট অ্যাপের ভেতরেই{' '}
            <strong>auto-update পপআপ</strong> হিসেবে চলে আসবে।
          </>,
        ]
      : [
          <>
            Download <strong>MovieStreamBD-Setup.exe</strong> (installer) or{' '}
            <strong>MovieStreamBD-Portable.exe</strong> (no install) from the{' '}
            <strong>Windows PC</strong> card above.
          </>,
          <>
            Double-click the file to run it. If <strong>Windows SmartScreen</strong> appears, click{' '}
            <strong>More info → Run anyway</strong>.
          </>,
          <>
            Launch MovieStream BD — future releases appear automatically as an{' '}
            <strong>in-app update popup</strong> with one-click download and install.
          </>,
        ];

  const linuxSteps: ReactNode[] =
    lang === 'bn'
      ? [
          <>
            Ubuntu, Debian, Mint বা Pop!_OS-এর জন্য{' '}
            <strong>MovieStreamBD-Linux.deb</strong> ডাউনলোড করে নিচের কমান্ডটি যেকোনো টার্মিনালে চালান (ফাইলটি{' '}
            <strong>Downloads</strong> ফোল্ডারে না থাকলে আগে সেখানে <code>cd</code> করুন):
            {renderCommand('sudo apt install ~/Downloads/MovieStreamBD-Linux.deb')}
            <span className="mt-1.5 block text-[0.78rem] text-zinc-500">
              <em>Unsupported file</em> দেখালে আগে চেক করুন ফাইলটি{' '}
              <code>Downloads</code> ফোল্ডারে ঠিক এই নামে আছে কিনা (দুইবার ডাউনলোড হলে{' '}
              <code>(1)</code> যোগ হয়)।
            </span>
          </>,
          <>
            অন্য যেকোনো Linux ডিস্ট্রোর জন্য <strong>MovieStreamBD-Linux.AppImage</strong> ডাউনলোড করে চালান:
            {renderCommand(
              'chmod +x ~/Downloads/MovieStreamBD-Linux.AppImage && ~/Downloads/MovieStreamBD-Linux.AppImage'
            )}
            <span className="mt-1.5 block text-[0.78rem] text-zinc-500">
              Ubuntu 22.04/24.04-এ AppImage না খুললে শেষে{' '}
              <code>--appimage-extract-and-run</code> যোগ করে চালান।
            </span>
          </>,
          <>
            কোনো Node.js বা অতিরিক্ত সেটআপ লাগবে না—নতুন ভার্সন এলে অ্যাপের ভেতরেই{' '}
            <strong>update popup</strong> দেখতে পাবেন (শুধু 64-bit x86_64 Linux PC-র জন্য)।
          </>,
        ]
      : [
          <>
            On Ubuntu, Debian, Mint, or Pop!_OS, download{' '}
            <strong>MovieStreamBD-Linux.deb</strong> and run this from any terminal (if saved elsewhere, <code>cd</code> into that folder first):
            {renderCommand('sudo apt install ~/Downloads/MovieStreamBD-Linux.deb')}
            <span className="mt-1.5 block text-[0.78rem] text-zinc-500">
              If <code>apt</code> says <em>Unsupported file</em>, verify the file is in{' '}
              <code>~/Downloads</code> with the exact filename (not renamed with <code>(1)</code>).
            </span>
          </>,
          <>
            On any other Linux distro, download{' '}
            <strong>MovieStreamBD-Linux.AppImage</strong> and run:
            {renderCommand(
              'chmod +x ~/Downloads/MovieStreamBD-Linux.AppImage && ~/Downloads/MovieStreamBD-Linux.AppImage'
            )}
            <span className="mt-1.5 block text-[0.78rem] text-zinc-500">
              On Ubuntu 22.04/24.04 without FUSE, append{' '}
              <code>--appimage-extract-and-run</code> to launch directly.
            </span>
          </>,
          <>
            No Node.js or extra runtime setup needed — new updates appear automatically as an{' '}
            <strong>in-app update popup</strong> (for 64-bit x86_64 Linux PCs).
          </>,
        ];

  const steps =
    tab === 'tv'
      ? tvSteps
      : tab === 'windows'
        ? windowsSteps
        : tab === 'linux'
          ? linuxSteps
          : mobileSteps;

  const tabs: { id: GuideTab; label: string }[] = [
    { id: 'mobile', label: t.tab_mobile },
    { id: 'tv', label: t.tab_tv },
    { id: 'windows', label: t.tab_windows },
    { id: 'linux', label: t.tab_linux },
  ];

  return (
    <section id="guide" className="scroll-mt-[76px] pt-2 pb-16">
      <div className="mb-6 flex flex-col gap-2">
        <div className="cn-kicker">{t.guide_eyebrow}</div>
        <h2 className="font-display text-balance text-[clamp(1.55rem,4.5vw,2.2rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          {t.guide_title}
        </h2>
      </div>

      <div className="rounded-[22px] border border-[#E8C882]/14 bg-[#11121a] p-5 sm:p-6">
        <div
          role="tablist"
          aria-label="Installation platform"
          className="mb-5 grid w-full grid-cols-2 gap-1.5 rounded-[13px] border border-[#E8C882]/20 bg-[#07070b] p-1 sm:inline-flex sm:w-auto sm:flex-wrap"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-[9px] px-3.5 py-2 text-center text-[0.82rem] font-bold transition-colors sm:px-4 ${
                tab === item.id
                  ? 'bg-[#E8C882] text-[#0b0a07]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <ol className="flex flex-col gap-3.5">
          {steps.map((content, idx) => (
            <li
              key={`${tab}-${idx}`}
              className="flex items-start gap-3 text-[0.9rem] text-zinc-400"
            >
              <span className="mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border border-[#E8C882]/35 bg-[#E8C882]/[0.1] font-mono text-[0.78rem] font-extrabold text-[#F4DFB0] tabular-nums">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1 leading-relaxed [&_strong]:text-white">
                {content}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
