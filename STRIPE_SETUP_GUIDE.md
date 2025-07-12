# Stripe Pro Checkout Setup Guide

This guide will help you configure the complete Pro checkout process for PopTask.

## 🚀 Quick Setup

### 1. Environment Variables

Add these to your `.env` file:

```bash
# Stripe Configuration (REQUIRED)
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here

# Stripe Product/Price IDs (OPTIONAL - will be created automatically)
STRIPE_PRO_PRODUCT_ID=prod_your_pro_product_id
STRIPE_PRO_PRICE_ID=price_your_pro_price_id
STRIPE_PRO_ONETIME_PRODUCT_ID=prod_your_pro_onetime_product_id
STRIPE_PRO_ONETIME_PRICE_ID=price_your_pro_onetime_price_id
```

### 2. Run Setup Script

```bash
cd task-backend-mcp-node
node scripts/setup-stripe-products.js
```

This will create the necessary Stripe products and prices, and output the IDs to add to your `.env` file.

### 3. Configure Stripe Webhook

1. Go to your [Stripe Dashboard](https://dashboard.stripe.com/webhooks)
2. Click "Add endpoint"
3. Set the endpoint URL to: `https://your-domain.com/api/payments/webhook`
4. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Copy the webhook signing secret and add it to `STRIPE_WEBHOOK_SECRET`

## 🔧 Manual Setup (Alternative)

If you prefer to set up products manually in Stripe Dashboard:

### 1. Create Pro Subscription Product

1. Go to [Stripe Products](https://dashboard.stripe.com/products)
2. Click "Add product"
3. Name: `PopTask Pro`
4. Description: `Unlimited tasks, projects, clients, and priority support`
5. Pricing: $15.00/month (recurring)
6. Copy the Product ID and Price ID

### 2. Create Pro One-Time Product

1. Go to [Stripe Products](https://dashboard.stripe.com/products)
2. Click "Add product"
3. Name: `PopTask Pro - One Time`
4. Description: `One-time Pro access with unlimited features`
5. Pricing: $15.00 (one-time)
6. Copy the Product ID and Price ID

## 🧪 Testing the Setup

### Test Payment Flow

1. Start your backend server
2. Go to the homepage
3. Click "Get Pro Now"
4. Enter an email address
5. Complete the payment flow
6. Verify the user is upgraded to Pro

### Test Webhook

```bash
# Test webhook locally using Stripe CLI
stripe listen --forward-to localhost:3001/api/payments/webhook
```

## 🔍 Troubleshooting

### Common Issues

1. **"Failed to create payment link"**
   - Check `STRIPE_SECRET_KEY` is correct
   - Verify the key has the right permissions

2. **"Webhook signature verification failed"**
   - Ensure `STRIPE_WEBHOOK_SECRET` matches your webhook endpoint
   - Check webhook endpoint URL is accessible

3. **User not upgraded to Pro after payment**
   - Check webhook events are being received
   - Verify user email matches payment email
   - Check server logs for webhook processing errors

4. **Products not found**
   - Run the setup script to create products
   - Or manually create products in Stripe Dashboard
   - Ensure product/price IDs are correct in `.env`

### Debug Steps

1. Check server logs for payment creation errors
2. Verify webhook events in Stripe Dashboard
3. Test webhook endpoint with Stripe CLI
4. Check database for user type updates

## 📊 ROI Calculation

Based on the current setup:

- **Monthly Revenue per User**: $15
- **Annual Revenue per User**: $180
- **Time Savings per User**: 35.2 hours/month
- **Value at $35/hour**: $1,232/month
- **ROI Ratio**: ~68x value provided

## 🎯 Production Checklist

- [ ] Stripe keys are production keys (not test)
- [ ] Webhook endpoint is HTTPS
- [ ] Environment variables are set
- [ ] Products and prices are created
- [ ] Webhook events are configured
- [ ] Payment flow is tested
- [ ] User upgrade logic is working
- [ ] Email notifications are sent
- [ ] Error handling is in place

## 🔐 Security Notes

- Never commit Stripe keys to version control
- Use environment variables for all sensitive data
- Enable webhook signature verification
- Monitor webhook events for suspicious activity
- Regularly rotate API keys

## 📞 Support

If you encounter issues:

1. Check the server logs for detailed error messages
2. Verify all environment variables are set correctly
3. Test the webhook endpoint with Stripe CLI
4. Ensure the database connection is working
5. Verify user authentication is functioning

---

**PopTask Pro - Complete Business Management Solution**
