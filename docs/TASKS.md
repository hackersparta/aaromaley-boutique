# Aaromaley Boutique: task and phase list

We pick one item at a time, agree the details, then build it.
Status: ✅ done · 🔨 in progress · 🅿️ parked (agreed idea, not planned yet) · ⏳ waiting on you

_Last updated: 28 Nov 2026_

---

## ✅ Done

| # | What | Date |
|---|------|------|
| 1 | Domain, HTTPS, admin access | Nov 2026 |
| 2 | Policy pages, contact details, office and dispatch address (Razorpay approval) | Nov 2026 |
| 3 | Real logo in the header, footer, icons, emails and admin. Header logo on the dark arch tile | Nov 2026 |
| 4 | Razorpay live payments | Nov 2026 |
| 5 | Email through support@aaromaleyboutique.com | Nov 2026 |
| 6 | Nightly Google Drive backups | Nov 2026 |
| 7 | Shiprocket: pincode check, tracking and booking. **Booking is switched off until go-live** | Nov 2026 |
| 8 | Phase 1 of the corrections doc: SKU, SAVE badge, "Only N left", "N sold in last 24 hours", "Someone bought" popup, ₹40 COD fee and ₹22 online discount | 27 Nov 2026 |
| 9 | Phase 2 of the corrections doc: Instagram reels ("Watch and buy" row, full-screen player, floating reel on the matching product page). Checked every 4 hours | 28 Nov 2026 |
| 10 | C1 "You may also love" in the bag · C4 "Goes well with" under the buttons · C6 trust row · C11 rotating announcement bar | 28 Nov 2026 |
| 12 | C9 New arrivals under the homepage banner (8 at a time, "Show more") · C3 "View all offers" in the bag with one-tap AAROMALEY10 · C7 Recently viewed on product pages | 28 Nov 2026 |
| 13 | C2 Multi-buy: **Buy 2 save 5% · Buy 3+ save 10%**. Automatic, with a bag progress bar. Never combined with AAROMALEY10, always combined with ₹22 online and free shipping. Bagisto rules #4/#5 (backup /root/cart-rules-backup-*.sql). Old nip.io address removed. Empty coupon Apply uses AAROMALEY10. | 28 Nov 2026 |
| 14 | Guest order tracking on /track (order number + checkout mobile; 8 tries/min; no personal details shown) · C8 Share button on product pages · "Detroit" stock location replaced with the Mugalivakkam dispatch address · page curtain logo centred, 0.6 s | 28 Nov 2026 |
| 15 | C14 "Rate your purchase" email: sent daily at 11:00 IST, 3 days after Shiprocket "delivered" (or 8 days after a hand-shipped order). One-tap stars, review page /review/… with up to 3 photos. Reviews go **live on the product page straight away** (no approval; hide one by setting it to Disapproved in Admin → Customers → Reviews); customer photos show under the review. Daily report counts new reviews. Only orders from 28 Nov 2026, never test emails. | 28 Nov 2026 |
| 16 | Reviews publish straight away (no admin approval). **Bagisto updated 2.4.13 → 2.4.14** (security and bug fixes; no database changes). Tested: pages, reels, pincode check, bag, checkout totals (1 and 3 pieces, online and COD), coupon. Backup: /opt/aaromaley-upgrade/. 2.5 waits until Bagisto's API package supports it. | 28 Nov 2026 |
| 11 | C5 EMI line: built, but **hidden until Razorpay switches on the Affordability Widget** for your account. Card EMI (12 banks) already works at payment. | 28 Nov 2026 |

