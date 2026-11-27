// Probes the customer API: register → login → profile → orders (node scripts/probe-customer.mjs).
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
let token = null;
const gql = (query, variables = {}) => fetch(env.BAGISTO_GRAPHQL_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-STOREFRONT-KEY': env.BAGISTO_STOREFRONT_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify({ query, variables }),
}).then(r => r.json());
const show = (label, r) => console.log(label, JSON.stringify(r.errors ? r.errors.map(e => e.debugMessage || e.message) : r.data).slice(0, 700));

const email = `test.${Date.now()}@example.com`;
show('register:', await gql(`mutation($i: createCustomerInput!) { createCustomer(input: $i) { customer { _id firstName email } } }`,
  { i: { firstName: 'Test', lastName: 'Customer', email, phone: '9840011111', password: 'Aaromaley@2026', confirmPassword: 'Aaromaley@2026' } }));
const l = await gql(`mutation($e: String!, $p: String!) { createCustomerLogin(input: { email: $e, password: $p }) { customerLogin { token success message } } }`, { e: email, p: 'Aaromaley@2026' });
show('login:', l);
token = l.data?.createCustomerLogin?.customerLogin?.token;
show('profile:', await gql(`{ readCustomerProfile { _id firstName lastName email phone } }`));
show('profile(id):', await gql(`{ readCustomerProfile(id: "me") { _id firstName lastName email phone } }`));
show('orders:', await gql(`{ customerOrders(first: 5) { edges { node { _id incrementId status grandTotal createdAt totalQtyOrdered } } } }`));
show('cart for customer:', await gql(`mutation { createReadCart(input: {}) { readCart { itemsQty isGuest } } }`));
