const Stripe = require('stripe');
require('dotenv').config();

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

async function setupStripeProducts() {
  try {
    console.log('🔧 Setting up Stripe products and prices for PopTask Pro...\n');

    // Create Pro subscription product
    console.log('📦 Creating Pro subscription product...');
    const proProduct = await stripe.products.create({
      name: 'PopTask Pro',
      description: 'Unlimited tasks, projects, clients, and priority support',
      metadata: { type: 'pro_subscription' }
    });
    console.log(`✅ Pro subscription product created: ${proProduct.id}`);

    // Create Pro subscription price
    console.log('💰 Creating Pro subscription price...');
    const proPrice = await stripe.prices.create({
      product: proProduct.id,
      unit_amount: 1500, // $15.00
      currency: 'usd',
      recurring: {
        interval: 'month'
      },
      metadata: { type: 'pro_subscription' }
    });
    console.log(`✅ Pro subscription price created: ${proPrice.id}`);

    // Create Pro one-time product
    console.log('📦 Creating Pro one-time product...');
    const proOneTimeProduct = await stripe.products.create({
      name: 'PopTask Pro - One Time',
      description: 'One-time Pro access with unlimited features',
      metadata: { type: 'pro_onetime' }
    });
    console.log(`✅ Pro one-time product created: ${proOneTimeProduct.id}`);

    // Create Pro one-time price
    console.log('💰 Creating Pro one-time price...');
    const proOneTimePrice = await stripe.prices.create({
      product: proOneTimeProduct.id,
      unit_amount: 1500, // $15.00
      currency: 'usd',
      metadata: { type: 'pro_onetime' }
    });
    console.log(`✅ Pro one-time price created: ${proOneTimePrice.id}`);

    console.log('\n🎉 Stripe products and prices setup complete!');
    console.log('\n📋 Add these to your .env file:');
    console.log(`STRIPE_PRO_PRODUCT_ID=${proProduct.id}`);
    console.log(`STRIPE_PRO_PRICE_ID=${proPrice.id}`);
    console.log(`STRIPE_PRO_ONETIME_PRODUCT_ID=${proOneTimeProduct.id}`);
    console.log(`STRIPE_PRO_ONETIME_PRICE_ID=${proOneTimePrice.id}`);

    console.log('\n🔗 Next steps:');
    console.log('1. Add the above environment variables to your .env file');
    console.log('2. Set up Stripe webhook endpoint in your Stripe dashboard');
    console.log('3. Configure webhook events: checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted');
    console.log('4. Add the webhook secret to STRIPE_WEBHOOK_SECRET in your .env file');

  } catch (error) {
    console.error('❌ Error setting up Stripe products:', error);
    process.exit(1);
  }
}

// Run the setup
setupStripeProducts();