- **11 Dec 2026: new flat-lay first photos** (owner's Gemini images, green background) set as photo 1 for AAR-S-002, 004, 006, 007, 008, 009, 010, 011, 012. Old photos kept after them. Skipped AAR-S-020 (already had the same image). AAR-S-003 Royal Blue: owner's version was too dark; Claude made a new one in Gemini (owner's Chrome, Nano Banana; send only style example + one real flat-lay, a photo with a person gave error 1211) and uploaded it 11 Dec (backup /root/db-before-royalblue-image-20261211-154251.sql.gz). Batch 2 (11 Dec): owner made flat-lays in Gemini using the prepared folders (Downloads\Aaromaley\First image work, one folder per SKU with style ref + real photos + PROMPT.txt; result saved as new.png) and Claude uploaded them as photo 1 for AAR-S-001, 005, 013, 014, 015, 016, 017, 018, 019 (backup /root/db-before-first-images-batch2-20261211-160026.sql.gz). All 20 sarees now have the green flat-lay first photo. Watch: AAR-S-016 new image is a dustier maroon than the real saree; AAR-S-014 border drawn narrower than real.
- **11 Dec 2026: checkout offers opt-in** — box under mobile/email: "Notify me about updates & offers", **pre-ticked by owner's choice** (told: DPDP says pre-ticked isn't valid consent and it risks WhatsApp spam reports; owner accepted the risk). Revisit before DPDP consent rules take full effect. Ticked → phone and email saved in `aaromaley_subscribers` with source `checkout` + date (proof of consent; DPDP / WhatsApp opt-in). Only message people in that table for offers, and every offer must say how to stop (Reply STOP).
- **11 Dec 2026: close-up 2nd photos** (style = AAR-S-020 photo 2, owner's sample; one shared PROMPT.txt in Downloads\Aaromaley\First image work). Uploaded as photo 2 for AAR-S-002, 003, 007–019 (backup /root/db-before-second-images-20261211-162641.sql.gz). AAR-S-001, 004, 005, 006 added 12 Dec 2026 as photo 2 (owner's Gemini close-ups; backup /root/db-before-second-images-b-20261211-225500.sql.gz). All 19 now have the close-up. AAR-S-020 skipped (already has it). Backup: /root/db-before-first-images-20261211-150620.sql.gz.

---

## ↩️ Bring back when those products arrive (changed 8 Dec 2026 to fit today's saree-only, ₹850–₹1,499 catalogue)
Today's site only shows what we actually sell. When pricier sarees, lehengas, kurtis, co-ords or jewellery are added, restore these:
- **Price bands** (`PRICE_BANDS` in lib/format.ts, header "Shop by price" menu): now Under ₹1,000 / ₹1,299 / ₹1,499. Old: Under ₹2,999 / ₹4,999 / ₹9,999.
- **Homepage "Shop by price" tiles** (Home.tsx `PRICE_TILES`): now Under ₹1,000 · ₹1,001–₹1,299 · ₹1,300 & above. Old: Under ₹2,999 · ₹3,000–₹4,999 · ₹5,000–₹9,999 · ₹10,000 & above. Better: pick bands to fit the price range at that time.
- **Footer "Popular" links** (layout.tsx `POPULAR`): now tissue silk, Banarasi, Narayanpet, silk cotton, Kanchi cotton, under ₹1,000, wedding / festive / everyday sarees. Old: Kanchipuram silk, Banarasi, wedding lehengas, party wear under ₹4,999, sarees under ₹2,999, everyday cotton, festive kurta sets, everyday co-ords, wedding jewellery.
- **Search "Trending" chips**: now Tissue · Bridal · Cotton · Banarasi · Narayanpet. Old: Kanjivaram · Bridal · Cotton · Organza · Jhumkas. Search hint was "Search sarees, lehengas, fabrics…".
- **Wording**: homepage hero line, "Every weave" intro, shop page lines (All, Bridal) and the site description no longer mention lehengas, kurtis, jewellery or Kanchipuram / Varanasi / Chanderi / Kota weavers. Add them back only when true.
- **Bridal band** ✅ 8 Dec 2026: owner confirmed the styling session is real. Buttons: "Book a styling session" (/bridal) + "Shop the bridal edit" (/shop/bridal). The /bridal booking form was a template demo (requests went nowhere, fixed October dates). It now shows the next 7 days and opens WhatsApp to 6380195879 with name, wedding date, slot, number and checklist. Owner confirmed as true: video call session (Meet/WhatsApp, EN/TA/HI/TE), blouse stitching + fall-pico included (10–14 days, one free alteration), private lookbook of 8–12 pieces, insured keepsake-trunk delivery 7 days before the wedding. Lehenga / temple jewellery lines removed from that page.
- **Fabric groups** (lib/format.ts `FABRIC_FAMILIES`): added Tissue silk and Silk cotton, which were missing, so all fabrics show in "Every weave" and the header fabric menu. The weaves grid adapts to the number of groups.
- **Craft section**: now "Chosen by hand" (Suja picks every saree from trusted weavers and suppliers) · "Checked before it ships" · "Easy to order" (free shipping ₹1,499+, COD, dispatch 1–2 working days, 7-day return or exchange). Old: weavers in Kanchipuram/Varanasi/Chanderi paid at the loom, zari/colour-fastness checks, gift-ready packing, 7-day size exchange.
- Kept as true (owner, 8 Dec 2026): **"Blouse stitching on request"** in the trust strip.

---

## 🅿️ Parked: homepage ideas from the benchmark (madrassarees.com)

We'll go through these one by one.

### ✅ H1 + H2 done (29 Nov 2026)
- Right under New arrivals: **Shop by category** photo tiles (Sarees, Lehengas, Kurtis and sets, Co-ords, Jewellery; 5 in a row on desktop, swipeable on phones), then **Shop by price** photo tiles (Under ₹2,999 · ₹3,000–4,999 · ₹5,000–9,999 · ₹10,000 & above, the same bands as the menu). Each tile fades through up to 5 real pieces from its range, one every 3 s, starting at different moments; it pauses on touch or hover. Shop by occasion is kept further down.
- The shop page now also takes a "from" price (?min=), shown as a "From ₹…" chip.

### H1. "Shop by category" instead of "Shop by occasion"
- Tiles for Sarees, Lehengas, Kurtis, Co-ords and Jewellery, each with a photo.
- To decide: replace the occasion tiles, or keep both?

### H2. "Shop by price"
- Price-band tiles, for example Under ₹999 · ₹1,000–₹2,499 · ₹2,500–₹4,999 · ₹5,000 and above.
- Each tile opens the shop already filtered to that price.
- To decide: which price bands to use.

### H3. Four-box story collections (like the benchmark's "A Symphony of Heritage Weaves") ✅ DONE 7 Dec 2026
- Live as "Find your saree" under the trust strip: **Bridal Edit** (/shop/bridal, 5) · **Tissue Silk** (fabric filter, 6) · **Cotton Classics** (Narayanpet + Silk + Kanchi cotton, 8) · **Under ₹1,000** (max=1000, 7). They fill automatically from product data (bridal category, fabric, price); photos are real pieces. Added /shop/bridal as a shop page.
- Four large photo boxes with a title, for example **Founder's drapes · Above ₹4,999 · Power dressing · Family functions**.
- To decide: the four names, and which products go in each. This could be a Bagisto category or a tag, so you can manage it from the admin.

### H4. Celebrity collection
- A collection page plus a homepage tile, like the benchmark's "Celebrity collection".
- To decide: whether you have real celebrity or influencer photos and permission to use them. We must not use anyone's photo or name without permission.

### H5. Separate main banner for desktop and mobile — 🔨 slider built 28 Nov 2026, ⏳ waiting for your images
- 10 Dec 2026: **desktop banners replaced** with the owner's new art (Winter Sale up to 30% off; Buy 2 get 5% / Buy 3+ get 10%), 1600×677 → WebP, same shape as before so nothing is trimmed. Phone banners unchanged. Both offers match live cart rules ("Buy 2, save 5%", "Buy 3 or more, save 10%"). Backup: /root/db-before-desktop-banners-20261210152240.sql.gz; old files kept in sections/14/.
- Built and tested with stand-in images: 2 banners, a new one every 5 s (pauses on touch/hover; still for reduced motion), dots, swipe. Phones load only the phone image.
- Decided: **text inside the image** (not written by the site). Banner 1 = Launch sale, 10% off your first order (no coupon code on it), small line "Wear elegance. Live grace."; banner 2 = New festive collection → /shop.
- Sizes: desktop **1920×735**, phone **1080×1350**. Banner 1 links to /shop?offer=AAROMALEY10, which applies the code after the first add to bag.
- Stored in two Bagisto image-carousel sections ("Homepage banners - desktop/phone"); the old hero shows until they're published. Preview drafts at /?preview=banners.
- **29 Nov 2026: banner 1 (Launch sale, desktop) is live**, third version (Gemini, 2000×848) cropped to 1920×735 (67 KB), leaving out Gemini's corner sparkle. An admin upload failed silently because the banner folder was root-owned; fixed, and admin uploads now work. In the admin: Appearance → Themes → Customize → "Homepage banners - desktop (1920x735)" / "- phone (1080x1350)" → image, title (read aloud by screen readers), link → Publish. Tested: tapping it and adding a ₹1,499 piece took ₹149.90 off automatically. Phones show the wide banner until a phone image exists.
- **Banner 1 phone is live (29 Nov 2026):** 1611×2000 cropped to 1080×1350 (67 KB), leaving out Gemini's sparkle. The banner runs full screen width on desktop and phone.
- **29 Nov 2026: Winter Sale banner (3 women) is live as banner 1** (→ /shop for now), and New festive collection is banner 2. At your request, banners are **never trimmed**: the desktop slot is now 21:9 (1920×~820) and pictures are shown whole (object-fit contain), so the Gemini sparkle stays. Discounts and the Sale page come when real products and prices are in.
- 🅿️ **Next banners (agreed 29 Nov 2026):**
  - Banner 1: **Winter Sale, up to 30% off** ("10–30% off on selected sarees"), no end date, emerald and gold.
  - Banner 2: **Buy 2 get 5% off · Buy 3+ get 10% off**.
  - ✅ **7 Dec 2026, discounts done (your decision):** no Sale page. Selling prices stay as you gave them; the struck-out MRP now gives a % off by price: under ₹900 → 10% (₹850, MRP ₹944), ₹900–999 → 15% (₹999, MRP ₹1,175), ₹1,000–1,199 → 20% (₹1,050 → MRP ₹1,313; ₹1,099 → MRP ₹1,374), ₹1,200+ → 30% (₹1,499, MRP ₹2,141). Banner 1 keeps linking to /shop. New uploads use the same tiers. Backup: /root/db-before-mrp-tiers-20261207-174022.sql.gz.
  - AAROMALEY10 stays and works on every item, sale items included. Multi-buy also works on sale items.
- ✅ **Banner 2 (New festive collection → /shop) live, 29 Nov 2026:** desktop 1914×822 → 1920×735 (118 KB), phone 1122×1402 → 1080×1350 (140 KB). Both banners now rotate every 5 s. H5 done. Put them in the project folder; I crop, compress and publish them. Admin self-upload still to be checked while you're signed in to Admin → Appearance → Themes.
- ✅ **11 Dec 2026: phone banner 1 (Winter Sale) replaced** with the founder version (owner's Gemini poster, 1122×1402, not trimmed) → banner1-phone-20261211232612.webp; old file kept. Backup /root/db-before-phone-banner1-20261211175537.sql.gz. Phone banner 2 (Buy 2/Buy 3) also replaced 11 Dec (owner's Gemini image, text on top / three women below, 1122×1393) → banner2-phone-20261211233405.webp; backup /root/db-before-phone-banner2-20261211180403.sql.gz.
- 🔨 **11 Dec 2026: "website is live" promo video (TEMPORARY code, remove after):** hidden link /?promo=reels shows 3 founder reels (Royal Blue, Black Ajrakh, Pink-Red Kanchi) in place of the banner; customers never see it. Files: components/aaromaley/PromoReels.tsx, 3 lines in Home.tsx, `.pr-*` CSS at end of globals.css, folder storage/app/public/promo. Royal Blue video not given by Instagram (licensed music) → owner to send MP4 → /storage/promo/royal-blue.mp4. Then owner screen-records, Claude makes the 9:16 video like the reference, then remove all of the above.
- **How:** the banner gets two images: a wide landscape one for computers (about 1920×800) and a tall one for phones (about 1080×1350). The website picks the right one by screen size, so phones don't download the large desktop image.
- You would upload both from the admin, and could change the banner later without me.
- To decide: whether one banner or a slider of several, and whether each banner has its own button and link.

### H6. More ideas from the benchmark, if wanted later
- "Spotlight: style for every day" row.
- ✅ **"Message from our founder" live (7 Dec 2026):** homepage section after "From the loom to your wardrobe": Suja's photo (lavender cotton saree, public/brand/founder-suja.jpg, 4:5, 252 KB) and a drafted note "Every saree, chosen by hand", signed Suja, Founder. ⏳ Suja to approve or change the words (they're in Home.tsx).
- Real customer reviews to replace the sample ones (once real orders come in).

