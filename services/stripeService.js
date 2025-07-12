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

// Create Pro subscription payment link
async function createProSubscriptionLink(email = null) {
  try {
    // Get or create the Pro subscription product
    let product;
    if (process.env.STRIPE_PRO_PRODUCT_ID) {
      product = await stripe.products.retrieve(process.env.STRIPE_PRO_PRODUCT_ID);
    } else {
      product = await stripe.products.create({
        name: 'PopTask Pro',
        description: 'Unlimited tasks, projects, clients, and priority support',
        metadata: { type: 'pro_subscription' }
      });
    }

    // Get or create the Pro subscription price
    let price;
    if (process.env.STRIPE_PRO_PRICE_ID) {
      price = await stripe.prices.retrieve(process.env.STRIPE_PRO_PRICE_ID);
    } else {
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: 1500, // $15.00
        currency: 'usd',
        recurring: {
          interval: 'month'
        },
        metadata: { type: 'pro_subscription' }
      });
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price: price.id,
        quantity: 1
      }],
      mode: 'subscription',
      success_url: `${process.env.FRONTEND_URL}/dashboard?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/?canceled=true`,
      customer_email: email,
      metadata: {
        type: 'pro_subscription',
        userEmail: email || 'anonymous'
      },
      subscription_data: {
        metadata: {
          type: 'pro_subscription',
          userEmail: email || 'anonymous'
        }
      }
    });

    return {
      success: true,
      url: session.url,
      sessionId: session.id
    };
  } catch (error) {
    console.error('Error creating Pro subscription link:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Create Pro one-time payment link
async function createProOneTimePaymentLink(email = null) {
  try {
    // Get or create the Pro one-time product
    let product;
    if (process.env.STRIPE_PRO_ONETIME_PRODUCT_ID) {
      product = await stripe.products.retrieve(process.env.STRIPE_PRO_ONETIME_PRODUCT_ID);
    } else {
      product = await stripe.products.create({
        name: 'PopTask Pro - One Time',
        description: 'One-time Pro access with unlimited features',
        metadata: { type: 'pro_onetime' }
      });
    }

    // Get or create the Pro one-time price
    let price;
    if (process.env.STRIPE_PRO_ONETIME_PRICE_ID) {
      price = await stripe.prices.retrieve(process.env.STRIPE_PRO_ONETIME_PRICE_ID);
    } else {
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: 1500, // $15.00
        currency: 'usd',
        metadata: { type: 'pro_onetime' }
      });
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price: price.id,
        quantity: 1
      }],
      mode: 'payment',
      success_url: `${process.env.FRONTEND_URL}/dashboard?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/?canceled=true`,
      customer_email: email,
      metadata: {
        type: 'pro_onetime',
        userEmail: email || 'anonymous'
      }
    });

    return {
      success: true,
      url: session.url,
      sessionId: session.id
    };
  } catch (error) {
    console.error('Error creating Pro one-time payment link:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Verify webhook signature
function verifyWebhookSignature(payload, signature) {
  try {
    const event = stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
    return {
      success: true,
      event: event
    };
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Handle successful payment verification
async function handleSuccessfulPayment(sessionId) {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      return {
        success: true,
        customerEmail: session.customer_details?.email,
        amount: session.amount_total,
        currency: session.currency,
        metadata: session.metadata
      };
    } else {
      return {
        success: false,
        error: 'Payment not completed'
      };
    }
  } catch (error) {
    console.error('Error handling successful payment:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

module.exports = {
  createPaymentLink,
  createProSubscriptionLink,
  createProOneTimePaymentLink,
  verifyWebhookSignature,
  handleSuccessfulPayment,
  stripe
};
