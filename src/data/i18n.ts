export type PortalLang = 'en' | 'bn';

export interface PortalCopy {
  nav_trailer: string;
  nav_preview: string;
  nav_features: string;
  nav_download: string;
  nav_guide: string;
  nav_reviews: string;
  nav_faq: string;
  status_base: string;
  hero_title_top: string;
  hero_title_accent: string;
  hero_sub: string;
  dl_for: string;
  android_label: string;
  tv_label: string;
  tv_sub: string;
  copy_tv_short: string;
  copy_tv_meta: string;
  official_safe: string;
  how_to_install: string;
  stat_uhd_val: string;
  stat_uhd: string;
  stat_sports_val: string;
  stat_sports: string;
  stat_vault_val: string;
  stat_vault: string;
  stat_free_val: string;
  stat_free: string;
  trailer_eyebrow: string;
  trailer_title: string;
  trailer_sub: string;
  m1_badge: string;
  m1_title_pre: string;
  m1_title_acc: string;
  m1_copy: string;
  m2_badge: string;
  m2_title_pre: string;
  m2_title_acc: string;
  m2_copy: string;
  m3_badge: string;
  m3_title_pre: string;
  m3_title_acc: string;
  m3_copy: string;
  m4_badge: string;
  m4_title_pre: string;
  m4_title_acc: string;
  m4_copy: string;
  m4_cta: string;
  btn_pause: string;
  btn_play: string;
  btn_dl_vid_reels: string;
  btn_dl_vid_wide: string;
  btn_reels_mode: string;
  btn_switch_wide: string;
  btn_switch_reels: string;
  btn_restart: string;
  btn_close: string;
  vid_modal_title: string;
  vid_save_btn: string;
  vid_rendering: string;
  vid_ready: string;
  vid_unsupported: string;
  kit_banner_t: string;
  kit_banner_s: string;
  kit_reels_t: string;
  kit_reels_s: string;
  kit_save: string;
  preview_eyebrow: string;
  preview_title: string;
  preview_hint: string;
  preview_phone_tab: string;
  preview_tv_tab: string;
  why_eyebrow: string;
  why_title: string;
  why_sub: string;
  flt_all: string;
  flt_playback: string;
  flt_content: string;
  flt_tools: string;
  devices_eyebrow: string;
  devices_title: string;
  recommended: string;
  dev_mobile_t: string;
  dev_mobile_s: string;
  mob_b1: string;
  mob_b2: string;
  mob_b3: string;
  dl_mobile_btn: string;
  dev_tv_t: string;
  dev_tv_s: string;
  tv_b1: string;
  tv_b2: string;
  tv_b3: string;
  dl_tv_btn: string;
  copy_tv_link: string;
  dev_archive_t: string;
  dev_archive_s: string;
  arc_b1: string;
  arc_b2: string;
  arc_b3: string;
  dl_archive_btn: string;
  guide_eyebrow: string;
  guide_title: string;
  tab_mobile: string;
  tab_tv: string;
  tab_windows: string;
  tab_linux: string;
  win_label: string;
  win_sub: string;
  linux_label: string;
  linux_sub: string;
  dev_win_t: string;
  dev_win_s: string;
  win_b1: string;
  win_b2: string;
  win_b3: string;
  dl_win_setup_btn: string;
  dl_win_portable_btn: string;
  dev_linux_t: string;
  dev_linux_s: string;
  linux_b1: string;
  linux_b2: string;
  linux_b3: string;
  dl_linux_deb_btn: string;
  dl_linux_appimage_btn: string;
  copy_cmd: string;
  toast_cmd_copied: string;
  faq_eyebrow: string;
  faq_title: string;
  footer_note: string;
  all_releases: string;
  sticky_dl: string;
  sticky_sub: string;
  toast_copied: string;
  downloads_paused: string;
  stage_labels: string[];
  ny_greeting: string;
  ny_year: string;
  ny_countdown_label: string;
  ny_arrived: string;
  ny_days: string;
  ny_hours: string;
  ny_mins: string;
  ny_secs: string;
  ny_spotlight_kicker: string;
  ny_spotlight_title: string;
  ny_spotlight_sub: string;
  ny_spotlight_cta: string;
  ny_celebrate_btn: string;
  ny_download_edition: string;
}