---

## 🅿️ Conversion ideas from the benchmark (full comparison, 28 Nov 2026)

These follow the order of the shopper's journey. ⭐ = biggest likely effect on sales.

### Bag (cart)
- **C1 ⭐ "You may also love" in the bag:** 2–4 matching pieces, each with a one-tap **+ Add**.
- **C2 ⭐ Buy-more-save-more bar:** for example 2 pieces −5%, 3 pieces −10%, shown as a progress bar in the bag. This is a real discount rule in Bagisto. To decide: the % and whether it stacks with AAROMALEY10.
- **C3 "View all offers"** in the bag: lists the live coupons (AAROMALEY10, ₹22 online discount).
- **C-exit Honest "leaving?" popup (owner said add, 12 Dec 2026; not built yet, build only on go):** competitor mfwonline shows "Items are selling fast… almost out of stock" to everyone who presses back. That is false urgency, banned under the CCPA Dark Patterns Guidelines 2023, so we won't copy it. Our version: show only when a bag item really has 1–2 pieces left (live stock), e.g. "Wait, this saree is the only piece left 🌸 Your bag is saved…" with [Complete my order] [Leave]. Once per visit, easy to close, no back-button trapping. If stock isn't low, show a WhatsApp help line instead.
- **C-wa WhatsApp sign-ups (owner said park, 13 Dec 2026):** the footer/checkout box only saves numbers to aaromaley_subscribers (listed in the daily report email); nothing adds them to WhatsApp. Ideas: after sign-up show a "Follow us on WhatsApp" button with the shop's WhatsApp Channel link (needs the link from owner); an admin page/CSV of WhatsApp sign-ups for a broadcast list; later, paid WhatsApp Business API (Interakt/Wati/AiSensy) for automatic welcome/offers. Owner's own test number +91…8886 is still in the list.

