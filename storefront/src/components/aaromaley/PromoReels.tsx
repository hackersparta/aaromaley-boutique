'use client';

import Link from 'next/link';

/*
 * TEMPORARY: only shown at /?promo=reels, for recording the "website is live" video. Customers never see it.
 * Three founder reels fill the banner edge to edge; the shop's tagline sits quietly on the right panel.
 * Remove after the video is made.
 */
const REELS = [
  { video: '/storage/promo/royal-blue.mp4', cover: '/storage/reels/17990889516095833.jpg', label: 'Royal Blue tissue silk' },
  { video: '/storage/reels/18132607369858526.mp4', cover: '/storage/reels/18132607369858526.jpg', label: 'Black Ajrakh modal silk' },
  { video: '/storage/reels/18022727351738662.mp4', cover: '/storage/reels/18022727351738662.jpg', label: 'Pink and red Kanchi cotton' },
];

export default function PromoReels() {
  return (
    <Link href="/shop" className="pr-banner" aria-label="Wear Elegance. Live Grace. Explore the collection">
      {REELS.map(r => (
        <video key={r.video} src={r.video} poster={r.cover} autoPlay muted loop playsInline preload="auto" aria-label={r.label} />
      ))}
      <span className="pr-overlay">
        <span className="pr-title">Wear Elegance.<br />Live Grace.</span>
        <span className="pr-sub">Sarees by Aaromaley Boutique, now online</span>
        <span className="pr-btn">Explore the collection</span>
      </span>
    </Link>
  );
}
