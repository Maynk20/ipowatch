import { APP_CONFIG, getTodayIstIso } from '@/src/config/appConfig';
import { DEMO_IPOS } from '@/src/data/ipos';
import { getSupabaseClient, isSupabaseConfigured } from '@/src/lib/supabase';
import { getActualListingGain, getGmpPercent, isSmeSegment } from '@/src/lib/utils';
import type {
  DataSourceMode,
  FeedMeta,
  IpoFilterParams,
  IpoRecord,
  KpiSummary,
  SourceLink,
} from '@/src/types/ipo';

let cachedRecords: IpoRecord[] | null = null;
let inFlightPromise: Promise<IpoRecord[]> | null = null;
let demoOverrideEnabled = false;

let currentMeta: FeedMeta = {
  mode: isSupabaseConfigured ? 'supabase' : 'live',
  fetchedAtIst: null,
  todayIstIso: getTodayIstIso(),
  sources: [],
  cached: false,
  isSyncing: false,
  error: null,
  errorHint: null,
};

type MetaListener = (meta: FeedMeta) => void;
const listeners = new Set<MetaListener>();

function emitMeta(patch: Partial<FeedMeta>) {
  currentMeta = { ...currentMeta, ...patch };
  for (const listener of listeners) {
    listener(currentMeta);
  }
}

export function getFeedMeta(): FeedMeta {
  return currentMeta;
}

export function subscribeFeedMeta(listener: MetaListener): () => void {
  listeners.add(listener);
  listener(currentMeta);
  return () => {
    listeners.delete(listener);
  };
}

export function getDataSourceMode(): DataSourceMode {
  return currentMeta.mode;
}

function applyFiltersAndSort(records: IpoRecord[], params: IpoFilterParams = {}): IpoRecord[] {
  const query = params.search?.trim().toLowerCase() ?? '';
  const watchlistSet = new Set(params.watchlistSlugs ?? []);
  const todayIso = currentMeta.todayIstIso || APP_CONFIG.referenceTodayIso;

  const filtered = records.filter((ipo) => {
    if (query) {
      const matches =
        ipo.name.toLowerCase().includes(query) ||
        ipo.sector.toLowerCase().includes(query) ||
        ipo.symbol.toLowerCase().includes(query);
      if (!matches) return false;
    }

    if (params.segment === 'Mainboard' && ipo.segment !== 'Mainboard') return false;
    if (params.segment === 'SME' && !isSmeSegment(ipo.segment)) return false;

    if (params.status && params.status !== 'All' && ipo.status !== params.status) return false;

    if (params.positiveGmpOnly && (ipo.gmp === null || ipo.gmp <= 0)) return false;

    if (params.closingTodayOnly && ipo.milestones.closeDate !== todayIso) {
      return false;
    }

    if (params.watchlistedOnly && !watchlistSet.has(ipo.slug)) return false;

    return true;
  });

  const statusRank = (s: IpoRecord['status']) =>
    s === 'Open' ? 0 : s === 'Upcoming' ? 1 : s === 'Closed' ? 2 : 3;

  const sortBy = params.sortBy ?? 'highest-gmp';

  return [...filtered].sort((a, b) => {
    const rd = statusRank(a.status) - statusRank(b.status);
    if (rd !== 0) return rd;

    switch (sortBy) {
      case 'highest-gmp': {
        const ga = getGmpPercent(a) ?? -Infinity;
        const gb = getGmpPercent(b) ?? -Infinity;
        return gb - ga;
      }
      case 'closing-soon':
        return a.milestones.closeDate.localeCompare(b.milestones.closeDate);
      case 'highest-subscription': {
        const sa = a.subscription?.total ?? -1;
        const sb = b.subscription?.total ?? -1;
        return sb - sa;
      }
      case 'issue-size':
        return b.issueSizeCr - a.issueSizeCr;
      case 'latest-listing':
        return b.milestones.listingDate.localeCompare(a.milestones.listingDate);
      default:
        return 0;
    }
  });
}

