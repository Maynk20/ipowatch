import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds for crisp real-time updates
const SNAPSHOT_FILE = '/tmp/ipo_desk_gmp_snapshots.json';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface SourceLink {
  url: string;
  title?: string;
}

interface GmpPoint {
  date: string;
  label: string;
  gmp: number;
  rangeLow: number;
  rangeHigh: number;
}

interface NormalizedCache {
  ipos: Record<string, unknown>[];
  sources: SourceLink[];
  fetchedAtMs: number;
  fetchedAtIst: string;
  todayIstIso: string;
}

let liveCache: NormalizedCache | null = null;
let inFlightFetch: Promise<NormalizedCache> | null = null;

// Rolling observed GMP snapshot history keyed by normalized slug
let gmpSnapshots: Record<string, GmpPoint[]> = loadSnapshots();

function loadSnapshots(): Record<string, GmpPoint[]> {
  try {
    if (fs.existsSync(SNAPSHOT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed as Record<string, GmpPoint[]>;
    }
  } catch {
    // ignore corrupted snapshot file
  }
  return {};
}

function saveSnapshots() {
  try {
    fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(gmpSnapshots), 'utf8');
  } catch {
    // ignore disk errors
  }
}

const ACCENT_PALETTE = [
  '#0F766E',
  '#334155',
  '#0369A1',
  '#15803D',
  '#4338CA',
  '#0E7490',
  '#B45309',
  '#047857',
  '#6D28D9',
  '#0284C7',
  '#9F1239',
  '#475569',
];

function getIstParts() {
  const now = new Date();
  const todayIstIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [yearStr, monthStr] = todayIstIso.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  // Indian financial year: Apr-Mar
  const fyStart = month >= 4 ? year : year - 1;
  const fyEndShort = String(fyStart + 1).slice(-2);
  const financialYear = `${fyStart}-${fyEndShort}`;

  const fetchedAtIst =
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now) + ' IST';

  const shortTimeLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  const shortDateLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
  }).format(now);

  return { todayIstIso, year, month, financialYear, fetchedAtIst, shortTimeLabel, shortDateLabel };
}

function stripHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8377;/g, '₹')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeMatchKey(name: string): string {
  return stripHtml(name)
    .toLowerCase()
    .replace(/\b(ipo|ltd|limited|pvt|private|india|nse|bse|sme|emerge)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-');
}

function makeSlug(name: string): string {
  return (
    stripHtml(name)
      .toLowerCase()
      .replace(/\b(ipo|ltd|limited|pvt|private)\b/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'live-ipo'
  );
}

function makeMonogram(name: string): string {
  const words = stripHtml(name)
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['ltd', 'limited', 'india', 'the', 'of', 'and', 'pvt', 'ipo'].includes(w.toLowerCase()));
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return 'IP';
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = stripHtml(v).replace(/[₹,xX%\sCr]/g, '');
    if (!cleaned || cleaned === '-' || cleaned === '—' || cleaned.toLowerCase() === 'na') return null;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function extractIsoDate(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  const m = s.match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseInvestorGainRows(html: string): Record<string, unknown>[] {
  const pushes = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)].map((m) => m[1]);
  const raw = pushes.find((p) => p.includes('reportTableData') && p.includes('~gmp_percent_calc'));
  if (!raw) {
    throw new Error('InvestorGain live GMP payload format changed or was empty.');
  }

  const unescaped = JSON.parse(`"${raw}"`) as string;
  const marker = '"reportTableData":[';
  const start = unescaped.indexOf(marker);
  if (start === -1) {
    throw new Error('Could not locate reportTableData array in live GMP response.');
  }

  const slice = unescaped.slice(start + marker.length - 1);
  let depth = 0;
  let end = -1;
  let inString = false;
  let escape = false;

  for (let i = 0; i < slice.length; i++) {
    const ch = slice[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }

  if (end === -1) {
    throw new Error('Malformed JSON array in live GMP feed.');
  }

  return JSON.parse(slice.slice(0, end)) as Record<string, unknown>[];
}

function parseListingPriceFromHtml(nameHtml: string): number | null {
  // Matches: L@112.00 (1.82%) or L@88.50 (-4.32%)
  const m = stripHtml(nameHtml).match(/L@(\d+(?:\.\d+)?)/i);
  return m ? Number(m[1]) : null;
}

function parseSegment(igRow: Record<string, unknown>): 'Mainboard' | 'BSE SME' | 'NSE Emerge' {
  const nameText = stripHtml(igRow['Name']).toUpperCase();
  const cat = String(igRow['~IPO_Category'] ?? igRow['~ipo_category1'] ?? '').toUpperCase();
  if (nameText.includes('NSE SME') || nameText.includes('EMERGE')) return 'NSE Emerge';
  if (nameText.includes('BSE SME')) return 'BSE SME';
  if (cat === 'SME') return 'BSE SME';
  return 'Mainboard';
}

function parseStatus(codeRaw: unknown): 'Open' | 'Upcoming' | 'Closed' | 'Listed' {
  const c = String(codeRaw ?? '').toUpperCase().trim();
  if (c === 'O' || c === 'CT') return 'Open';
  if (c === 'U') return 'Upcoming';
  if (c === 'LP' || c === 'LN' || c === 'L') return 'Listed';
  return 'Closed';
}

function parseExchanges(listingAtRaw: unknown, segment: 'Mainboard' | 'BSE SME' | 'NSE Emerge'): ('NSE' | 'BSE')[] {
  const s = stripHtml(listingAtRaw).toUpperCase();
  const out: ('NSE' | 'BSE')[] = [];
  if (s.includes('NSE')) out.push('NSE');
  if (s.includes('BSE')) out.push('BSE');
  if (out.length > 0) return out;
  if (segment === 'NSE Emerge') return ['NSE'];
  if (segment === 'BSE SME') return ['BSE'];
  return ['NSE', 'BSE'];
}

function parsePriceBand(priceBandRaw: unknown, fallbackHigh: number): { low: number; high: number } {
  const s = stripHtml(priceBandRaw);
  const nums = [...s.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1])).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length >= 2) {
    return { low: Math.min(nums[0], nums[1]), high: Math.max(nums[0], nums[1]) };
  }
  if (nums.length === 1) {
    return { low: nums[0], high: nums[0] };
  }
  return { low: fallbackHigh, high: fallbackHigh };
}

