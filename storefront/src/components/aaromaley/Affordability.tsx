'use client';

import { useEffect } from 'react';
import { RAZORPAY_KEY_ID } from '@/lib/format';

interface AffordabilitySuite { render: () => void }
interface AffordabilityWindow extends Window {
  RazorpayAffordabilitySuite?: new (opts: { key: string; amount: number }) => AffordabilitySuite;
}

const SRC = 'https://cdn.razorpay.com/widgets/affordability/affordability.js';
let loader: Promise<boolean> | null = null;

/** Loads Razorpay's affordability script once; resolves true when the widget class is available. */
function loadScript(): Promise<boolean> {
  const w = window as AffordabilityWindow;
  if (w.RazorpayAffordabilitySuite) return Promise.resolve(true);
  if (loader) return loader;
  loader = new Promise<boolean>(resolve => {
    try {
      const done = () => resolve(!!(window as AffordabilityWindow).RazorpayAffordabilitySuite);
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
      if (existing) { existing.addEventListener('load', done); existing.addEventListener('error', () => resolve(false)); return; }
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.onload = done;
      s.onerror = () => { loader = null; resolve(false); };
      document.head.appendChild(s);
    } catch { loader = null; resolve(false); }
  });
  return loader;
}

/** "EMI from ₹X/month" line from Razorpay. Renders nothing if the script can't load. `amount` is in rupees. */
export default function Affordability({ amount }: { amount: number }) {
  useEffect(() => {
    let live = true;
    loadScript().then(ok => {
      if (!live || !ok) return;
      try {
        const el = document.getElementById('razorpay-affordability-widget');
        if (el) el.innerHTML = '';
        const Suite = (window as AffordabilityWindow).RazorpayAffordabilitySuite;
        if (Suite) new Suite({ key: RAZORPAY_KEY_ID, amount: Math.round(amount * 100) }).render();
      } catch { /* the widget is optional; stay silent */ }
    }).catch(() => { /* ignore */ });
    return () => { live = false; };
  }, [amount]);
  return <div id="razorpay-affordability-widget" className="emi-slot" />;
}