async function fetchFromSupabase(): Promise<IpoRecord[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.from('ipos').select('*, gmp_history(*)');
    if (error || !data || data.length === 0) return null;

    const mapped = data.map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      symbol: String(row.symbol),
      monogram: String(row.monogram),
      accentHue: String(row.accent_hue ?? '#334155'),
      sector: String(row.sector),
      segment: row.segment,
      status: row.status,
      exchanges: Array.isArray(row.exchanges) ? row.exchanges : ['NSE', 'BSE'],
      priceBandLow: Number(row.price_band_low),
      priceBandHigh: Number(row.price_band_high),
      faceValue: Number(row.face_value),
      lotSize: Number(row.lot_size),
      issueSizeCr: Number(row.issue_size_cr),
      freshIssueCr: Number(row.fresh_issue_cr),
      ofsCr: Number(row.ofs_cr),
      gmp: row.gmp === null || row.gmp === undefined ? null : Number(row.gmp),
      gmpRangeLow: row.gmp_range_low === null ? null : Number(row.gmp_range_low),
      gmpRangeHigh: row.gmp_range_high === null ? null : Number(row.gmp_range_high),
      confidence: row.confidence,
      lastCheckedIst: String(row.last_checked_ist),
      actualListingPrice:
        row.actual_listing_price === null || row.actual_listing_price === undefined
          ? undefined
          : Number(row.actual_listing_price),
      listingClosePrice:
        row.listing_close_price === null || row.listing_close_price === undefined
          ? undefined
          : Number(row.listing_close_price),
      gmpHistory: Array.isArray(row.gmp_history)
        ? [...row.gmp_history]
            .sort((a, b) => String(a.observed_date).localeCompare(String(b.observed_date)))
            .map((pt) => ({
              date: String(pt.observed_date),
              label: String(pt.label),
              gmp: Number(pt.gmp),
              rangeLow: Number(pt.range_low),
              rangeHigh: Number(pt.range_high),
            }))
        : [],
      milestones: row.milestones,
      subscription: row.subscription ?? null,
      summary: String(row.summary ?? ''),
      brlms: Array.isArray(row.brlms) ? row.brlms : [],
      registrarId: row.registrar_id,
      financials: Array.isArray(row.financials) ? row.financials : [],
      valuation: row.valuation,
      strengths: Array.isArray(row.strengths) ? row.strengths : [],
      risks: Array.isArray(row.risks) ? row.risks : [],
      objectives: Array.isArray(row.objectives) ? row.objectives : [],
      documents: row.documents ?? {},
      isIllustrative: Boolean(row.is_illustrative),
    })) as IpoRecord[];

    emitMeta({
      mode: 'supabase',
      fetchedAtIst: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
      todayIstIso: getTodayIstIso(),
      sources: [],
      cached: false,
      error: null,
      errorHint: null,
    });

    return mapped;
  } catch {
    return null;
  }
}

async function fetchLiveFromServer(forceRefresh: boolean): Promise<IpoRecord[]> {
  emitMeta({ isSyncing: true, error: null, errorHint: null });
  try {
    const url = forceRefresh ? '/api/live-ipos?refresh=true' : '/api/live-ipos';
    const response = await fetch(url);
    const payload = (await response.json().catch(() => ({}))) as {
      ipos?: IpoRecord[];
      sources?: SourceLink[];
      fetchedAtIst?: string;
      todayIstIso?: string;
      cached?: boolean;
      error?: string;
      hint?: string;
    };

    if (!response.ok || !Array.isArray(payload.ipos)) {
      const errMsg = payload.error || `Live feed request failed (HTTP ${response.status}).`;
      emitMeta({
        isSyncing: false,
        error: errMsg,
        errorHint: payload.hint ?? 'Click Refresh Live to try again.',
      });
      throw new Error(errMsg);
    }

    demoOverrideEnabled = false;
    cachedRecords = payload.ipos;
    emitMeta({
      mode: 'live',
      fetchedAtIst: payload.fetchedAtIst ?? null,
      todayIstIso: payload.todayIstIso ?? getTodayIstIso(),
      sources: Array.isArray(payload.sources) ? payload.sources : [],
      cached: Boolean(payload.cached),
      isSyncing: false,
      error: null,
      errorHint: null,
    });

    return payload.ipos;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to reach live IPO data endpoint.';
    emitMeta({
      isSyncing: false,
      error: message,
    });
    // Return previously cached live records if we have them; never silently fake live data
    if (cachedRecords && cachedRecords.length > 0) {
      return cachedRecords;
    }
    return [];
  }
}

