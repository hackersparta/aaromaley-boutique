'use client';

import Link from 'next/link';

/*
 * TEMPORARY: only shown at /?promo=reels, for recording the "website is live" video. Customers never see it.
 * Three founder reels play side by side in place of the banner. Remove after the video is made.
 */
const REELS = [
  { video: '/storage/promo/royal-blue.mp4', cover: '/storage/reels/17990889516095833.jpg', label: 'Royal Blue tissue silk' },
  { video: '/storage/reels/18132607369858526.mp4', cover: '/storage/reels/18132607369858526.jpg', label: 'Black Ajrakh modal silk' },
  { video: '/storage/reels/18022727351738662.mp4', cover: '/storage/reels/18022727351738662.jpg', label: 'Pink and red Kanchi cotton' },
];

export default function PromoReels() {
  return (
    <div className="pr-banner">
      <div className="pr-text">
        <p className="pr-kicker">Aaromaley Boutique</p>
        <h2>Our website<br />is live now</h2>
        <p className="pr-sub">Your favourite sarees, now just a click away.</p>
        <Link href="/shop" className="pr-btn">Shop now →</Link>
      </div>
      <div className="pr-reels">
        {REELS.map(r => (
          <div key={r.video} className="pr-reel">
            <video src={r.video} poster={r.cover} autoPlay muted loop playsInline preload="auto" aria-label={r.label} />
          </div>
        ))}
      </div>
    </div>
  );
}