export const PORTAL_I18N: Record<PortalLang, PortalCopy> = {
  en: {
    nav_trailer: 'Trailer',
    nav_preview: 'Screens',
    nav_features: 'Features',
    nav_download: 'Download',
    nav_guide: 'Guide',
    nav_reviews: 'Reviews',
    nav_faq: 'FAQ',
    status_base: 'New Year 2027 Edition · Official Release',
    hero_title_top: 'Cinema for the',
    hero_title_accent: 'New Year 2027.',
    hero_sub:
      'Step into 2027 with Bangla Natok, Chorki, Hoichoi, Bongo, Hollywood, K-Drama, Anime & Live Sports in 1080p/4K — ad-free with Offline Vault and JSON Backup.',
    dl_for: 'Download Official APK',
    android_label: 'Android Mobile',
    tv_label: 'Android TV',
    tv_sub: 'TV APK',
    copy_tv_short: 'Copy TV Link',
    copy_tv_meta: 'Downloader App',
    official_safe: 'Signed & Safe',
    how_to_install: 'How to install →',
    stat_uhd_val: '1080p · 4K',
    stat_uhd: 'Chorki, Hoichoi & Cinema',
    stat_sports_val: 'Live Sports',
    stat_sports: 'LaLiga, Serie A & Matches',
    stat_vault_val: 'Offline',
    stat_vault: 'Saved Vault & JSON Backup',
    stat_free_val: '100% Free',
    stat_free: 'No Subscription Needed',
    trailer_eyebrow: 'MOTION PROMO REEL',
    trailer_title: 'Experience MovieStream BD in Motion',
    trailer_sub:
      'Auto-playing interactive showcase highlighting MovieStream BD features across every screen.',
    m1_badge: 'OFFICIAL PROMO REEL',
    m1_title_pre: 'One App.',
    m1_title_acc: 'Endless HD Cinema.',
    m1_copy:
      'Stream Chorki, Hoichoi, Bongo, Bangla Natok, K-Drama, Anime & Live Sports—100% free with zero subscription.',
    m2_badge: 'MASSIVE LIBRARY',
    m2_title_pre: 'Last 24h Drops,',
    m2_title_acc: 'Top 10 & Sports',
    m2_copy:
      'Fresh daily 1080p uploads, Trending Top 10 charts, Hindi dubbed WEB-DL releases, and live football fixtures.',
    m3_badge: 'OFFLINE & BACKUP',
    m3_title_pre: 'Offline Saves &',
    m3_title_acc: 'JSON Backup',
    m3_copy:
      'Save movies offline, organize Favorites and Watch Later shelves, and back up your library in one JSON file.',
    m4_badge: 'EVERY SCREEN READY',
    m4_title_pre: 'Android Mobile',
    m4_title_acc: '& Android TV',
    m4_copy:
      'Dedicated Android TV Leanback edition with D-Pad remote focus, Family Safe Mode, and verified official releases.',
    m4_cta: 'Download MovieStream BD',
    btn_pause: 'Pause',
    btn_play: 'Play',
    btn_dl_vid_reels: 'Download Video (9:16)',
    btn_dl_vid_wide: '16:9 Video',
    btn_reels_mode: '9:16 Reels Theater',
    btn_switch_wide: '16:9 Wide',
    btn_switch_reels: '9:16 Reels',
    btn_restart: 'Restart',
    btn_close: 'Close',
    vid_modal_title: 'MovieStream BD Motion Video',
    vid_save_btn: 'Save Video File',
    vid_rendering: 'Preparing HD motion video...',
    vid_ready: 'Video ready! Download started.',
    vid_unsupported:
      'Direct video export is not supported in this browser—use 9:16 Reels Theater to screen-record.',
    kit_banner_t: '16:9 Cinema Promo Banner',
    kit_banner_s: 'Ready for YouTube Thumbnail, Facebook Cover & Telegram',
    kit_reels_t: '9:16 Reels & Story Poster',
    kit_reels_s: 'Vertical key art for Facebook Story, TikTok & Shorts',
    kit_save: 'Save HD',
    preview_eyebrow: 'INSIDE MOVIESTREAM BD',
    preview_title: 'Explore App Screens',
    preview_hint:
      'Swipe through real app screenshots. Tap any screen to inspect full size.',
    preview_phone_tab: 'Phone Screens (6)',
    preview_tv_tab: 'Android TV (3)',
    why_eyebrow: 'EVERYTHING BUILT IN',
    why_title: 'All MovieStream BD Features',
    why_sub:
      'Engineered for fast streaming on every network—Android phones, tablets, and Android TV boxes.',
    flt_all: 'All (8)',
    flt_playback: 'Playback & Safety',
    flt_content: 'Content & Sports',
    flt_tools: 'Library & Tools',
    devices_eyebrow: 'CHOOSE DEVICE',
    devices_title: 'Choose Your Platform',
    recommended: 'Recommended for this device',
    dev_mobile_t: 'Android Mobile',
    dev_mobile_s: 'Phones & Tablets',
    mob_b1: 'Touch cinema player & A–Z catalog',
    mob_b2: 'Offline saves & JSON library backup',
    mob_b3: 'Chorki, Hoichoi, K-Drama & Live Sports',
    dl_mobile_btn: 'Download Phone APK',
    dev_tv_t: 'Android TV',
    dev_tv_s: 'Smart TV & TV Box',
    tv_b1: '10-foot Leanback UI in 1080p & 4K',
    tv_b2: 'D-Pad remote navigation support',
    tv_b3: 'Built for Mi Box, Fire TV & Google TV',
    dl_tv_btn: 'Download TV APK',
    copy_tv_link: 'Copy TV Link (Downloader App)',
    dev_archive_t: 'Release Archive',
    dev_archive_s: 'SHA-256 & Older Builds',
    arc_b1: 'Verified SHA-256 package checksums',
    arc_b2: 'Separate Phone & TV version history',
    arc_b3: 'Direct official release mirror',
    dl_archive_btn: 'Browse All Releases',
    guide_eyebrow: 'QUICK SETUP',
    guide_title: 'Install in 30 Seconds',
    tab_mobile: 'Android Phone',
    tab_tv: 'Android TV',
    tab_windows: 'Windows PC',
    tab_linux: 'Linux PC',
    win_label: 'Windows PC',
    win_sub: 'Setup .exe',
    linux_label: 'Linux PC',
    linux_sub: '.deb / AppImage',
    dev_win_t: 'Windows PC',
    dev_win_s: 'Windows 10 / 11 (64-bit)',
    win_b1: 'Native desktop app with bundled engine',
    win_b2: 'Clean sidebar, Ctrl+K search & shortcuts',
    win_b3: 'Automatic in-app update popup',
    dl_win_setup_btn: 'Download Installer (.exe)',
    dl_win_portable_btn: 'Windows Portable (.exe)',
    dev_linux_t: 'Linux PC',
    dev_linux_s: 'Ubuntu, Debian & All Distros',
    linux_b1: '.deb package & universal .AppImage',
    linux_b2: 'No Node.js or extra setup needed',
    linux_b3: 'Automatic in-app update popup',
    dl_linux_deb_btn: 'Download Linux (.deb)',
    dl_linux_appimage_btn: 'Download Portable (.AppImage)',
    copy_cmd: 'Copy',
    toast_cmd_copied: 'Install command copied!',
    faq_eyebrow: 'HELP & FAQ',
    faq_title: 'Frequently Asked Questions',
    footer_note: 'Official signed builds',
    all_releases: 'View all releases →',
    sticky_dl: 'Download',
    sticky_sub: 'Free · Android & TV',
    toast_copied: 'TV APK link copied! Paste in Downloader app.',
    downloads_paused: 'Downloads Temporarily Paused',
    stage_labels: ['Home', 'Trending', 'A–Z Grid', 'Dubbed', 'Offline', 'Library'],
    ny_greeting: 'Happy New Year',
    ny_year: '2027',
    ny_countdown_label: 'Midnight Premiere Countdown',
    ny_arrived: 'Welcome to 2027 — Happy New Year',
    ny_days: 'Days',
    ny_hours: 'Hours',
    ny_mins: 'Min',
    ny_secs: 'Sec',
    ny_spotlight_kicker: 'New Year 2027 Showcase',
    ny_spotlight_title: 'Every screen, dressed for midnight cinema.',
    ny_spotlight_sub:
      'Start the new year with a faster Android player, dedicated Leanback TV build, and native Windows & Linux desktop editions — completely free.',
    ny_spotlight_cta: 'Explore All Platforms',
    ny_celebrate_btn: 'Fireworks',
    ny_download_edition: 'Official signed builds · 2027 Edition',
  },
  bn: {
    nav_trailer: 'ট্রেইলার',
    nav_preview: 'স্ক্রিনশট',
    nav_features: 'ফিচার',
    nav_download: 'ডাউনলোড',
    nav_guide: 'গাইড',
    nav_reviews: 'রিভিউ',
    nav_faq: 'প্রশ্নোত্তর',
    status_base: 'নববর্ষ ২০২৭ সংস্করণ · অফিশিয়াল রিলিজ',
    hero_title_top: 'নতুন বছরের সিনেমা,',
    hero_title_accent: 'শুভ নববর্ষ ২০২৭।',
    hero_sub:
      '২০২৭ শুরু করুন বাংলা নাটক, Chorki, Hoichoi, Bongo, হলিউড, কে-ড্রামা, অ্যানিমে ও লাইভ স্পোর্টসের সাথে—1080p/4K, অ্যাড-ফ্রি ও অফলাইন ব্যাকআপসহ।',
    dl_for: 'অফিশিয়াল APK ডাউনলোড',
    android_label: 'Android মোবাইল',
    tv_label: 'Android TV',
    tv_sub: 'TV APK',
    copy_tv_short: 'TV লিংক কপি',
    copy_tv_meta: 'Downloader অ্যাপ',
    official_safe: 'সাইনড ও নিরাপদ',
    how_to_install: 'ইনস্টল গাইড দেখুন →',
    stat_uhd_val: '1080p · 4K',
    stat_uhd: 'Chorki, Hoichoi ও সিনেমা',
    stat_sports_val: 'লাইভ স্পোর্টস',
    stat_sports: 'LaLiga, Serie A ও ম্যাচ',
    stat_vault_val: 'অফলাইন',
    stat_vault: 'সেভ ভল্ট ও JSON ব্যাকআপ',
    stat_free_val: '১০০% ফ্রি',
    stat_free: 'কোনো সাবস্ক্রিপশন নেই',
    trailer_eyebrow: 'মোশন প্রোমো রিল',
    trailer_title: 'মোশনে দেখুন MovieStream BD',
    trailer_sub:
      'প্রতিটি স্ক্রিনে MovieStream BD-এর ফিচারগুলোর অটো-প্লেয়িং শোকেস।',
    m1_badge: 'অফিশিয়াল প্রোমো রিল',
    m1_title_pre: 'একটি অ্যাপ।',
    m1_title_acc: 'অফুরন্ত HD সিনেমা।',
    m1_copy:
      'Chorki, Hoichoi, Bongo, বাংলা নাটক, কে-ড্রামা, অ্যানিমে ও লাইভ স্পোর্টস—কোনো সাবস্ক্রিপশন ছাড়াই ১০০% ফ্রি।',
    m2_badge: 'বিশাল কালেকশন',
    m2_title_pre: 'নতুন রিলিজ,',
    m2_title_acc: 'Top 10 ও স্পোর্টস',
    m2_copy:
      'প্রতিদিনের নতুন 1080p আপলোড, ট্রেন্ডিং Top 10 চার্ট, হিন্দি ডাবড WEB-DL এবং লাইভ ফুটবল ম্যাচ।',
    m3_badge: 'অফলাইন ও ব্যাকআপ',
    m3_title_pre: 'অফলাইন সেভ ও',
    m3_title_acc: 'JSON ব্যাকআপ',
    m3_copy:
      'মুভি অফলাইনে সেভ করুন, Favorites ও Watch Later সাজান এবং এক ক্লিকে পুরো লাইব্রেরি JSON ব্যাকআপ নিন।',
    m4_badge: 'সব স্ক্রিনের জন্য',
    m4_title_pre: 'Android মোবাইল',
    m4_title_acc: 'ও Android TV',
    m4_copy:
      'টিভি রিমোটের D-Pad ফোকাসসহ আলাদা Android TV ভার্সন, Family-Safe মোড এবং ভেরিফায়েড অফিশিয়াল রিলিজ।',
    m4_cta: 'ফ্রি ডাউনলোড করুন',
    btn_pause: 'পজ',
    btn_play: 'প্লে',
    btn_dl_vid_reels: 'ভিডিও ডাউনলোড (9:16)',
    btn_dl_vid_wide: '16:9 ভিডিও',
    btn_reels_mode: '9:16 রিলস থিয়েটার',
    btn_switch_wide: '16:9 ওয়াইড',
    btn_switch_reels: '9:16 রিলস',
    btn_restart: 'আবার শুরু',
    btn_close: 'বন্ধ করুন',
    vid_modal_title: 'MovieStream BD মোশন ভিডিও',
    vid_save_btn: 'ভিডিও সেভ করুন',
    vid_rendering: 'HD মোশন ভিডিও তৈরি হচ্ছে...',
    vid_ready: 'ভিডিও তৈরি হয়ে গেছে! ডাউনলোড শুরু হয়েছে।',
    vid_unsupported:
      'এই ব্রাউজারে অটো ভিডিও এক্সপোর্ট সাপোর্ট নেই—9:16 রিলস থিয়েটার থেকে স্ক্রিন-রেকর্ড করুন।',
    kit_banner_t: '16:9 সিনেমা প্রোমো ব্যানার',
    kit_banner_s: 'YouTube থাম্বনেইল, Facebook কভার ও Telegram পোস্টের জন্য রেডি',
    kit_reels_t: '9:16 রিলস ও স্টোরি পোস্টার',
    kit_reels_s: 'Facebook Story, TikTok ও Shorts-এর জন্য ভার্টিক্যাল পোস্টার',
    kit_save: 'HD সেভ',
    preview_eyebrow: 'অ্যাপের ভেতরের লুক',
    preview_title: 'অ্যাপের আসল স্ক্রিনশট',
    preview_hint:
      'ডান-বাম সোয়াইপ করে সব স্ক্রিন দেখুন · বড় করে দেখতে যেকোনো ছবিতে ট্যাপ করুন।',
    preview_phone_tab: 'ফোন স্ক্রিন (৬)',
    preview_tv_tab: 'Android TV (৩)',
    why_eyebrow: 'সব ফিচার একসাথে',
    why_title: 'MovieStream BD-এর সব ফিচার',
    why_sub:
      'যেকোনো নেটওয়ার্কে ফাস্ট স্ট্রিমিং—মোবাইল, ট্যাবলেট এবং Android TV বক্সের জন্য।',
    flt_all: 'সবগুলো (৮)',
    flt_playback: 'প্লেব্যাক ও সেফটি',
    flt_content: 'কনটেন্ট ও স্পোর্টস',
    flt_tools: 'লাইব্রেরি ও টুলস',
    devices_eyebrow: 'ডিভাইস বেছে নিন',
    devices_title: 'আপনার প্ল্যাটফর্ম সিলেক্ট করুন',
    recommended: 'এই ডিভাইসের জন্য সেরা',
    dev_mobile_t: 'Android মোবাইল',
    dev_mobile_s: 'ফোন ও ট্যাবলেট',
    mob_b1: 'টাচ সিনেমা প্লেয়ার ও A–Z ক্যাটালগ',
    mob_b2: 'অফলাইন সেভ ও JSON লাইব্রেরি ব্যাকআপ',
    mob_b3: 'Chorki, Hoichoi, কে-ড্রামা ও লাইভ স্পোর্টস',
    dl_mobile_btn: 'Phone APK ডাউনলোড',
    dev_tv_t: 'Android TV',
    dev_tv_s: 'স্মার্ট টিভি ও টিভি বক্স',
    tv_b1: 'বড় পর্দার 1080p ও 4K Leanback UI',
    tv_b2: 'টিভি রিমোট D-Pad নেভিগেশন সাপোর্ট',
    tv_b3: 'Mi Box, Fire TV ও Google TV-র জন্য তৈরি',
    dl_tv_btn: 'TV APK ডাউনলোড',
    copy_tv_link: 'TV লিংক কপি (Downloader অ্যাপ)',
    dev_archive_t: 'রিলিজ আর্কাইভ',
    dev_archive_s: 'SHA-256 ও পুরনো ভার্সন',
    arc_b1: 'ভেরিফায়েড SHA-256 ফাইল চেকসাম',
    arc_b2: 'ফোন ও টিভির আলাদা ভার্সন হিস্ট্রি',
    arc_b3: 'সরাসরি অফিশিয়াল রিলিজ মিরর',
    dl_archive_btn: 'সব রিলিজ দেখুন',
    guide_eyebrow: 'সহজ সেটআপ',
    guide_title: '৩০ সেকেন্ডে ইনস্টল করুন',
    tab_mobile: 'Android ফোন',
    tab_tv: 'Android TV',
    tab_windows: 'Windows PC',
    tab_linux: 'Linux PC',
    win_label: 'Windows PC',
    win_sub: 'Setup .exe',
    linux_label: 'Linux PC',
    linux_sub: '.deb / AppImage',
    dev_win_t: 'Windows PC',
    dev_win_s: 'Windows 10 / 11 (64-bit)',
    win_b1: 'বান্ডেলড ইঞ্জিনসহ নেটিভ ডেস্কটপ অ্যাপ',
    win_b2: 'ক্লিন সাইডবার, Ctrl+K সার্চ ও শর্টকাট',
    win_b3: 'অটো ইন-অ্যাপ আপডেট পপআপ',
    dl_win_setup_btn: 'Windows ইনস্টলার (.exe)',
    dl_win_portable_btn: 'Windows পোর্টেবল (.exe)',
    dev_linux_t: 'Linux PC',
    dev_linux_s: 'Ubuntu, Debian ও সব ডিস্ট্রো',
    linux_b1: '.deb প্যাকেজ ও ইউনিভার্সাল .AppImage',
    linux_b2: 'Node.js বা আলাদা সেটআপ লাগে না',
    linux_b3: 'অটো ইন-অ্যাপ আপডেট পপআপ',
    dl_linux_deb_btn: 'Linux ডাউনলোড (.deb)',
    dl_linux_appimage_btn: 'পোর্টেবল ডাউনলোড (.AppImage)',
    copy_cmd: 'কপি',
    toast_cmd_copied: 'ইনস্টল কমান্ড কপি হয়েছে!',
    faq_eyebrow: 'সাহায্য ও প্রশ্নোত্তর',
    faq_title: 'সাধারণ প্রশ্ন ও উত্তর',
    footer_note: 'অফিশিয়াল সাইনড বিল্ড',
    all_releases: 'সব রিলিজ দেখুন →',
    sticky_dl: 'ডাউনলোড',
    sticky_sub: 'ফ্রি · Android ও TV',
    toast_copied: 'TV APK লিংক কপি হয়েছে! Downloader অ্যাপে পেস্ট করুন।',
    downloads_paused: 'ডাউনলোড সাময়িকভাবে বন্ধ আছে',
    stage_labels: ['হোম', 'ট্রেন্ডিং', 'A–Z গ্রিড', 'ডাবড', 'অফলাইন', 'লাইব্রেরি'],
    ny_greeting: 'শুভ নববর্ষ',
    ny_year: '২০২৭',
    ny_countdown_label: 'নববর্ষ ২০২৭ কাউন্টডাউন',
    ny_arrived: 'স্বাগতম ২০২৭ — শুভ নববর্ষ!',
    ny_days: 'দিন',
    ny_hours: 'ঘণ্টা',
    ny_mins: 'মিনিট',
    ny_secs: 'সেকেন্ড',
    ny_spotlight_kicker: 'নববর্ষ ২০২৭ বিশেষ আয়োজন',
    ny_spotlight_title: 'প্রতিটি স্ক্রিনে নতুন বছরের সিনেমা প্রিমিয়ার।',
    ny_spotlight_sub:
      'নতুন বছর শুরু করুন আরও দ্রুত Android প্লেয়ার, আলাদা Android TV Leanback ভার্সন এবং Windows ও Linux ডেস্কটপ অ্যাপ দিয়ে—সম্পূর্ণ ফ্রি।',
    ny_spotlight_cta: 'সব প্ল্যাটফর্ম দেখুন',
    ny_celebrate_btn: 'আতশবাজি',
    ny_download_edition: 'অফিশিয়াল সাইনড বিল্ড · ২০২৭ সংস্করণ',
  },
};
