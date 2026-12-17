export type Lang = 'cs' | 'en';
export type Role = 'user' | 'admin';
export type Kind = 'news' | 'project' | 'event' | 'tournament';
export type FeedStatus = 'live' | 'soon' | 'ended';
export type ThemeMode = 'light' | 'dark' | 'auto';
export type Palette = 'default' | 'neon' | 'blurple' | 'sunset' | 'emerald';
export type Zoom = 90 | 100 | 110 | 120;

export type User = {
  name: string;
  email: string;
  role: Role;
};

export type FeedItem = {
  id: string;
  kind: Kind;
  status: FeedStatus;
  ts: number;
  title: string;
  titleEn: string;
  desc: string;
  descEn: string;
  isLocal?: boolean;
};

export type Account = {
  id: string;
  name: string;
  email: string;
  role: Role;
  ts: number;
};

export type Registration = {
  id: string;
  name: string;
  email: string;
  nick: string;
  note: string;
  ts: number;
};

export type StoreData = {
  localFeed: FeedItem[];
  hiddenDefaults: string[];
  accounts: Account[];
  registrations: Registration[];
};

export type StorageMode = 'redis' | 'file' | 'unavailable';

export type AdminData = {
  feed: FeedItem[];
  accounts: Account[];
  registrations: Registration[];
  storage: StorageMode;
};
