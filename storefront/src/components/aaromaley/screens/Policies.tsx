'use client';

import type { ReactNode } from 'react';
import { Go } from '../brand';
import { Crumbs } from '../layout';

/* Business details shown on the policy and contact pages. Change them here in one place. */
export const BIZ = {
  brand: 'Aaromaley Boutique',
  owner: 'T M Suja',
  city: 'Chennai, Tamil Nadu, India',
  address: 'No. 3/85, Valluvar Salai, Ramapuram, Chennai – 600089, Tamil Nadu', // office
  dispatch: 'No. 17, Kurunji Nagar, Roja Street, Mugalivakkam, Kanchipuram – 600116, Tamil Nadu', // parcels leave from here; returns come back here
  phone: '+91 6380 195879',
  phoneHref: 'tel:+916380195879',
  email: 'support@aaromaleyboutique.com',
  wa: 'https://wa.me/916380195879',
  hours: 'Monday to Saturday, 10 AM to 7 PM IST',
  updated: '27 November 2026',
};

function Page({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="screen" data-screen="policy"><div className="wrap" style={{ paddingBottom: 80 }}>
      <Crumbs items={[['Home', 'home'], [title]]} />
      <div style={{ maxWidth: 760, paddingTop: 18 }}>
        <h1 className="h1">{title}</h1>
        <p className="muted sm" style={{ marginTop: 6 }}>Last updated {BIZ.updated}</p>
        {intro && <p style={{ marginTop: 18 }}>{intro}</p>}
        <div className="policy" style={{ display: 'grid', gap: 22, marginTop: 26, lineHeight: 1.7 }}>{children}</div>
      </div>
    </div></section>
  );
}

function S({ h, children }: { h: string; children: ReactNode }) {
  return <div><h2 className="h3" style={{ marginBottom: 8 }}>{h}</h2>{children}</div>;
}

const Contact = () => (
  <p>Call or WhatsApp <a href={BIZ.phoneHref}><b>{BIZ.phone}</b></a> ({BIZ.hours}), or email <a href={`mailto:${BIZ.email}`}><b>{BIZ.email}</b></a>.</p>
);

export function ContactUs() {
  return (
    <Page title="Contact us" intro={`${BIZ.brand} is owned and run by ${BIZ.owner}, ${BIZ.city}. We’re happy to help with orders, sizing, blouse stitching, returns or anything else.`}>
      <div className="card" style={{ maxWidth: 560 }}>
        <p><b>Phone and WhatsApp</b><br /><a href={BIZ.phoneHref}>{BIZ.phone}</a> · <a href={BIZ.wa} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></p>
        <p><b>Email</b><br /><a href={`mailto:${BIZ.email}`}>{BIZ.email}</a></p>
        <p><b>Hours</b><br />{BIZ.hours}</p>
        <p><b>Office address</b><br />{BIZ.brand}<br />{BIZ.address}</p>
        <p><b>Dispatch and returns address</b><br />{BIZ.dispatch}</p>
        <p><b>Business owner</b><br />{BIZ.owner} (sole proprietor)</p>
      </div>
      <p className="muted sm">For order questions, please keep your order number ready. We reply to WhatsApp messages and emails within one working day.</p>
    </Page>
  );
}