### Product page
- **C4 ⭐ "Goes well with":** 2 pieces with + Add, placed right under Add to bag. Today "Pairs well with" sits at the very bottom of the page.
- **C5 ⭐ EMI / pay-later line under the price,** e.g. "or ₹500/month". Uses Razorpay's free Affordability widget, which shows real EMI and pay-later options from Razorpay.
- **C6 Trust row next to the buttons:** Free shipping above ₹1,499 · Cash on delivery · 7-day exchange · Secure payment.
- **C7 "Recently viewed"** row at the bottom of the product page, kept in the browser.
- **C8 "Share" button** for WhatsApp and copy link.

### Homepage
Ideas H1–H6 above, plus:
- **C9 ⭐ "New arrivals" grid right under the banner,** with a SHOW MORE button. Products should be the first thing shoppers see.
- **C10 Two large "spotlight" photo tiles,** e.g. Celebrity collection / Reception ready. These need real photos.
- ✅ **C11 Rotating announcement bar (live since 28 Nov 2026, row 10):** six messages, a new one every 4.5 seconds; it pauses on hover. Each was checked against the live cart rules: free shipping above ₹1,499 · COD across India · 7-day size exchange · AAROMALEY10 · ₹22 off online · Buy 2 save 5% / Buy 3+ save 10%. To change a message, edit MESSAGES in Shell.tsx.
- **C12 Review count on the homepage,** e.g. "from N reviews". Only once real reviews exist (see C14).

### Category / shop pages
- **Reels rule (agreed 28 Nov 2026):** every Instagram video shows in the homepage row with no tag needed. A product page shows a reel only when its caption has that exact product's SKU (e.g. AAR-035). Linking stays in the caption, not the admin panel. `#nosite` keeps a video off the site. The homepage row shows every reel on the server; the server keeps the newest **100** videos (about 10 MB each, INSTAGRAM_KEEP_REELS), and the sync reads Instagram page by page until it has 100. Older ones drop off automatically.
- ✅ **C13 Reels strip at the top of each category page (done 29 Nov 2026):** a "Watch and buy" row under the shop banner on /shop and every category page; reels of that category's pieces come first.
- ✅ **Reel inside the product photos (done 29 Nov 2026):** when a reel's caption has the product's SKU, it's the last slide of the product gallery ("▶ Watch the reel" label, plays silently on screen, tap for full screen with sound). The floating corner reel stays. Not seen live yet: no reel has a SKU in its caption (the AAR-035 reel hadn't reached Instagram's feed on 29 Nov).

