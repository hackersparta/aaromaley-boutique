// Free-shipping threshold check at ₹1,499 incl. GST (node scripts/check-free-shipping.mjs).
const BASE = 'http://localhost:3000';
async function order(productId) {
  let cookie = '';
  const call = async (path, body) => {
    const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) cookie = c.split(';')[0];
    return r.json();
  };
  const bag = await call('/api/bag', { action: 'add', productId, quantity: 1 });
  await call('/api/checkout', { step: 'address', address: { firstName: 'Ship', lastName: 'Check', email: 'ship@example.com', phone: '9876500000', address: 'Test street', city: 'Chennai', state: 'TN', postcode: '600004' } });
  const o = await call('/api/checkout', { step: 'options', shipping: 'flatrate_flatrate', payment: 'cashondelivery' });
  return { name: bag.lines[0].name, subtotal: bag.subtotal, shipping: o.cart.shipping, total: o.cart.grandTotal };
}
for (const [id, label] of [[13, '₹1,499 jhumkas (3% GST)'], [11, '₹1,899 handloom saree (5% GST)']]) {
  const r = await order(id);
  console.log(`${r.shipping === 0 ? '✓' : '✗'} ${label}: subtotal ₹${r.subtotal}, shipping ₹${r.shipping}, total ₹${r.total}`);
}
