import type { FeedItem, Kind, FeedStatus } from './types';

export const DEFAULT_FEED: FeedItem[] = [
  {
    id: 'd1', kind: 'event', status: 'live', ts: 4,
    title: 'Herní večer', titleEn: 'Game night',
    desc: 'Každý pátek od 20:00 na Discordu.', descEn: 'Every Friday from 8 PM on Discord.',
  },
  {
    id: 'd2', kind: 'tournament', status: 'soon', ts: 3,
    title: 'Komunitní turnaj', titleEn: 'Community tournament',
    desc: 'Registrace brzy – sleduj novinky.', descEn: 'Registration opens soon – stay tuned.',
  },
  {
    id: 'd3', kind: 'project', status: 'live', ts: 2,
    title: 'Vývoj webu i1b-gaming', titleEn: 'i1b-gaming website development',
    desc: 'Motivy, nastavení a Admin Panel jsou venku.', descEn: 'Themes, settings and the Admin Panel are live.',
  },
  {
    id: 'd4', kind: 'news', status: 'live', ts: 1,
    title: 'Nové logo I1G', titleEn: 'New I1G logo',
    desc: 'Klikni na logo v liště a poslechni si to.', descEn: 'Click the logo in the top bar and have a listen.',
  },
];

export const KINDS: Kind[] = ['news', 'project', 'event', 'tournament'];
export const STATUSES: FeedStatus[] = ['live', 'soon', 'ended'];
