'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { adsConsented, CONSENT_VERSION, metaPageView, saveConsentVersion, startGA } from '@/lib/track';

/*
 * Microsoft Clarity (heatmaps and session recordings) plus a small cookie notice (which also gates GA4 and the Meta Pixel).
 * Until the visitor taps "OK", Clarity runs without cookies (consent denied); "OK" grants analytics
 * cookies and "No thanks" keeps it cookie-free. Checkout, account, login, tracking and review screens
 * carry data-clarity-mask, so what people type there is never recorded.
 */
const CLARITY_ID = 'zkpdpdfuyy';
const KEY = 'aar_consent'; // 'yes' | 'no'

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] };
declare global { interface Window { clarity?: ClarityFn } }

function consent(granted: boolean) {
  const v = granted ? 'granted' : 'denied';
  window.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: v });
}
function readChoice(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export default function Analytics() {
  const [ask, setAsk] = useState(false);
  const path = usePathname();
  // Meta page view on every page change (only once the visitor has said yes to the current notice).
  useEffect(() => { if (adsConsented()) metaPageView(); }, [path]);

  useEffect(() => {
    if (!window.clarity) {
      const q: ClarityFn = (...args: unknown[]) => { (q.q = q.q || []).push(args); };
      window.clarity = q;
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
      document.head.appendChild(s);
    }
    const c = readChoice();
    consent(c === 'yes');
    if (c === 'yes') startGA();
    // Ask again if they never answered, or said yes before the notice covered Meta.
    let v: string | null = null;
    try { v = localStorage.getItem('aar_consent_v'); } catch { /* blocked */ }
    if (!c || (c === 'yes' && v !== CONSENT_VERSION)) setAsk(true);
  }, []);

  const choose = (yes: boolean) => {
    try { localStorage.setItem(KEY, yes ? 'yes' : 'no'); } catch { /* private mode: ask again next visit */ }
    saveConsentVersion();
    consent(yes);
    if (yes) { startGA(); metaPageView(); }
    setAsk(false);
  };

  if (!ask) return null;
  return (
    <div className="cookie-note" role="region" aria-label="Cookie notice">
      <p className="sm">We use cookies, Google Analytics, Microsoft Clarity and the Meta Pixel to see how the site is used, make it better and measure our Instagram and Facebook ads. We never record what you type at checkout. <Link href="/privacy-policy">Privacy policy</Link></p>
      <div className="cookie-btns">
        <button type="button" className="btn btn-line" onClick={() => choose(false)}>No thanks</button>
        <button type="button" className="btn btn-wine" onClick={() => choose(true)}>OK</button>
      </div>
    </div>
  );
}