async function fetchAllRecords(forceRefresh = false): Promise<IpoRecord[]> {
  if (demoOverrideEnabled && !forceRefresh) {
    return DEMO_IPOS;
  }

  if (!forceRefresh && cachedRecords && cachedRecords.length > 0) {
    return cachedRecords;
  }

  if (inFlightPromise && !forceRefresh) {
    return inFlightPromise;
  }

  const run = async (): Promise<IpoRecord[]> => {
    if (isSupabaseConfigured) {
      const supaRecords = await fetchFromSupabase();
      if (supaRecords) {
        cachedRecords = supaRecords;
        return supaRecords;
      }
    }
    return fetchLiveFromServer(forceRefresh);
  };

  inFlightPromise = run().finally(() => {
    inFlightPromise = null;
  });

  return inFlightPromise;
}

export async function refreshLiveFeed(): Promise<IpoRecord[]> {
  demoOverrideEnabled = false;
  return fetchAllRecords(true);
}

export function enableDemoFallback(): void {
  demoOverrideEnabled = true;
  cachedRecords = DEMO_IPOS;
  emitMeta({
    mode: 'demo',
    fetchedAtIst: 'Illustrative demo snapshot',
    todayIstIso: '2026-12-23',
    sources: [],
    cached: false,
    isSyncing: false,
    error: null,
    errorHint: null,
  });
}

export async function getIpos(params: IpoFilterParams = {}): Promise<IpoRecord[]> {
  const records = await fetchAllRecords(false);
  return applyFiltersAndSort(records, params);
}

export async function getIpoBySlug(slug: string): Promise<IpoRecord | null> {
  const records = await fetchAllRecords(false);
  return records.find((item) => item.slug === slug) ?? null;
}

export async function getKpiSummary(): Promise<KpiSummary> {
  const records = await fetchAllRecords(false);
  const openIpos = records.filter((r) => r.status === 'Open');
  const openMainboardCount = openIpos.filter((r) => r.segment === 'Mainboard').length;
  const openSmeCount = openIpos.filter((r) => isSmeSegment(r.segment)).length;

  const todayIso = currentMeta.todayIstIso || getTodayIstIso();
  const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
  const weekAheadMs = todayMs + 7 * 24 * 60 * 60 * 1000;
  const upcomingThisWeekCount = records.filter((r) => {
    if (r.status !== 'Upcoming') return false;
    const openMs = new Date(`${r.milestones.openDate}T00:00:00`).getTime();
    return openMs >= todayMs && openMs <= weekAheadMs;
  }).length;

  const openOrUpcomingWithGmp = records
    .filter((r) => (r.status === 'Open' || r.status === 'Upcoming') && r.gmp !== null)
    .map((r) => ({ record: r, pct: getGmpPercent(r) ?? -Infinity }))
    .sort((a, b) => b.pct - a.pct);

  const closedWithGmp = records
    .filter((r) => r.status === 'Closed' && r.gmp !== null)
    .map((r) => ({ record: r, pct: getGmpPercent(r) ?? -Infinity }))
    .sort((a, b) => b.pct - a.pct);

  const topGmp = openOrUpcomingWithGmp[0] ?? closedWithGmp[0] ?? null;

  const listedWithGains = records
    .filter((r) => r.status === 'Listed')
    .map((r) => getActualListingGain(r))
    .filter((g): g is NonNullable<typeof g> => g !== null);

  const avgListingGain =
    listedWithGains.length > 0
      ? listedWithGains.reduce((sum, g) => sum + g.gainPercent, 0) / listedWithGains.length
      : null;

  return {
    openCount: openIpos.length,
    openMainboardCount,
    openSmeCount,
    upcomingThisWeekCount,
    highestActiveGmpPercent: topGmp ? topGmp.pct : null,
    highestActiveGmpName: topGmp ? topGmp.record.name : null,
    highestActiveGmpSlug: topGmp ? topGmp.record.slug : null,
    recentlyListedAvgGainPercent: avgListingGain,
    listedCount: listedWithGains.length,
  };
}
