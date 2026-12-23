export type IpoStatus = 'Open' | 'Upcoming' | 'Closed' | 'Listed';

export type IpoSegment = 'Mainboard' | 'BSE SME' | 'NSE Emerge';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type RegistrarId =
  | 'kfintech'
  | 'mufg-intime'
  | 'bigshare'
  | 'skyline'
  | 'maashitla';

export type ApplicationCategory = 'Retail' | 'sNII' | 'bNII';

export interface GmpHistoryPoint {
  date: string; // ISO YYYY-MM-DD
  label: string; // e.g., "16 Dec"
  gmp: number; // ₹
  rangeLow: number;
  rangeHigh: number;
}

export interface SubscriptionBreakdown {
  qib: number;
  niiTotal: number;
  bNii: number; // Above ₹10 Lakh
  sNii: number; // ₹2–10 Lakh
  rii: number; // Retail Individual Investors
  employee?: number;
  shareholder?: number;
  total: number;
  updatedAtIst: string;
  retailAllotmentOddsNote: string;
}

export interface FinancialRow {
  fiscalYear: string; // e.g., "FY24", "FY25", "FY26"
  revenueCr: number;
  totalAssetsCr: number;
  patCr: number;
  netWorthCr: number;
  reservesCr: number;
}

export interface ValuationSnapshot {
  epsPreIpo: number;
  epsPostIpo: number;
  pePreIpo: number | null;
  pePostIpo: number | null;
  ronwPercent: number;
  debtToEquity: number;
  marketCapCr: number;
}

export interface IpoMilestones {
  openDate: string; // YYYY-MM-DD
  closeDate: string; // YYYY-MM-DD
  allotmentDate: string; // YYYY-MM-DD
  refundDate: string; // YYYY-MM-DD
  dematCreditDate: string; // YYYY-MM-DD
  listingDate: string; // YYYY-MM-DD
}

export interface DocumentLinks {
  drhpUrl?: string;
  rhpUrl?: string;
  anchorSheetUrl?: string;
}

export interface IpoRecord {
  id: string;
  slug: string;
  name: string;
  symbol: string;
  monogram: string;
  accentHue: string; // subtle muted monogram surface tint
  sector: string;
  segment: IpoSegment;
  status: IpoStatus;
  exchanges: ('NSE' | 'BSE')[];

  // Pricing & issue structure
  priceBandLow: number;
  priceBandHigh: number;
  faceValue: number;
  lotSize: number;
  issueSizeCr: number;
  freshIssueCr: number;
  ofsCr: number;

  // Grey market telemetry (null when not verified yet)
  gmp: number | null;
  gmpRangeLow: number | null;
  gmpRangeHigh: number | null;
  confidence: ConfidenceLevel;
  lastCheckedIst: string;
  gmpHistory: GmpHistoryPoint[];

  // Post-listing outcome (populated only when status === 'Listed')
  actualListingPrice?: number;
  listingClosePrice?: number;

  // Key dates
  milestones: IpoMilestones;

  // Demand & fundamentals
  subscription: SubscriptionBreakdown | null;
  summary: string;
  brlms: string[];
  registrarId: RegistrarId;
  financials: FinancialRow[];
  valuation: ValuationSnapshot;
  strengths: string[];
  risks: string[];
  objectives: string[];
  documents: DocumentLinks;
  isIllustrative: boolean;
}

export interface RegistrarConfig {
  id: RegistrarId;
  name: string;
  shortName: string;
  portalUrl: string;
  isOfficialVerified: boolean;
  note: string;
  supportedLookups: string[];
}

export type SortOption =
  | 'highest-gmp'
  | 'closing-soon'
  | 'highest-subscription'
  | 'issue-size'
  | 'latest-listing';

export interface IpoFilterParams {
  search?: string;
  segment?: 'All' | 'Mainboard' | 'SME';
  status?: 'All' | IpoStatus;
  sortBy?: SortOption;
  positiveGmpOnly?: boolean;
  closingTodayOnly?: boolean;
  watchlistedOnly?: boolean;
  watchlistSlugs?: string[];
}

export interface KpiSummary {
  openCount: number;
  openMainboardCount: number;
  openSmeCount: number;
  upcomingThisWeekCount: number;
  highestActiveGmpPercent: number | null;
  highestActiveGmpName: string | null;
  highestActiveGmpSlug: string | null;
  recentlyListedAvgGainPercent: number | null;
  listedCount: number;
}

export interface SourceLink {
  url: string;
  title?: string;
}

export type DataSourceMode = 'live' | 'supabase' | 'demo';

export interface FeedMeta {
  mode: DataSourceMode;
  fetchedAtIst: string | null;
  todayIstIso: string;
  sources: SourceLink[];
  cached: boolean;
  isSyncing: boolean;
  error: string | null;
  errorHint: string | null;
}

