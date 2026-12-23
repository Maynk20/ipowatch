import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { APP_CONFIG } from '@/src/config/appConfig';
import { getSupabaseClient, isSupabaseConfigured } from '@/src/lib/supabase';
import {
  enableDemoFallback,
  getFeedMeta,
  refreshLiveFeed,
  subscribeFeedMeta,
} from '@/src/services/ipoService';
import type { FeedMeta } from '@/src/types/ipo';
import type { User } from '@supabase/supabase-js';

interface AppStateContextValue {
  // Watchlist
  watchlistSlugs: string[];
  isWatchlisted: (slug: string) => boolean;
  toggleWatchlist: (slug: string, name?: string) => void;
  clearWatchlist: () => void;

  // Comparison drawer (up to 3 IPOs)
  compareSlugs: string[];
  isCompared: (slug: string) => boolean;
  toggleCompare: (slug: string, name?: string) => void;
  removeFromCompare: (slug: string) => void;
  clearCompare: () => void;
  isCompareOpen: boolean;
  setCompareOpen: (open: boolean) => void;

  // Global search
  globalSearch: string;
  setGlobalSearch: (q: string) => void;

  // Live Feed Meta & Actions
  feedMeta: FeedMeta;
  feedVersion: number;
  refreshLiveData: () => Promise<void>;
  switchToDemoData: () => void;

  // Supabase Auth state (gracefully null in demo mode)
  supabaseUser: User | null;
  isAccountModalOpen: boolean;
  setAccountModalOpen: (open: boolean) => void;
  signOutSupabase: () => Promise<void>;
  refreshSupabaseSession: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function readStringArray(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : fallback;
  } catch {
    return fallback;
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [watchlistSlugs, setWatchlistSlugs] = useState<string[]>(() =>
    readStringArray(APP_CONFIG.storageKeys.watchlist, [])
  );
  const [compareSlugs, setCompareSlugs] = useState<string[]>(() =>
    readStringArray(APP_CONFIG.storageKeys.compare, [])
  );
  const [isCompareOpen, setCompareOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [feedMeta, setFeedMeta] = useState<FeedMeta>(() => getFeedMeta());
  const [feedVersion, setFeedVersion] = useState(0);
  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [isAccountModalOpen, setAccountModalOpen] = useState(false);

  useEffect(() => {
    return subscribeFeedMeta(setFeedMeta);
  }, []);

  // Persist watchlist & compare lists locally
  useEffect(() => {
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.watchlist, JSON.stringify(watchlistSlugs));
    } catch {
      // ignore
    }
  }, [watchlistSlugs]);

  useEffect(() => {
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.compare, JSON.stringify(compareSlugs));
    } catch {
      // ignore
    }
  }, [compareSlugs]);

  // Listen to Supabase Auth when configured
  const refreshSupabaseSession = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    setSupabaseUser(data.user ?? null);

    if (data.user) {
      const { data: rows } = await supabase
        .from('user_watchlists')
        .select('ipo_slug')
        .eq('user_id', data.user.id);
      if (rows && rows.length > 0) {
        setWatchlistSlugs(rows.map((r) => String(r.ipo_slug)));
      }
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    void refreshSupabaseSession();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSupabaseUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, [refreshSupabaseSession]);

  const isWatchlisted = useCallback(
    (slug: string) => watchlistSlugs.includes(slug),
    [watchlistSlugs]
  );

  const toggleWatchlist = useCallback(
    (slug: string, name?: string) => {
      const exists = watchlistSlugs.includes(slug);
      const next = exists
        ? watchlistSlugs.filter((s) => s !== slug)
        : [slug, ...watchlistSlugs];
      setWatchlistSlugs(next);

      if (exists) {
        toast.info(name ? `Removed ${name} from watchlist` : 'Removed from watchlist');
      } else {
        toast.success(name ? `Added ${name} to watchlist` : 'Added to watchlist');
      }

      // Mirror to Supabase user_watchlists when signed in
      if (isSupabaseConfigured && supabaseUser) {
        const supabase = getSupabaseClient();
        if (supabase) {
          if (exists) {
            void supabase
              .from('user_watchlists')
              .delete()
              .eq('user_id', supabaseUser.id)
              .eq('ipo_slug', slug);
          } else {
            void supabase
              .from('user_watchlists')
              .insert({ user_id: supabaseUser.id, ipo_slug: slug });
          }
        }
      }
    },
    [watchlistSlugs, supabaseUser]
  );

  const clearWatchlist = useCallback(() => {
    setWatchlistSlugs([]);
    toast.info('Watchlist cleared');
  }, []);

  const isCompared = useCallback(
    (slug: string) => compareSlugs.includes(slug),
    [compareSlugs]
  );

  const toggleCompare = useCallback(
    (slug: string, name?: string) => {
      if (compareSlugs.includes(slug)) {
        setCompareSlugs((prev) => prev.filter((s) => s !== slug));
        toast.info(name ? `Removed ${name} from comparison` : 'Removed from comparison');
        return;
      }
      if (compareSlugs.length >= APP_CONFIG.maxCompareItems) {
        toast.warning(`You can compare up to ${APP_CONFIG.maxCompareItems} IPOs side by side.`);
        return;
      }
      setCompareSlugs((prev) => [...prev, slug]);
      toast.success(name ? `Added ${name} to comparison` : 'Added to comparison');
    },
    [compareSlugs]
  );

  const removeFromCompare = useCallback((slug: string) => {
    setCompareSlugs((prev) => prev.filter((s) => s !== slug));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareSlugs([]);
    setCompareOpen(false);
  }, []);

  const refreshLiveData = useCallback(async () => {
    const promise = refreshLiveFeed();
    const res = await promise;
    setFeedVersion((v) => v + 1);
    if (res.length > 0) {
      toast.success(`Synced ${res.length} live Indian IPOs from web sources`);
    } else {
      toast.error('Could not refresh live IPO data. Check the notice bar for details.');
    }
  }, []);

  const switchToDemoData = useCallback(() => {
    enableDemoFallback();
    setFeedVersion((v) => v + 1);
    toast.info('Showing illustrative sample dataset');
  }, []);

  const signOutSupabase = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSupabaseUser(null);
    toast.success('Signed out of Supabase');
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        watchlistSlugs,
        isWatchlisted,
        toggleWatchlist,
        clearWatchlist,
        compareSlugs,
        isCompared,
        toggleCompare,
        removeFromCompare,
        clearCompare,
        isCompareOpen,
        setCompareOpen,
        globalSearch,
        setGlobalSearch,
        feedMeta,
        feedVersion,
        refreshLiveData,
        switchToDemoData,
        supabaseUser,
        isAccountModalOpen,
        setAccountModalOpen,
        signOutSupabase,
        refreshSupabaseSession,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
