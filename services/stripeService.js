const Stripe = require('stripe');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

async function createPaymentLink(invoice) {
  const product = await stripe.products.create({ name: `Invoice ${invoice._id}` });
  const price = await stripe.prices.create({
    product: product.id,
    unit_amount: Math.round(invoice.total * 100),
    currency: 'usd',
  });
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: [{ price: price.id, quantity: 1 }],
    mode: 'payment',
    success_url: `${process.env.FRONTEND_URL}/invoices/${invoice._id}?paid=1`,
    cancel_url: `${process.env.FRONTEND_URL}/invoices/${invoice._id}?canceled=1`,
    metadata: { invoiceId: invoice._id.toString() }
  });
  return session.url;
}
module.exports = { createPaymentLink };
