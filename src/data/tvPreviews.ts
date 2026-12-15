import tvRealHomeImg from '../assets/images/tv_real_home_1797341340277.jpg';
import tvRealCatalogImg from '../assets/images/tv_real_catalog_1797341340315.jpg';
import tvRealLibraryImg from '../assets/images/tv_real_library_1797341338147.jpg';
import type { PreviewSlide } from './releases';

export const TV_HOME_PREVIEW_IMAGE = tvRealHomeImg;

export const TV_PREVIEW_SLIDES: PreviewSlide[] = [
  {
    id: 'tv-home-spotlight',
    kicker: 'Android TV · Home & Live Sports',
    title: 'Spotlight, Platforms & Live Matches',
    subtitle: 'Chorki, Bongo, Hoichoi & live football on big screen',
    image: tvRealHomeImg,
    tone: 'red',
  },
  {
    id: 'tv-updates-trending',
    kicker: 'Android TV · Fresh Drops & Hubs',
    title: 'Last 24h Updates & Trending Top 10',
    subtitle: '1080p uploads, C-Drama, J-Drama & Source Archive',
    image: tvRealCatalogImg,
    tone: 'gold',
  },
  {
    id: 'tv-library-settings',
    kicker: 'Android TV · Library & Quality',
    title: 'My Library & 1080p/4K Preferences',
    subtitle: 'Watchlist, Offline, Family Safe Mode & stream defaults',
    image: tvRealLibraryImg,
    tone: 'blue',
  },
];