export function PrivacyPolicy() {
  return (
    <Page title="Privacy policy" intro={`This policy explains how ${BIZ.brand} (“we”, “us”), run by ${BIZ.owner}, ${BIZ.address}, collects and uses your information when you use aaromaleyboutique.com.`}>
      <S h="Information we collect"><p>When you place an order or create an account we collect your name, phone number, email address, and shipping and billing address. We also keep a record of your orders. Like most websites, we automatically receive basic technical information such as your browser type and IP address.</p></S>
      <S h="Payments"><p>Online payments are processed by our payment partner Razorpay. Your card, UPI or net banking details are entered on Razorpay’s secure page and are never stored by us.</p></S>
      <S h="How we use your information"><ul style={{ paddingLeft: 20, listStyle: 'disc' }}>
        <li>To process, ship and deliver your orders, and to handle returns and refunds</li>
        <li>To send order updates by SMS, WhatsApp or email</li>
        <li>To answer your questions and provide customer support</li>
        <li>To send offers and new arrivals, only if you have signed up for them. You can opt out at any time.</li>
      </ul></S>
      <S h="Sharing your information"><p>We do not sell your personal information. We share only what is needed with the partners who help us run the store: our payment partner, courier and delivery partners, and our hosting provider. We may also disclose information when required by law.</p></S>
      <S h="Cookies and site analytics"><p>We use cookies to keep you signed in, remember your shopping bag and wishlist, and keep the site working properly.</p>
        <p>We also use Google Analytics and Microsoft Clarity to understand how visitors use the site (for example which pages they visit, where they tap and how far they scroll) so we can improve it. Clarity records page activity, not your identity, and never records what you type at checkout, sign-in, order tracking or in reviews. It sets analytics cookies only if you tap “OK” on the cookie notice; if you choose “No thanks”, it runs without cookies. Google Analytics loads only after you tap “OK”, records which pages you view and what you add to your bag or buy (never your name, address or phone number), and is never used for advertising. If you tap “OK”, we also load the Meta Pixel (Facebook and Instagram). It tells Meta which pieces you view, add to your bag or buy (product code, price and order value, never your name, address or phone number), so we can measure our Instagram and Facebook ads and show them to people likely to be interested. With “No thanks”, the Meta Pixel never loads. Google, Microsoft and Meta process this data under their own privacy statements (policies.google.com/privacy, privacy.microsoft.com and facebook.com/privacy/policy). To change your choice, clear this site’s data in your browser and choose again.</p></S>
      <S h="Data security and retention"><p>The site uses HTTPS encryption, and access to customer data is restricted. We keep order records for as long as needed to serve you and to meet legal and tax requirements.</p></S>
      <S h="Your choices"><p>You can ask us to view, correct or delete your personal information, or to stop sending you marketing messages, by contacting us.</p></S>
      <S h="Contact"><Contact /></S>
    </Page>
  );
}

export function TermsOfUse() {
  return (
    <Page title="Terms of use" intro={`aaromaleyboutique.com is operated by ${BIZ.owner} (sole proprietor) under the name ${BIZ.brand}, ${BIZ.address}. By using this website or placing an order, you agree to these terms.`}>
      <S h="Products and pricing"><p>All prices are in Indian Rupees (₹). We try to show colours and details as accurately as possible, but handwoven and handcrafted pieces can vary slightly, and colours may look different on different screens. Prices and availability can change without notice.</p></S>
      <S h="Orders"><p>An order is confirmed once payment is successful, or once a cash on delivery order is accepted. We may cancel an order if a product is out of stock, the price was shown incorrectly, or the order looks fraudulent. If you have already paid for a cancelled order, we refund you in full.</p></S>
      <S h="Payments"><p>We accept UPI, debit and credit cards, net banking and wallets through Razorpay, and cash on delivery for eligible orders. Cash on delivery has a ₹40 fee; online payments get ₹22 off.</p></S>
      <S h="Shipping, returns and refunds"><p>Delivery, return and refund terms are set out in our <Go to="shipping-policy"><b>Shipping policy</b></Go> and <Go to="refund-policy"><b>Refund and return policy</b></Go>.</p></S>
      <S h="Your account"><p>Please keep your login details safe. You are responsible for activity on your account.</p></S>
      <S h="Intellectual property"><p>The content of this website, including text, photos and the Aaromaley name and logo, belongs to {BIZ.brand} and may not be copied without permission.</p></S>
      <S h="Liability"><p>To the extent allowed by law, our liability for any order is limited to the amount you paid for that order.</p></S>
      <S h="Governing law"><p>These terms are governed by the laws of India. Courts in Chennai, Tamil Nadu have jurisdiction.</p></S>
      <S h="Contact"><Contact /></S>
    </Page>
  );
}

