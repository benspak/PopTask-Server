const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const Stripe = require('stripe');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const invoiceId = session.metadata.invoiceId;
    if (invoiceId) {
      await Invoice.findByIdAndUpdate(invoiceId, { status: 'paid' });
    }
  }
  res.json({ received: true });
});
module.exports = router;
