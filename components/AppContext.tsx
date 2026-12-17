'use client';

import { createContext, useContext } from 'react';
import type { MessageKey } from '@/lib/i18n';
import type {
  FeedItem,
  Lang,
  Palette,
  ThemeMode,
  User,
  Zoom,
} from '@/lib/types';

export type View = 'login' | 'register' | 'dashboard' | 'admin' | 'settings' | 'collaborators';

export type Prefs = {
  mode: ThemeMode;
  palette: Palette;
  zoom: Zoom;
  compact: boolean;
  anim: boolean;
  sound: boolean;
  lang: Lang;
};

export type AppContextValue = {
  view: View;
  lang: Lang;
  t: (key: MessageKey) => string;
  prefs: Prefs;
  setPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void;
  resetPrefs: () => void;
  toggleTheme: (point?: { x: number; y: number }) => void;
  showToast: (message: string) => void;
  honk: () => boolean;
  user: User | null;
  feed: FeedItem[];
  refreshFeed: () => Promise<void>;
  navigate: (view: View, section?: string) => void;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  loginError: MessageKey | null;
};

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext is missing');
  return value;
}
