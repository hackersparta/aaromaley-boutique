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

---

## 🅿️ Parked: homepage ideas from the benchmark (madrassarees.com)

We'll go through these one by one.

### H1. "Shop by category" instead of "Shop by occasion"
- Tiles for Sarees, Lehengas, Kurtis, Co-ords and Jewellery, each with a photo.
- To decide: replace the occasion tiles, or keep both?

### H2. "Shop by price"
- Price-band tiles, for example Under ₹999 · ₹1,000–₹2,499 · ₹2,500–₹4,999 · ₹5,000 and above.
- Each tile opens the shop already filtered to that price.
- To decide: which price bands to use.

### H3. Four-box story collections (like the benchmark's "A Symphony of Heritage Weaves")
- Four large photo boxes with a title, for example **Founder's drapes · Above ₹4,999 · Power dressing · Family functions**.
- To decide: the four names, and which products go in each. This could be a Bagisto category or a tag, so you can manage it from the admin.

### H4. Celebrity collection
- A collection page plus a homepage tile, like the benchmark's "Celebrity collection".
- To decide: whether you have real celebrity or influencer photos and permission to use them. We must not use anyone's photo or name without permission.

### H5. Separate main banner for desktop and mobile
- **How:** the banner gets two images: a wide landscape one for computers (about 1920×800) and a tall one for phones (about 1080×1350). The website picks the right one by screen size, so phones don't download the large desktop image.
- You would upload both from the admin, and could change the banner later without me.
- To decide: whether one banner or a slider of several, and whether each banner has its own button and link.

### H6. More ideas from the benchmark, if wanted later
- "Spotlight: style for every day" row.
- "Message from our founder" section with Suja's photo and a few lines.
- Real customer reviews to replace the sample ones (once real orders come in).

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

- **Shiprocket go-live:**
  - Say when, and I'll switch booking on.
  - Check the shipping charge against the box size first: the Shiprocket quote was about ₹150 vs the ₹99 we charge.
- **Real products:** replace the sample products and photos. Suja to confirm the size guide.
- **YouTube** link for the footer.
- **Reels:** add each product's SKU in the Instagram caption (e.g. `AAR-035` or `#AAR035`) so the reel links to the product. `#nosite` hides a reel.
- **Instagram token:** renew before **26 Feb 2027** if Meta asks. An email reminder goes to support@ 14 days before.
- **Security:** change the passwords shared in chat (VPS root, Shiprocket, mailbox, Razorpay secret, Meta app secret).
- **Test data clean-up**, when you say so:
  - test orders #52–#59;
  - test customers;
  - Shiprocket test bookings.

---

## 🅿️ Smaller open items

- Guest order tracking (without logging in).
- Fix the old "Detroit" placeholder address on the stock location in the admin.

---

## ⏳ GitHub (to set up)

- Put all *our* code in a new **private** GitHub repo so every change is a saved commit:
  - storefront;
  - Aaromaley backend package;
  - deploy scripts;
  - nginx config.
- Passwords and keys are **never** put in GitHub.
