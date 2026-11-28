'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type TouchEvent } from 'react';
import type { Banner } from '@/lib/types';

/*
 * Homepage banner slider. Images come from Admin → Settings → Themes ("Homepage banners - desktop / phone");
 * the offer text is part of each picture. Phones download only the phone image. The admin "Title" is read
 * aloud to screen readers (write the banner's words there). A link like /shop?offer=AAROMALEY10 applies that
 * first-order code after the shopper's first add to bag. A new banner every 5 seconds; it pauses while a
 * finger, mouse or keyboard is on it, and stays still for shoppers who asked for less motion.
 */
const OFFER_KEY = 'aar_offer';
const EVERY = 5000;

const offerOf = (link: string) => {
  try { return new URL(link, 'https://x.invalid').searchParams.get('offer'); } catch { return null; }
};

export default function HeroSlider({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [still, setStill] = useState(false);
  const x0 = useRef<number | null>(null);
  const n = banners.length;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (n < 2 || hold || still) return;
    const t = setTimeout(() => setI(k => (k + 1) % n), EVERY);
    return () => clearTimeout(t);
  }, [i, n, hold, still]);

  const onTouchStart = (e: TouchEvent) => { x0.current = e.touches[0].clientX; setHold(true); };
  const onTouchEnd = (e: TouchEvent) => {
    const dx = x0.current === null ? 0 : e.changedTouches[0].clientX - x0.current;
    if (Math.abs(dx) > 40) setI(k => (k + (dx < 0 ? 1 : -1) + n) % n);
    x0.current = null;
    setHold(false);
  };

  return (
    <div className={`hb ${banners.every(b => b.mobile) ? "has-m" : ""}`} role="region" aria-roledescription="carousel" aria-label="Offers"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onFocusCapture={() => setHold(true)} onBlurCapture={() => setHold(false)}
      onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {banners.map((b, k) => {
        const on = k === i;
        const offer = offerOf(b.link);
        return (
          <Link key={k} href={b.link} className={`hb-slide ${on ? 'on' : ''}`} aria-hidden={!on} tabIndex={on ? 0 : -1}
            onClick={() => { if (offer) { try { localStorage.setItem(OFFER_KEY, offer); } catch { /* storage blocked */ } } }}>
            <picture>
              {b.mobile && <source media="(max-width: 700px)" srcSet={b.mobile} />}
              <img src={b.desktop} alt={b.title || 'Shop the collection'} loading={k === 0 ? 'eager' : 'lazy'} fetchPriority={k === 0 ? 'high' : 'auto'} decoding="async" />
            </picture>
          </Link>
        );
      })}
      {n > 1 && <div className="hb-dots">
        {banners.map((_, k) => (
          <button key={k} type="button" className={k === i ? 'on' : ''} aria-label={`Show banner ${k + 1} of ${n}`} aria-current={k === i}
            onClick={() => setI(k)}><span /></button>
        ))}
      </div>}
    </div>
  );
}

/** After the first add to bag from an offer banner, apply its first-order code once (never over another discount). */
export function takeOffer(): string | null {
  try {
    const code = localStorage.getItem(OFFER_KEY);
    if (code) localStorage.removeItem(OFFER_KEY);
    return code;
  } catch { return null; }
}