export function RefundPolicy() {
  return (
    <Page title="Refund and return policy" intro="We want you to love what you ordered. If something isn’t right, you can return it within 7 days of delivery.">
      <S h="Returns and exchanges"><ul style={{ paddingLeft: 20, listStyle: 'disc' }}>
        <li>Request a return or exchange within <b>7 days of delivery</b> by calling or messaging us on WhatsApp at {BIZ.phone}, or emailing {BIZ.email}, with your order number.</li>
        <li>Please contact us before sending anything back; we will confirm the return details. Returns come to our dispatch address: {BIZ.dispatch}.</li>
        <li>The item must be unused and unwashed, with its original tags and packaging.</li>
        <li>Please share a photo or short unboxing video if the item arrived damaged or is not what you ordered, so we can resolve it quickly.</li>
        <li>Items that have been altered or stitched to your measurements (for example, custom blouses) cannot be returned unless they arrived damaged or defective.</li>
      </ul></S>
      <S h="Refunds"><ul style={{ paddingLeft: 20, listStyle: 'disc' }}>
        <li>Once we receive and check the returned item, we process your refund <b>within 7 working days</b>.</li>
        <li>Prepaid orders are refunded to the original payment method (UPI, card, net banking or wallet). Your bank may take a few extra days to show it.</li>
        <li>Cash on delivery orders are refunded to your bank account or UPI ID.</li>
        <li>The ₹40 cash-on-delivery fee is not refundable, except when the item arrived damaged, defective or wrong.</li>
        <li>For orders with a multi-buy discount (buy 2 save 5%, buy 3 or more save 10%), each piece is refunded at the price you actually paid for it after its share of the discount.</li>
        <li>If an item arrives damaged, defective or wrong, we cover the return shipping.</li>
      </ul></S>
      <S h="Cancellations"><p>You can cancel an order before it ships by contacting us. Prepaid orders cancelled before shipping are refunded in full within 7 working days. Once an order has shipped, it can be returned under the policy above.</p></S>
      <S h="Contact"><Contact /></S>
    </Page>
  );
}

export function ShippingPolicy() {
  return (
    <Page title="Shipping policy" intro="We ship across India from Mugalivakkam, Tamil Nadu.">
      <S h="Delivery time"><ul style={{ paddingLeft: 20, listStyle: 'disc' }}>
        <li>Orders are packed and dispatched within 1–2 working days.</li>
        <li>Delivery usually takes <b>5–7 working days</b> from the order date, depending on your location.</li>
        <li>Pieces with blouse stitching or other customisation may take longer. We will tell you the expected date when you order.</li>
      </ul></S>
      <S h="Shipping charges"><p>Shipping is free on orders above ₹1,499. Orders below ₹1,499 have a flat shipping charge of ₹99, shown at checkout. Cash on delivery orders have an extra ₹40 cash-on-delivery fee, and paying online (UPI, cards, net banking or wallets) gives ₹22 off. Both are shown before you place the order.</p></S>
      <S h="Tracking"><p>Once your order ships, we send you the courier tracking details by SMS, WhatsApp or email. You can also check your order status on the <Go to="track"><b>Track order</b></Go> page.</p></S>
      <S h="Delivery issues"><p>If your package is delayed, arrives damaged or looks tampered with, please contact us within 48 hours of delivery and we will sort it out.</p></S>
      <S h="Contact"><Contact /></S>
    </Page>
  );
}

export function GrievanceOfficer() {
  return (
    <Page title="Grievance officer" intro="In line with the Consumer Protection (E-Commerce) Rules, 2020 and the Information Technology Act, 2000, you can raise any complaint about an order, product or this website with our grievance officer.">
      <div className="card" style={{ maxWidth: 560 }}>
        <p><b>Name</b><br />{BIZ.owner}</p>
        <p><b>Address</b><br />{BIZ.brand}<br />{BIZ.address}</p>
        <p><b>Phone and WhatsApp</b><br /><a href={BIZ.phoneHref}>{BIZ.phone}</a></p>
        <p><b>Email</b><br /><a href={`mailto:${BIZ.email}`}>{BIZ.email}</a></p>
        <p><b>Hours</b><br />{BIZ.hours}</p>
      </div>
      <p>We acknowledge every complaint within 48 hours and aim to resolve it within one month of receiving it.</p>
    </Page>
  );
}
