const axios = require('axios');
require('dotenv').config();

const API_BASE_URL = process.env.FRONTEND_URL?.replace('5173', '3001') || 'http://localhost:3001';

async function testPaymentFlow() {
  try {
    console.log('🧪 Testing PopTask Pro payment flow...\n');

    // Test 1: Create payment link
    console.log('1. Testing payment link creation...');
    const paymentResponse = await axios.post(`${API_BASE_URL}/api/payments/create-link`, {
      type: 'subscription',
      email: 'test@example.com'
    });

    if (paymentResponse.data.success) {
      console.log('✅ Payment link created successfully');
      console.log(`   URL: ${paymentResponse.data.url}`);
      console.log(`   Session ID: ${paymentResponse.data.sessionId}`);
    } else {
      console.log('❌ Payment link creation failed');
      console.log(`   Error: ${paymentResponse.data.message}`);
    }

    // Test 2: Test one-time payment link
    console.log('\n2. Testing one-time payment link creation...');
    const oneTimeResponse = await axios.post(`${API_BASE_URL}/api/payments/create-link`, {
      type: 'one-time',
      email: 'test@example.com'
    });

    if (oneTimeResponse.data.success) {
      console.log('✅ One-time payment link created successfully');
      console.log(`   URL: ${oneTimeResponse.data.url}`);
    } else {
      console.log('❌ One-time payment link creation failed');
      console.log(`   Error: ${oneTimeResponse.data.message}`);
    }

    // Test 3: Check environment variables
    console.log('\n3. Checking environment variables...');
    const requiredVars = [
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'FRONTEND_URL'
    ];

    const missingVars = requiredVars.filter(varName => !process.env[varName]);

    if (missingVars.length === 0) {
      console.log('✅ All required environment variables are set');
    } else {
      console.log('❌ Missing environment variables:');
      missingVars.forEach(varName => console.log(`   - ${varName}`));
    }

    // Test 4: Check optional product/price IDs
    console.log('\n4. Checking Stripe product/price configuration...');
    const optionalVars = [
      'STRIPE_PRO_PRODUCT_ID',
      'STRIPE_PRO_PRICE_ID',
      'STRIPE_PRO_ONETIME_PRODUCT_ID',
      'STRIPE_PRO_ONETIME_PRICE_ID'
    ];

    const setOptionalVars = optionalVars.filter(varName => process.env[varName]);

    if (setOptionalVars.length === 0) {
      console.log('ℹ️  No product/price IDs set - will be created automatically');
    } else {
      console.log('✅ Product/price IDs are configured:');
      setOptionalVars.forEach(varName => console.log(`   - ${varName}: ${process.env[varName]}`));
    }

    console.log('\n🎉 Payment flow test completed!');
    console.log('\n📋 Next steps:');
    console.log('1. Visit the payment URL to test the checkout flow');
    console.log('2. Set up Stripe webhook endpoint');
    console.log('3. Test webhook processing with Stripe CLI');
    console.log('4. Verify user upgrade to Pro after payment');

  } catch (error) {
    console.error('❌ Test failed:', error.message);

    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
  }
}

// Run the test
testPaymentFlow();
