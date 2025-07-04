const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

class StripeService {
  constructor() {
    this.stripe = stripe;

    // Check if Stripe key is properly configured
    if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.includes('your_stripe_secret_key_here')) {
      console.warn('⚠️  WARNING: Stripe API key not properly configured. Please set STRIPE_SECRET_KEY in your .env file');
    }
  }

  // Create a recurring payment link for Pro subscription
  async createProSubscriptionLink(customerEmail = null) {
    try {
      const session = await this.stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'PopTask Pro',
                description: 'Unlimited tasks, projects, and team collaboration',
                images: ['https://poptask.me/logo.png'], // Update with your logo URL
              },
              unit_amount: 5000, // $50.00 in cents
              recurring: {
                interval: 'month',
              },
            },
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${process.env.FRONTEND_URL}/dashboard?success=true&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL}/#pricing?canceled=true`,
        customer_email: customerEmail,
        allow_promotion_codes: true,
        billing_address_collection: 'required',
        metadata: {
          product: 'poptask-pro',
          plan: 'monthly',
        },
      });

      return {
        success: true,
        url: session.url,
        sessionId: session.id,
      };
    } catch (error) {
      console.error('Stripe payment link creation error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Create a one-time payment link for Pro upgrade
  async createProOneTimePaymentLink(customerEmail = null) {
    try {
      const session = await this.stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'PopTask Pro - Monthly',
                description: 'Unlimited tasks, projects, and team collaboration',
                images: ['https://poptask.me/logo.png'], // Update with your logo URL
              },
              unit_amount: 5000, // $50.00 in cents
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${process.env.FRONTEND_URL}/dashboard?success=true&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL}/#pricing?canceled=true`,
        customer_email: customerEmail,
        allow_promotion_codes: true,
        billing_address_collection: 'required',
        metadata: {
          product: 'poptask-pro',
          plan: 'one-time',
        },
      });

      return {
        success: true,
        url: session.url,
        sessionId: session.id,
      };
    } catch (error) {
      console.error('Stripe one-time payment link creation error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Verify webhook signature
  verifyWebhookSignature(payload, signature) {
    try {
      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
      return { success: true, event };
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Handle successful payment
  async handleSuccessfulPayment(sessionId) {
    try {
      const session = await this.stripe.checkout.sessions.retrieve(sessionId);

      if (session.payment_status === 'paid') {
        return {
          success: true,
          customerEmail: session.customer_details?.email,
          amount: session.amount_total,
          currency: session.currency,
          mode: session.mode,
          metadata: session.metadata,
        };
      }

      return {
        success: false,
        error: 'Payment not completed',
      };
    } catch (error) {
      console.error('Error retrieving session:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Get customer subscription status
  async getCustomerSubscription(customerId) {
    try {
      const subscriptions = await this.stripe.subscriptions.list({
        customer: customerId,
        status: 'active',
        limit: 1,
      });

      if (subscriptions.data.length > 0) {
        return {
          success: true,
          subscription: subscriptions.data[0],
        };
      }

      return {
        success: false,
        error: 'No active subscription found',
      };
    } catch (error) {
      console.error('Error retrieving customer subscription:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = new StripeService();