### After the order
- **C14 ⭐ Automatic review request:** an email a few days after Shiprocket marks the order delivered, with a link to rate the piece, plus photo upload. This builds real reviews to replace the samples.
- **C15 Reward points / cashback** on every purchase, to bring customers back. A bigger build; later.

### Checkout
- **C16 One-click checkout,** where returning shoppers' addresses fill in by phone number: e.g. Razorpay Magic Checkout (the benchmark uses GoKwik). It costs an extra fee per order, so compare prices first.

### Content, when real products are added
- **C17 Product names like theirs:** colour first, then the collection name, then the fabric, then the occasion, e.g. "Ivory Gold – Sri Lakshmi – Semi Silk Saree | Wedding Wear". This works for search and for scanning.
- **C18 Named collections in the menu** (like their "Kumudavalli – Pure Kanjivaram") and "Wholesale / bulk orders on WhatsApp" on product pages.

### ❌ Not copying (against India's 2023 dark-pattern rules, or bad for us)
- The cart countdown "Hurry! Before out of stock 6m". It's a fake timer.
- Their "N sold in last N hours", which changes on every reload. Ours uses real sales only.
- "Pre-booking" without a real delivery date.
- Very long, heavy pages (about 9,700 px with many add-on apps), which slow phones down.

---

## 🅿️ Tracking, Google and listings (agreed 28 Nov 2026)