async function fetchJsonSafe(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function fetchTextSafe(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`Upstream returned HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

async function fetchLiveIposFromPublicFeeds(): Promise<NormalizedCache> {
  const { todayIstIso, year, month, financialYear, fetchedAtIst, shortDateLabel, shortTimeLabel } =
    getIstParts();

  const igUrl = 'https://www.investorgain.com/report/ipo-gmp-live/331/';
  const chListUrl = `https://webnodejs.chittorgarh.com/cloud/report/data-read/82/1/${month}/${year}/${financialYear}/0/all`;
  const chSubMainUrl = `https://webnodejs.chittorgarh.com/cloud/report/data-read/21/1/${month}/${year}/${financialYear}/0/mainboard`;
  const chSubSmeUrl = `https://webnodejs.chittorgarh.com/cloud/report/data-read/21/1/${month}/${year}/${financialYear}/0/sme`;

  // Fetch all 4 live feeds in parallel for sub-second response!
  const [igHtml, chListJson, chSubMainJson, chSubSmeJson] = await Promise.all([
    fetchTextSafe(igUrl),
    fetchJsonSafe(chListUrl),
    fetchJsonSafe(chSubMainUrl),
    fetchJsonSafe(chSubSmeUrl),
  ]);

  const igRows = parseInvestorGainRows(igHtml);
  if (!igRows.length) {
    throw new Error('No live IPO records found on InvestorGain live feed.');
  }

  // Index Chittorgarh IPO list & live subscription records for fast enrichment
  const chListMap = new Map<string, Record<string, unknown>>();
  const chListRows = Array.isArray(chListJson?.reportTableData)
    ? (chListJson.reportTableData as Record<string, unknown>[])
    : [];
  for (const row of chListRows) {
    const key = normalizeMatchKey(String(row['~IPO'] ?? row['Company'] ?? ''));
    if (key) chListMap.set(key, row);
  }

  const chSubMap = new Map<string, Record<string, unknown>>();
  const subRows = [
    ...(Array.isArray(chSubMainJson?.reportTableData)
      ? (chSubMainJson.reportTableData as Record<string, unknown>[])
      : []),
    ...(Array.isArray(chSubSmeJson?.reportTableData)
      ? (chSubSmeJson.reportTableData as Record<string, unknown>[])
      : []),
  ];
  for (const row of subRows) {
    const key = normalizeMatchKey(String(row['Company'] ?? ''));
    if (key) chSubMap.set(key, row);
  }

  const findMatch = (
    map: Map<string, Record<string, unknown>>,
    key: string
  ): Record<string, unknown> | undefined => {
    if (map.has(key)) return map.get(key);
    const shortKey = key.split('-').slice(0, 2).join('-');
    if (shortKey.length >= 4) {
      for (const [k, v] of map.entries()) {
        if (k.startsWith(shortKey) || key.startsWith(k.split('-').slice(0, 2).join('-'))) {
          return v;
        }
      }
    }
    return undefined;
  };

  let snapshotsChanged = false;

  const ipos: Record<string, unknown>[] = [];
  const seenSlugs = new Set<string>();

  igRows.forEach((igRow, idx) => {
    const rawName = stripHtml(igRow['~ipo_name'] ?? igRow['Name'] ?? '');
    if (!rawName) return;

    const cleanName = rawName.replace(/\s+(NSE SME|BSE SME|IPO|U|O|CT|C|LP|LN)$/i, '').trim();
    const displayName = /\b(ltd|limited)\.?$/i.test(cleanName) ? cleanName : `${cleanName} Ltd`;
    let slug = makeSlug(cleanName);
    if (seenSlugs.has(slug)) slug = `${slug}-${idx + 1}`;
    seenSlugs.add(slug);

    const matchKey = normalizeMatchKey(cleanName);
    const chDetail = findMatch(chListMap, matchKey);
    const chSub = findMatch(chSubMap, matchKey);

    const segment = parseSegment(igRow);
    const status = parseStatus(igRow['~ipo_status1']);
    const igPrice = toNum(igRow['Price (₹)']) ?? 0;
    const priceBand = parsePriceBand(chDetail?.['Issue Price (Rs.)'], igPrice);
    const priceBandHigh = priceBand.high > 0 ? priceBand.high : igPrice;
    if (priceBandHigh <= 0) return;

    const lotSize = Math.max(1, Math.round(toNum(igRow['Lot']) ?? 1));
    const issueSizeCr =
      toNum(chDetail?.['Total Issue Amount (Incl.Firm reservations) (Rs.cr.)']) ??
      toNum(igRow['IPO Size']) ??
      0;
    const freshIssueCr = toNum(chDetail?.['Fresh Capital (Rs.cr.)']) ?? issueSizeCr;
    const ofsCr = toNum(chDetail?.['Offer for sale (Rs.cr.)']) ?? Math.max(0, issueSizeCr - freshIssueCr);

    // Derive exact current live GMP in ₹ from ~gmp_percent_calc * priceBandHigh
    const gmpPctRaw = toNum(igRow['~gmp_percent_calc']);
    const maxGmp = toNum(igRow['~max_gmp1']);
    let currentGmp: number | null = null;
    if (gmpPctRaw !== null) {
      currentGmp = Math.round(((priceBandHigh * gmpPctRaw) / 100) * 100) / 100;
      // Round nicely to nearest 0.5 or whole rupee when close
      if (Math.abs(currentGmp - Math.round(currentGmp)) < 0.08) {
        currentGmp = Math.round(currentGmp);
      }
    }

    // Track honest observed GMP history snapshots
    let history: GmpPoint[] = gmpSnapshots[slug] ?? [];
    if (currentGmp !== null) {
      const last = history[history.length - 1];
      const obsRangeLow =
        maxGmp !== null && maxGmp < currentGmp ? maxGmp : currentGmp;
      const obsRangeHigh =
        maxGmp !== null && maxGmp > currentGmp ? maxGmp : currentGmp;
      if (!last || last.gmp !== currentGmp || last.date !== todayIstIso) {
        const pt: GmpPoint = {
          date: todayIstIso,
          label: `${shortDateLabel} ${shortTimeLabel}`,
          gmp: currentGmp,
          rangeLow: obsRangeLow,
          rangeHigh: obsRangeHigh,
        };
        history = [...history.slice(-14), pt];
        gmpSnapshots[slug] = history;
        snapshotsChanged = true;
      }
    }

    // Milestones (exact ISO dates from InvestorGain / Chittorgarh)
    const openDate =
      extractIsoDate(igRow['~Srt_Open']) ??
      extractIsoDate(chDetail?.['~Issue_Open_Date']) ??
      todayIstIso;
    const closeDate =
      extractIsoDate(igRow['~Srt_Close']) ??
      extractIsoDate(chDetail?.['~IssueCloseDate']) ??
      addDays(openDate, 2);
    const allotmentDate =
      extractIsoDate(igRow['~Srt_BoA_Dt']) ?? addDays(closeDate, 1);
    const refundDate = addDays(allotmentDate, 1);
    const dematCreditDate = addDays(allotmentDate, 1);
    const listingDate =
      extractIsoDate(igRow['~Str_Listing']) ??
      extractIsoDate(chDetail?.['~ListingDate']) ??
      addDays(allotmentDate, 3);

    // Live subscription merge (prefer granular Chittorgarh report 21 data, fallback to IG total)
    const igSubTotal = toNum(igRow['Sub']);
    const chQib = toNum(chSub?.['QIB (x)']);
    const chNii = toNum(chSub?.['NII (x)']);
    const chBNii = toNum(chSub?.['bNII (x)']);
    const chSNii = toNum(chSub?.['sNII (x)']);
    const chRii = toNum(chSub?.['Retail (x)']);
    const chEmp = toNum(chSub?.['Employee (x)']);
    const chSh = toNum(chSub?.['Shareholder (x)']);
    const chTotal = toNum(chSub?.['Total (x)']);
    const totalSub = chTotal ?? igSubTotal;
    const hasSub = totalSub !== null || chRii !== null || chQib !== null;
    const subUpdated = stripHtml(chSub?.['Subscription as on'] ?? '') || stripHtml(igRow['Updated-On'] ?? '') || fetchedAtIst;

    // Actual listing price for Listed IPOs
    const actualListingPrice =
      status === 'Listed' ? parseListingPriceFromHtml(String(igRow['Name'] ?? '')) ?? undefined : undefined;

    // Confidence heuristic strictly based on live source freshness & activity
    const ratingFlames = (String(igRow['&#128293;Rating'] ?? '').match(/&#128293;|🔥/g) ?? []).length;
    const confidence: 'High' | 'Medium' | 'Low' =
      currentGmp === null
        ? 'Low'
        : (currentGmp !== 0 && (hasSub || ratingFlames >= 2))
        ? 'High'
        : ratingFlames >= 1 || currentGmp !== 0
        ? 'Medium'
        : 'Low';

    const leadManager = stripHtml(chDetail?.['Left Lead Manager'] ?? '');
    const exchanges = parseExchanges(chDetail?.['Listing at'], segment);
    const updatedLabel = stripHtml(igRow['Updated-On'] ?? '');
    const nseSymbol = stripHtml(chDetail?.['~nse_symbol'] ?? '');
    const bseCode = stripHtml(chDetail?.['~bse_script_code'] ?? '');
    const symbol = (nseSymbol || bseCode || slug.replace(/-/g, '').slice(0, 10)).toUpperCase();

    const pePost = toNum(igRow['~P/E']);
    const igDetailPath = String(igRow['~urlrewrite_folder_name'] ?? '');
    const igDetailUrl = igDetailPath
      ? igDetailPath.startsWith('http')
        ? igDetailPath
        : `https://www.investorgain.com${igDetailPath}`
      : igUrl;

    const chCompanyHref =
      String(chDetail?.['Company'] ?? '').match(/href="([^"]+)"/)?.[1] ?? '';

    const riiOdds =
      chRii !== null && chRii > 1
        ? `Retail subscribed ${chRii.toFixed(2)}x (approx. 1 in ${Math.max(1, Math.round(chRii))} applications may receive 1 lot).`
        : chSub?.['Applications']
        ? `Total applications logged: ${stripHtml(chSub['Applications'])}.`
        : 'Live subscription figures sourced from public BSE/NSE tracker data.';

    ipos.push({
      id: `live-${String(igRow['~id'] ?? idx)}-${slug}`,
      slug,
      name: displayName,
      symbol,
      monogram: makeMonogram(cleanName),
      accentHue: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
      sector: segment === 'Mainboard' ? 'Mainboard Equity Issue' : `${segment} Issue`,
      segment,
      status,
      exchanges,
      priceBandLow: priceBand.low,
      priceBandHigh,
      faceValue: 10,
      lotSize,
      issueSizeCr,
      freshIssueCr,
      ofsCr,
      gmp: currentGmp,
      gmpRangeLow:
        currentGmp !== null
          ? maxGmp !== null && maxGmp < currentGmp
            ? maxGmp
            : currentGmp
          : null,
      gmpRangeHigh:
        currentGmp !== null
          ? maxGmp !== null && maxGmp > currentGmp
            ? maxGmp
            : currentGmp
          : null,
      confidence,
      lastCheckedIst: updatedLabel ? `${updatedLabel} IST` : fetchedAtIst,
      gmpHistory: history,
      actualListingPrice,
      milestones: {
        openDate,
        closeDate,
        allotmentDate,
        refundDate,
        dematCreditDate,
        listingDate,
      },
      subscription: hasSub
        ? {
            qib: chQib ?? 0,
            niiTotal: chNii ?? 0,
            bNii: chBNii ?? 0,
            sNii: chSNii ?? 0,
            rii: chRii ?? 0,
            employee: chEmp ?? undefined,
            shareholder: chSh ?? undefined,
            total: totalSub ?? 0,
            updatedAtIst: subUpdated,
            retailAllotmentOddsNote: riiOdds,
          }
        : null,
      summary: `${displayName} is a ${segment} Indian public issue (${issueSizeCr > 0 ? `₹${issueSizeCr.toFixed(2)} Cr` : 'Book-built issue'}) tracked in real time from InvestorGain and Chittorgarh public market reports.`,
      brlms: leadManager ? [leadManager] : ['Refer RHP'],
      registrarId: 'kfintech',
      financials: [],
      valuation: {
        epsPreIpo: pePost && pePost > 0 ? Number((priceBandHigh / pePost).toFixed(2)) : 0,
        epsPostIpo: pePost && pePost > 0 ? Number((priceBandHigh / pePost).toFixed(2)) : 0,
        pePreIpo: pePost,
        pePostIpo: pePost,
        ronwPercent: 0,
        debtToEquity: 0,
        marketCapCr: 0,
      },
      strengths: [
        `Live GMP & issue metadata synced directly (${updatedLabel || fetchedAtIst}).`,
        hasSub && totalSub !== null
          ? `Observed total subscription: ${totalSub.toFixed(2)}x across reported categories.`
          : `Scheduled window: ${openDate} to ${closeDate}.`,
        maxGmp !== null && maxGmp > 0
          ? `Peak observed grey market quote: ₹${maxGmp}.`
          : 'Monitor live grey market quotes as bidding progresses.',
      ],
      risks: [
        'GMP is unofficial, unregulated, and highly volatile—actual listing price can diverge significantly.',
        'Verify final price band, financials, and registrar details against the official RHP/NSE/BSE filings.',
      ],
      objectives: [
        freshIssueCr > 0
          ? `Fresh capital component: ₹${freshIssueCr.toFixed(2)} Cr.`
          : 'Secondary share sale / Offer for Sale.',
        ofsCr > 0
          ? `Offer for Sale (OFS) component: ₹${ofsCr.toFixed(2)} Cr.`
          : '100% fresh issue proceeds toward company objects per RHP.',
      ],
      documents: {
        drhpUrl: chCompanyHref || igDetailUrl,
        rhpUrl: igDetailUrl,
      },
      isIllustrative: false,
    });
  });

  if (snapshotsChanged) saveSnapshots();

  const sources: SourceLink[] = [
    { url: igUrl, title: 'InvestorGain — Live IPO GMP Tracker' },
    { url: 'https://www.chittorgarh.com/report/ipo-in-india-list-main-board-sme/82/', title: 'Chittorgarh — Mainboard & SME IPO List' },
    { url: 'https://www.chittorgarh.com/report/ipo-subscription-status-live-bidding-data-bse-nse/21/', title: 'Chittorgarh — Live BSE/NSE Subscription' },
  ];

  return {
    ipos,
    sources,
    fetchedAtMs: Date.now(),
    fetchedAtIst,
    todayIstIso,
  };
}

async function getLiveCache(forceRefresh: boolean): Promise<{ data: NormalizedCache; cached: boolean }> {
  const isFresh = liveCache && Date.now() - liveCache.fetchedAtMs < CACHE_TTL_MS;
  if (!forceRefresh && isFresh && liveCache) {
    return { data: liveCache, cached: true };
  }

  if (!inFlightFetch) {
    inFlightFetch = fetchLiveIposFromPublicFeeds()
      .then((result) => {
        liveCache = result;
        return result;
      })
      .finally(() => {
        inFlightFetch = null;
      });
  }

  const data = await inFlightFetch;
  return { data, cached: false };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      source: 'investorgain+chittorgarh-live',
      cacheLoaded: Boolean(liveCache),
      count: liveCache?.ipos.length ?? 0,
      fetchedAtIst: liveCache?.fetchedAtIst ?? null,
    });
  });

  // Real-time live Indian IPO & GMP endpoint
  app.get('/api/live-ipos', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
    try {
      const { data, cached } = await getLiveCache(forceRefresh);
      res.json({
        mode: 'live',
        cached,
        todayIstIso: data.todayIstIso,
        fetchedAtIst: data.fetchedAtIst,
        sources: data.sources,
        ipos: data.ipos,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to fetch live Indian IPO data.';
      res.status(502).json({
        error: message,
        hint: 'Upstream public IPO tracker did not respond. Click Refresh to try again.',
      });
    }
  });

  // Single IPO detail lookup from live cache
  app.get('/api/live-ipos/:slug', async (req: Request, res: Response) => {
    try {
      const { data } = await getLiveCache(false);
      const found = data.ipos.find((item) => item.slug === req.params.slug);
      if (!found) {
        res.status(404).json({ error: 'IPO not found in the current live feed.' });
        return;
      }
      res.json({
        mode: 'live',
        fetchedAtIst: data.fetchedAtIst,
        sources: data.sources,
        ipo: found,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to fetch live IPO details.';
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IPO Desk live server listening on http://localhost:${PORT}`);
  });
}

void startServer();
