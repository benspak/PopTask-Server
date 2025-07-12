const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

async function debugWebhook() {
  try {
    console.log('🔍 Debugging PopTask Pro webhook issues...\n');

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Check environment variables
    console.log('\n📋 Environment Variables Check:');
    const requiredVars = [
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'RESEND_API_KEY',
      'FRONTEND_URL'
    ];

    const missingVars = [];
    requiredVars.forEach(varName => {
      if (process.env[varName]) {
        console.log(`✅ ${varName}: ${varName.includes('KEY') ? '***SET***' : process.env[varName]}`);
      } else {
        console.log(`❌ ${varName}: NOT SET`);
        missingVars.push(varName);
      }
    });

    if (missingVars.length > 0) {
      console.log(`\n⚠️ Missing environment variables: ${missingVars.join(', ')}`);
      console.log('Please set these in your .env file');
    }

    // Check webhook endpoint
    console.log('\n🌐 Webhook Endpoint Check:');
    const webhookUrl = `${process.env.FRONTEND_URL?.replace('5173', '3001') || 'http://localhost:3001'}/api/payments/webhook`;
    console.log(`Webhook URL: ${webhookUrl}`);

    // Check user database
    console.log('\n👥 User Database Check:');
    const totalUsers = await User.countDocuments();
    const proUsers = await User.countDocuments({ userType: 'pro' });
    const basicUsers = await User.countDocuments({ userType: 'basic' });

    console.log(`Total users: ${totalUsers}`);
    console.log(`Pro users: ${proUsers}`);
    console.log(`Basic users: ${basicUsers}`);

    // Show recent users
    console.log('\n📊 Recent Users (last 10):');
    const recentUsers = await User.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select('email userType createdAt');

    recentUsers.forEach((user, index) => {
      console.log(`${index + 1}. ${user.email} (${user.userType}) - ${user.createdAt.toLocaleDateString()}`);
    });

    // Check for specific user (if provided)
    if (process.argv[2]) {
      const email = process.argv[2];
      console.log(`\n🔍 Checking specific user: ${email}`);

      const user = await User.findOne({ email });
      if (user) {
        console.log('User found:');
        console.log(`  - ID: ${user._id}`);
        console.log(`  - Email: ${user.email}`);
        console.log(`  - User Type: ${user.userType}`);
        console.log(`  - Created: ${user.createdAt.toLocaleDateString()}`);
        console.log(`  - Last Login: ${user.lastLogin ? user.lastLogin.toLocaleDateString() : 'Never'}`);
      } else {
        console.log('❌ User not found');
      }
    }

    // Test Stripe connection
    console.log('\n💳 Stripe Connection Test:');
    try {
      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
      const account = await stripe.accounts.retrieve();
      console.log(`✅ Stripe connected successfully`);
      console.log(`   Account: ${account.business_profile?.name || 'Unknown'}`);
      console.log(`   Country: ${account.country}`);
    } catch (error) {
      console.log(`❌ Stripe connection failed: ${error.message}`);
    }

    // Webhook configuration recommendations
    console.log('\n📝 Webhook Configuration Recommendations:');
    console.log('1. Go to Stripe Dashboard > Webhooks');
    console.log('2. Add endpoint: ' + webhookUrl);
    console.log('3. Select these events:');
    console.log('   - checkout.session.completed');
    console.log('   - customer.subscription.created');
    console.log('   - customer.subscription.updated');
    console.log('   - customer.subscription.deleted');
    console.log('4. Copy the webhook signing secret to STRIPE_WEBHOOK_SECRET');

    // Test webhook locally
    console.log('\n🧪 Local Webhook Testing:');
    console.log('To test webhooks locally, run:');
    console.log('stripe listen --forward-to localhost:3001/api/payments/webhook');

    console.log('\n🎯 Next Steps:');
    console.log('1. Check your server logs for webhook events');
    console.log('2. Verify the webhook endpoint is accessible');
    console.log('3. Test a payment and monitor the logs');
    console.log('4. Check if the user gets upgraded to pro');

  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
  }
}

// Run the debug script
debugWebhook();
