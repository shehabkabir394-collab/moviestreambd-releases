import tvHomeImg from '../assets/images/moviestreambd_tv_preview_1797323141496.jpg';
import tvLiveSportsImg from '../assets/images/tv_live_sports_1797323789732.jpg';
import tvPlayerCinemaImg from '../assets/images/tv_player_cinema_1797323790035.jpg';
import type { PreviewSlide } from './releases';

export const TV_HOME_PREVIEW_IMAGE = tvHomeImg;

export const TV_PREVIEW_SLIDES: PreviewSlide[] = [
  {
    id: 'tv-home-hub',
    kicker: 'Android TV · Home Hub',
    title: 'Big-Screen Cinema Launcher',
    subtitle: '10-foot Leanback layout with D-pad remote focus',
    image: tvHomeImg,
    tone: 'red',
  },
  {
    id: 'tv-live-sports',
    kicker: 'Android TV · Sports & Hubs',
    title: 'Live Football, Bangla Natok & Chorki',
    subtitle: 'Instant navigation across sports, Hoichoi & Originals',
    image: tvLiveSportsImg,
    tone: 'gold',
  },
  {
    id: 'tv-4k-player',
    kicker: 'Android TV · 4K Player',
    title: 'Remote-Controlled 1080p / 4K Playback',
    subtitle: 'Quality switching, subtitles & audio tracks via remote',
    image: tvPlayerCinemaImg,
    tone: 'blue',
  },
];
