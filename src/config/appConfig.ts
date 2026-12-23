import type { RegistrarConfig, RegistrarId } from '@/src/types/ipo';

export function getTodayIstIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const APP_CONFIG = {
  brandName: 'IPO Desk',
  tagline: 'Indian IPO & Grey Market Intelligence',
  defaultTheme: 'dark' as const,
  demoModeLabel: 'Demo Data',
  lastSyncIst: 'Syncing live feed…',
  referenceTodayIso: getTodayIstIso(),
  maxCompareItems: 3,
  storageKeys: {
    theme: 'ipo_desk_theme_v1',
    watchlist: 'ipo_desk_watchlist_v1',
    noticeDismissed: 'ipo_desk_notice_dismissed_v1',
    compare: 'ipo_desk_compare_v1',
  },
  noticeMessage:
    'GMP reflects unofficial, unregulated pre-listing market sentiment and does not guarantee listing gains.',
  footerDisclaimer:
    'IPO Desk is an independent informational dashboard and is not affiliated with SEBI, NSE, BSE, any registrar, or any issuer. Grey Market Premium (GMP) figures are aggregated from publicly available web sources and reflect unofficial, unregulated market sentiment—volatile and subject to rapid change. Always verify pricing, dates, and financial disclosures against official RHP and exchange filings before investing. Never share PAN, demat PINs, or personal banking credentials on third-party dashboards.',
  demoTooltipText:
    'Illustrative sample records are currently shown. Click Refresh Live to fetch current Indian IPO and GMP quotes from live web sources, or configure Supabase via VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
};

export const REGISTRARS: Record<RegistrarId, RegistrarConfig> = {
  kfintech: {
    id: 'kfintech',
    name: 'KFin Technologies Limited (KFinTech)',
    shortName: 'KFinTech',
    portalUrl: 'https://ipostatus.kfintech.com/',
    isOfficialVerified: true,
    note: 'Official public issue allotment portal.',
    supportedLookups: ['PAN', 'Application Number', 'DP / Client ID'],
  },
  'mufg-intime': {
    id: 'mufg-intime',
    name: 'MUFG Intime India (formerly Link Intime)',
    shortName: 'MUFG Intime',
    portalUrl: 'https://in.mpms.mufg.com/Initial_Offer/public-issues.html',
    isOfficialVerified: true,
    note: 'Official MUFG Intime public issue allotment portal.',
    supportedLookups: ['PAN', 'Application Number', 'DP / Client ID', 'Account / IFSC'],
  },
  bigshare: {
    id: 'bigshare',
    name: 'Bigshare Services Pvt. Ltd.',
    shortName: 'Bigshare Services',
    portalUrl: 'https://ipo.bigshareonline.com/ipo_status.html',
    isOfficialVerified: false,
    note: 'Configurable registrar URL — verify before publishing in production.',
    supportedLookups: ['PAN', 'Application Number', 'Beneficiary ID'],
  },
  skyline: {
    id: 'skyline',
    name: 'Skyline Financial Services Pvt. Ltd.',
    shortName: 'Skyline Financial',
    portalUrl: 'https://www.skylinerta.com/ipo.php',
    isOfficialVerified: false,
    note: 'Configurable registrar URL — verify before publishing in production.',
    supportedLookups: ['PAN', 'Application Number', 'DP / Client ID'],
  },
  maashitla: {
    id: 'maashitla',
    name: 'Maashitla Securities Pvt. Ltd.',
    shortName: 'Maashitla',
    portalUrl: 'https://maashitla.com/allotment-status/public-issues',
    isOfficialVerified: false,
    note: 'Configurable registrar URL — verify before publishing in production.',
    supportedLookups: ['PAN', 'Application Number', 'DP / Client ID'],
  },
};

export const REGISTRAR_LIST: RegistrarConfig[] = Object.values(REGISTRARS);