Today the site has no tracking at all. Product pages already tell Google the name, price, SKU and stock.
Suggested order: T1 → T2 → T3 → T5 + T6 + T11 together. Start T4 early (Google's verification takes days).
**Decision 28 Nov 2026: T3 and T4 go last.** Do them only once the site has real products, real photos and real reviews, so Google doesn't suspend the accounts. Before applying, check against Google's rules: contact details, return/shipping policies and the business address must match everywhere, and there must be no sample products or reviews.

### ⭐ Must-haves
- ✅ **T1 Microsoft Clarity (done 28 Nov 2026):** project zkpdpdfuyy is live on every page. Checkout, sign-in, account, tracking, order-success and review screens are masked. With it, part of **T11**: a cookie notice (OK / No thanks; Clarity stays cookie-free until OK) and a privacy policy section "Cookies and site analytics".
- ✅ **T2 Google Search Console (verified 28 Nov 2026):** Domain property aaromaleyboutique.com, verified by a DNS TXT record in Hostinger (keep that record). Sitemap: 50 pages, all load. Sitemap submitted (Googlebot fetched it 28 Nov, 12:16 UTC). Canonical tags added to every public page (home, shop, categories, products, policies, bridal, track), so links with ?utm_… or search filters count as the clean page.
- **T3 Google Merchant Center (free product listings):** products in Google Shopping and image results. I build an automatic product feed and add shipping and return details to each product. ⏳ Needed from you: a Merchant Center account and business details.
- **T4 Google Business Profile:** Google Maps listing with phone, photos and Google reviews. ⏳ Needed from you: create it at business.google.com and complete Google's address verification.
- ✅ **T5 Google Analytics 4 with sales tracking (done 28 Nov 2026):** G-2Y88PZ91NP. It loads only after the visitor taps OK on the cookie notice, with ad storage denied. Events: page_view, view_item, add_to_cart, begin_checkout and purchase (order number, value, tax, shipping, coupon, items; sent once per order, for COD and Razorpay). The first four were checked live; purchase shows up with the first real order. The privacy policy now names Google Analytics. Search Console is linked to GA4 (28 Nov).
- 🅿️ **T6 Star ratings in Google results — parked until real reviews come in:** all 128 current reviews are sample reviews. Google's rules and India's online-review standard (IS 19000:2022) don't allow those in star ratings. When built, count only reviews from real customers.

### When ads or social selling start
- ✅ **T7 Meta Pixel + Conversions API:** **Conversions API live 7 Dec 2026:** the thank-you page (after cookie consent) asks our server to send Meta a copy of the Purchase, with value and SKUs read from the order and the same event ID as the pixel, so Meta counts it once. At most once per real order from the last 2 days; only IP, browser and Meta's own cookies are shared (no name/email/phone). Token stored only in the server .env (META_CAPI_TOKEN); token checked with a test event (accepted). First real Purchase shows with the first real order. **Domain verification (7 Dec 2026):** the facebook-domain-verification meta tag is in every page's head (app/layout.tsx); keep it. ✅ Verified in Meta on 7 Dec 2026. for Instagram and Facebook ads. ✅ **Pixel live 7 Dec 2026** (ID 1486259236780622): loads only after "OK" on the cookie notice (notice re-asked once for people who said OK before Meta was added; "No thanks" = never loads). Events: PageView on every page, ViewContent, AddToCart, InitiateCheckout, Purchase (value in ₹, SKUs as content_ids, order number as event ID). Automatic advanced matching left OFF. Cookie notice and privacy policy name Meta. ⏳ Conversions API (server copy of Purchase): needs an access token from Events Manager → Settings → Conversions API.
- **T8 Instagram / Facebook Shop:** tag products in reels and posts. ✅ Meta product feed built 7 Dec 2026: https://aaromaleyboutique.com/api/aaromaley/meta-feed.csv (all 20 products, id = SKU, MRP + sale price, JPEG photos, refreshed hourly). ✅ Catalogue "Aaromaley_Boutique_Products" created 7 Dec 2026 with this feed (daily, INR), linked to pixel 1486259236780622; Meta fetched the feed and photos fine. All 20 products Eligible. ❌ Instagram/Facebook Shop + product tagging: Meta says "Shops isn't available in your country" (India), checked 7 Dec 2026, so tagging isn't possible. The catalogue is still used for catalogue ads (Advantage+ / retargeting) when the owner wants to run ads. Recheck Shops availability now and then.
- ✅ **T9 Uptime alert (done 28 Nov 2026):** UptimeRobot checks every 5 minutes: home, /admin (→ /admin/login), /login and /search (→ /shop); all return 200.
- ✅ **T10 Bing Webmaster Tools (done 28 Nov 2026):** imported from Search Console. You still need to submit the sitemap there (Sitemaps → https://aaromaleyboutique.com/sitemap.xml).
- **T11 Cookie and tracking notice, plus a privacy policy update:** expected under the DPDP Act 2023 once trackers are added. Do it together with T1/T5/T7.
- **T12 WhatsApp order updates (WhatsApp Business API):** "shipped" and "delivered" messages. Paid per message; later.

---

## 🅿️ Phase 3: virtual try-on

- **How it works:** OpenRouter AI, with email OTP sign-in and a consent step.
- **Daily limits:** 3 per day for new customers and 8 per day for existing ones. "Existing" means a paid online order or a delivered order. There's also a shop-wide daily cap.
- ⏳ **Needed from you:**
  - an OpenRouter key with a spend limit;
  - a daily ₹ cap;
  - real product photos.
- We do a quality test first, before building anything.

---

## ⏳ Waiting on you / to do at go-live

- **EMI line (C5):**
  - Ask Razorpay to enable the **Affordability Widget**: Dashboard → Affordability Widget, or support. The line then shows by itself.
  - Optional: enable **Cardless EMI / Pay Later** in Dashboard → Payment methods. All of them are off today.
  - **28 Nov 2026:** you enabled these in the dashboard, but Razorpay's API still reports them as off. **Support ticket raised.** When they reply, re-check with me; no code change is needed.

- ✅ **Shiprocket go-live (12 Dec 2026, owner said "no manual booking"):** SHIPROCKET_BOOKING=true and SHIPROCKET_AUTO_PICKUP=true (.env.production backed up first; app/queue/scheduler restarted because the .env file is bind-mounted). Admin → order → Ship → leave Carrier Name empty, Source = Aaromaley dispatch – Mugalivakkam → Create Shipment books the courier (max ₹250), gets the AWB + label and requests pickup. Wallet ₹1,000 at go-live. COD cash: courier → Shiprocket → bank account saved in Shiprocket; the order auto-invoices and completes on "delivered". ⏳ Still open: check the bank account is saved and verified in Shiprocket (needed for COD remittance); the first real booking is untested end to end (do it together); shipping charge vs box size (quote ~₹150 vs ₹99/₹139 charged).
- ✅ **Order-handling guide for Suja (12 Dec 2026):** Downloads\Aaromaley\Aaromaley - How to handle an order (guide).pdf, 8 pages, real admin screenshots with numbered red highlights (test order #65). Rebuild: /opt/aaromaley/guide-work (guide.html + make.mjs, Playwright image mcr.microsoft.com/playwright:v1.49.1-jammy; needs a fresh temporary admin session cookie). Owner says all current orders (#52–#65, incl. #63 "Arun S") are tests.
- ✅ **Test data cleared for go-live (13 Dec 2026):** all 65 test orders (#1–#65) with their invoices, shipment, refunds, payments and comments; all 25 test customer accounts; addresses, old carts, admin notifications, 2 test courier bookings, 1 test review request, 3 failed jobs. Coupon/free-shipping use counts reset to 0. **Kept on the owner's instruction: the 80 sample reviews** (note: they are not real customer reviews, so T6 Google stars stay parked). Kept the 1 WhatsApp subscriber (+91…8886, 12 Dec) as it may be the owner. **First real order will be #1001** (Aaromaley\\Core\\Support\\OrderNumber via core_config order_number_generator, orders AUTO_INCREMENT 1001). Backup: /root/db-before-live-cleanup-20261213-162230.sql.gz. Shiprocket panel test orders, if any, are the owner's to cancel.
- ✅ **Admin branding (13 Dec 2026):** "Powered by Bagisto… Webkul" removed from the admin footer and the sign-in / forgot / reset pages (wording override in packages/Aaromaley/Core/src/Resources/lang/vendor/admin/en/app.php; footer now reads "Aaromaley Boutique · Admin"). New brand-green admin sign-in page with the gold logo (Resources/views/admin/users/sessions/create.blade.php), registered in CoreServiceProvider (prependNamespace admin + translation path). Forgot/reset password pages keep Bagisto's plain look.
- ✅ **Old test address shut (13 Dec 2026):** https://aaromaley.187.127.160.214.nip.io still showed the shop because the aaromaleyboutique.com HTTPS block was nginx's fallback for any name. Added `if ($host !~* ^(www\.)?aaromaleyboutique\.com$) { return 444; }` to /etc/nginx/sites-available/aaromaleyboutique.com (backup /root/nginx-aaromaleyboutique.com.bak-…). Now the test address and the bare IP get no page; the live domain is unchanged. Meta lists it under the pixel's websites until its old events age out (28 days). Owner can add an allow list (Events Manager → dataset → Settings → Traffic permissions).
- ✅ **Order email tracking link (29 Nov 2026):** every order confirmation email has a "Track your order" button, and the order number is a link. It opens /track/<order>-<code>: a secure link that never expires, showing status, items and courier tracking only (no address or phone). Order number + mobile on /track stays as a backup. The email greets the customer by the billing name (it said "Dear ," for guest orders), and the contact address is support@aaromaleyboutique.com (was hello@aaromaley.local).
- ✅ **Invoice and email names (29 Nov 2026):** the invoice PDF is redesigned with the Aaromaley logo, business details, Billed to / Shipped to, an items table with SKU, totals and "includes GST". The Bagisto logo is gone. Orders now save the customer's name, so no email says "Dear ," (existing orders backfilled). ⏳ If you have a GSTIN, send it and it will print on every invoice (server setting AAROMALEY_GSTIN).
- **Real products (started 29 Nov 2026):** AAR-S-001 Emerald Royale (tissue silk) and AAR-S-002 Royal Red Tissue Silk are live (₹850, MRP ₹1,133 = 25% off, stock 15 each, 6 photos each). They replaced the samples AAR-001/002. **29 Nov: 7 more are live:** AAR-S-003 Royal Blue, 004 Bronze Brown, 005 Pink, 006 Black (tissue silk, ₹850/MRP ₹1,133), 007 Sage Green and 008 Sage Yellow Bridal Stone Work (₹1,499/MRP ₹1,999, free shipping, also on the Bridal page), and 012 Coffee Brown Katan Banarasi (₹999/MRP ₹1,332). Stock 15 each (assumed). **30 Nov: 6 more are live:** AAR-S-009 Dusty Rose Pink, 010 Soft Dusty Lavender and 011 Soft Ice Blue Bridal Stone Work (₹1,499/MRP ₹1,999, free shipping, also on Bridal), and 013 Rich Brown, 014 Deep Navy Blue and 015 Rich Wine Magenta Narayanpet Cotton (₹1,099/MRP ₹1,465). **15 real sarees in total**, stock 15 each (assumed). **5 Dec: 5 more are live:** AAR-S-016 Royal Maroon, 017 Royal Rani Pink, 018 Deep Bottle Green and 019 Royal Violet Silk Cotton (₹1,050/MRP ₹1,400; under ₹1,499, so ₹99 delivery applies under the shop rule, even though the notes say free shipping), and 020 Royal Heritage 120 Count Kanchi Cotton (₹1,499/MRP ₹1,999, ships free). **20 real sarees in total**, stock 15 each (assumed). SKU format AAR-S-### for sarees, AAR-C-### for chudidhars. Saree pages no longer mention a blouse unless the description does. Next: replace the remaining sample products and photos.
- ✅ **Sample catalogue removed (29 Nov 2026):** all 34 sample products (AAR-003 to AAR-036) and their 121 sample reviews are deleted. The 9 real sarees (AAR-S-…) remain. The homepage "Customer words" sample quotes are gone (they come back with real reviews). The seed catalogue is emptied so samples can't come back. Backups: /root/db-before-delete-samples-20261129-151126.sql.gz and product-images-…tgz. Still left: test orders #52–#62 and test customers (delete when you say), and the Instagram reel "Black meets Ajrakh" still has AAR-035 in its caption (that sample is gone; change it to a real AAR-S code). Suja to confirm the size guide.
- **YouTube** link for the footer.
- **Reels:** add each product's SKU in the Instagram caption (e.g. `AAR-035` or `#AAR035`) so the reel links to the product. `#nosite` hides a reel.
- **Instagram token:** renew before **26 Feb 2027** if Meta asks. An email reminder goes to support@ 14 days before.
- **Security:** change the passwords shared in chat (VPS root, Shiprocket, mailbox, Razorpay secret, Meta app secret).
- ✅ **Owner's WhatsApp number removed from subscribers (13 Dec 2026):** the subscriber list is now empty, ready for real sign-ups. Backup: /root/db-subscribers-before-delete-20261213-201345.sql.gz.
- ✅ **www redirect (13 Dec 2026):** www.aaromaleyboutique.com (http and https) now 301-redirects to https://aaromaleyboutique.com, keeping the path, in /etc/nginx/sites-available/aaromaleyboutique.com (backup /root/nginx-aaromaleyboutique.com.bak-…).
- ⏳ **Shiprocket panel test orders:** cancel any left there (owner).
- ✅ **Product page: return line + delivery check under the price (18 Dec 2026, Arun's list):** new line under "Price includes GST": "Return or exchange within 7 days of delivery (unused, with original tags). Return policy" (link to /refund-policy; wording taken from that page). The pincode check moved up to sit right after the price block (EMI widget stays with the price). Side effect: on a 1280×800 laptop "Add to bag" now starts just below the fold. Commit 3a0aa8e.
- ✅ **Homepage banner 1 → founder note (18 Dec 2026):** replaced the Winter sale banner with "A note from our founder – Every saree, chosen by hand" (desktop 1774×887, phone 1122×1402, WebP, not cropped; link /shop). Owner chose to publish the desktop image as is: it is 2:1, so cream side bars show on desktop (box is 1920×820). ⏳ Optional: a 1920×820 desktop version would fill the box. Banner 2 unchanged. Backup: /root/db-banners-before-founder-20261218-075143.sql.gz. Note: the admin label "desktop (1920x735)" doesn't match the 1920×820 box; "phone (1080x1350)" is fine.
- ✅ **Product page: name above the photo on phones (18 Dec 2026, Arun's suggestion):** the name block (fabric, name, SKU, rating) now comes first on phones; desktop layout unchanged (CSS puts it back at the top of the right column). Files: storefront Product.tsx + globals.css, commit ffdf25c.
- ✅ **7 more Kanchi cotton sarees live (18 Dec 2026)**, from the owner's Drive folder: AAR-S-021 Royal Blue & Teal Green, 022 Royal Navy Blue (no count given, so "120 count" not claimed), 023 Classic Black & Antique Gold Zari, 024 Classic Black – Red, Green & Gold Zari Border, 025 Dusted Lavender, 026 Rich Brown, 027 Deep Navy Blue (product ids 62–68). All ₹1,499 (MRP ₹2,141, 30% tier), free shipping, stock 15 each (assumed), fabric "Kanchi cotton", 4–5 photos each (JPG q93, max 1122 wide). Text only from the owner's notes (emojis removed, no blouse wording). Social Posts auto-queued them one a day at 19:00, 18–24 Dec. Backup: /root/db-before-AAR-S-021-027-20261218-052910.sql.gz. **28 real sarees in total.**
- ✅ **Social Posts module (built 14 Dec 2026; owner tested and confirmed: 6 sarees posted to Instagram + Facebook the same evening, AAR-S-028, 003, 002, 006, 001, 005, no errors; owner set the daily limit to 10):** Admin sidebar → Social Posts. Posts a product's photos (default 1 and 2, as a swipe post) with a ready-made caption to Instagram and the Facebook Page, using the existing Page token (it already has instagram_content_publish + pages_manage_posts).
  - **Products tab:** every saree with status (never posted / queued / posted with links / has a reel / out of stock); Preview & post opens photos (choose up to 10), an editable caption with character and hashtag count, Instagram/Facebook ticks, and **Post now**, **Add to queue** (next free slot) or **Schedule** (pick a time). "Queue all not posted" and "Check Instagram for earlier posts" buttons.
  - **Queue tab:** waiting posts with ↑ ↓ reorder, edit (caption, time, photos, platforms), Post now, Remove. **Pause / Resume** button at the top.
  - **History tab:** every post with Instagram/Facebook links, likes and comments (refreshed 08:30 daily), errors in plain words, Retry (only redoes the platform that failed).
  - **Settings tab:** posting days and times (default daily 19:00 IST), most posts per day (default 1, counts Post now too; Instagram's own 100/24 h is checked as well), platforms, photos per post, no-repeat days (60), auto-queue new products (on, from 14 Dec 20:13), skip out of stock (on), caption template with fill-ins, return wording, hashtags (#AaromaleyBoutique #SareeLove #SareesOfInstagram #ChennaiSarees + one fabric tag + #BridalSaree for bridal).
  - Caption: short description, "Perfect for…" from the description, price line (₹ price, MRP, "Free shipping" or "Free shipping above ₹1,499", 7-day return or exchange), Code, shop link, hashtags. Untouched captions are rebuilt with the live price at posting time; edited ones get only the prices refreshed.
  - Photos go out as JPEG copies padded (never cropped) to 4:5 with the photo's own edge pixels (storage/app/public/social/), because Instagram refuses WebP and photos taller than 4:5 (ours are 3:4).
  - Runs every 5 minutes (`aaromaley:social-posts`; `--dry`, `--import`, `--stats`). Failures alert by Telegram/email; daily report has an "Instagram/Facebook posts" line.
  - Earlier Instagram posts found: AAR-S-020 photo post (11 Dec) + reels for AAR-S-020, 003, 012, 028.
  - Code: packages/Aaromaley/Core/src (Support/Social*.php, Console/SocialPosts.php, Http/Controllers/Admin/SocialPostController.php, Routes/admin.php, Config/menu.php + acl.php, Resources/views/admin/social/index.blade.php, migration 2026_12_14_000001). Backup before install: /root/db-before-social-posts-20261214-144152.sql.gz.

---

## 🅿️ Smaller open items

- (none right now)
- ✅ **Done 7 Dec 2026: Product photo gallery with thumbnails** (was parked 29 Nov 2026, like the Madras Sarees reference): one big photo (4:5, uncut) with a row of small thumbnails below, ‹ › arrows when they don't fit, a gold outline on the current one, and the reel as the last thumbnail with ▶. Phone: tap a thumbnail or swipe the big photo, kept in step. Computer: replaces today's stacked column; click thumbnails, arrows or keyboard. Price and Add to bag stay beside the photo.

---

## ⏳ GitHub (to set up)

- Put all *our* code in a new **private** GitHub repo so every change is a saved commit:
  - storefront;
  - Aaromaley backend package;
  - deploy scripts;
  - nginx config.
- Passwords and keys are **never** put in GitHub.
