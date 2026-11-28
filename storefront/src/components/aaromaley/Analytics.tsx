'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { startGA } from '@/lib/track';

/*
 * Microsoft Clarity (heatmaps and session recordings) plus a small cookie notice.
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
    if (!c) setAsk(true);
  }, []);

  const choose = (yes: boolean) => {
    try { localStorage.setItem(KEY, yes ? 'yes' : 'no'); } catch { /* private mode: ask again next visit */ }
    consent(yes);
    if (yes) startGA();
    setAsk(false);
  };

  if (!ask) return null;
  return (
    <div className="cookie-note" role="region" aria-label="Cookie notice">
      <p className="sm">We use cookies, Google Analytics and Microsoft Clarity to see how the site is used and make it better. We never record what you type at checkout. <Link href="/privacy-policy">Privacy policy</Link></p>
      <div className="cookie-btns">
        <button type="button" className="btn btn-line" onClick={() => choose(false)}>No thanks</button>
        <button type="button" className="btn btn-wine" onClick={() => choose(true)}>OK</button>
      </div>
    </div>
  );
}
