const express = require('express');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const stripeService = require('../services/stripeService');
const { authenticate } = require('../middleware/auth');
const User = require('../models/User');
const { sendProWelcomeEmail } = require('../services/emailService');

const router = express.Router();

// Rate limiting for payment endpoints
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: {
    error: 'Rate limit exceeded',
    message: 'Too many payment requests. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation middleware
const validatePaymentRequest = [
  body('type')
    .isIn(['subscription', 'one-time'])
    .withMessage('Payment type must be either "subscription" or "one-time"'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
];

// POST /api/payments/create-link - Create a Stripe payment link
router.post('/create-link', paymentLimiter, validatePaymentRequest, async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Invalid payment request data',
        details: errors.array()
      });
    }

    const { type, email } = req.body;

    let result;
    if (type === 'subscription') {
      result = await stripeService.createProSubscriptionLink(email);
    } else {
      result = await stripeService.createProOneTimePaymentLink(email);
    }

    if (result.success) {
      res.status(200).json({
        success: true,
        url: result.url,
        sessionId: result.sessionId,
        message: 'Payment link created successfully'
      });
    } else {
      res.status(500).json({
        error: 'Payment Link Creation Failed',
        message: result.error || 'Failed to create payment link'
      });
    }

  } catch (error) {
    console.error('Payment link creation error:', error);
    res.status(500).json({
      error: 'Server Error',
      message: 'Failed to create payment link. Please try again later.'
    });
  }
});

// POST /api/payments/webhook - Handle Stripe webhooks
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];

  console.log('🔔 Webhook received:', {
    hasSignature: !!sig,
    contentType: req.headers['content-type'],
    bodyLength: req.body?.length || 0
  });

  if (!sig) {
    console.error('❌ Missing Stripe signature');
    return res.status(400).json({
      error: 'Missing signature',
      message: 'No Stripe signature found in request headers'
    });
  }

  try {
    const verification = stripeService.verifyWebhookSignature(req.body, sig);

    if (!verification.success) {
      console.error('❌ Webhook signature verification failed:', verification.error);
      return res.status(400).json({
        error: 'Invalid signature',
        message: verification.error
      });
    }

    const event = verification.event;
    console.log('✅ Webhook verified successfully. Event type:', event.type);

    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed':
        const session = event.data.object;
        console.log('💰 Checkout session completed:', {
          sessionId: session.id,
          paymentStatus: session.payment_status,
          customerEmail: session.customer_details?.email,
          metadata: session.metadata
        });

        // Update user to pro if payment was successful
        if (session.payment_status === 'paid' && session.customer_details?.email) {
          try {
            console.log('🔍 Looking for user with email:', session.customer_details.email);
            const user = await User.findOne({ email: session.customer_details.email });

            if (user) {
              console.log('👤 User found:', {
                userId: user._id,
                currentUserType: user.userType,
                email: user.email
              });

              if (user.userType !== 'pro') {
                user.userType = 'pro';
                await user.save();
                console.log('✅ User upgraded to pro successfully');

                // Send welcome email to new pro member
                try {
                  await sendProWelcomeEmail(user);
                  console.log('📧 Pro welcome email sent successfully');
                } catch (emailError) {
                  console.error('❌ Failed to send pro welcome email:', emailError);
                  // Don't fail the webhook if email fails
                }
              } else {
                console.log('ℹ️ User is already pro, no update needed');
              }
            } else {
              console.log('❌ No user found with email:', session.customer_details.email);
            }
          } catch (error) {
            console.error('❌ Error updating user to pro:', error);
          }
        } else {
          console.log('⚠️ Payment not completed or no customer email:', {
            paymentStatus: session.payment_status,
            hasCustomerEmail: !!session.customer_details?.email
          });
        }
        break;

      case 'customer.subscription.created':
        const subscription = event.data.object;
        console.log('📅 Subscription created:', {
          subscriptionId: subscription.id,
          status: subscription.status,
          customerId: subscription.customer
        });

        // Update user to pro if subscription was created
        if (subscription.status === 'active' && subscription.customer) {
          try {
            const customer = await stripeService.stripe.customers.retrieve(subscription.customer);
            console.log('👤 Customer retrieved:', {
              customerId: customer.id,
              customerEmail: customer.email
            });

            if (customer.email) {
              const user = await User.findOne({ email: customer.email });

              if (user) {
                console.log('👤 User found for subscription:', {
                  userId: user._id,
                  currentUserType: user.userType,
                  email: user.email
                });

                if (user.userType !== 'pro') {
                  user.userType = 'pro';
                  await user.save();
                  console.log('✅ User upgraded to pro via subscription');

                  // Send welcome email to new pro member
                  try {
                    await sendProWelcomeEmail(user);
                    console.log('📧 Pro welcome email sent successfully');
                  } catch (emailError) {
                    console.error('❌ Failed to send pro welcome email:', emailError);
                    // Don't fail the webhook if email fails
                  }
                } else {
                  console.log('ℹ️ User is already pro, no update needed');
                }
              } else {
                console.log('❌ No user found for subscription email:', customer.email);
              }
            } else {
              console.log('❌ No customer email found for subscription');
            }
          } catch (error) {
            console.error('❌ Error updating user to pro via subscription:', error);
          }
        }
        break;

      case 'customer.subscription.updated':
        const updatedSubscription = event.data.object;
        console.log('📅 Subscription updated:', {
          subscriptionId: updatedSubscription.id,
          status: updatedSubscription.status,
          customerId: updatedSubscription.customer
        });

        // Update user status based on subscription status
        if (updatedSubscription.customer) {
          try {
            const customer = await stripeService.stripe.customers.retrieve(updatedSubscription.customer);
            console.log('👤 Customer retrieved for subscription update:', {
              customerId: customer.id,
              customerEmail: customer.email
            });

            if (customer.email) {
              const user = await User.findOne({ email: customer.email });

              if (user) {
                console.log('👤 User found for subscription update:', {
                  userId: user._id,
                  currentUserType: user.userType,
                  email: user.email
                });

                if (updatedSubscription.status === 'active' && user.userType !== 'pro') {
                  user.userType = 'pro';
                  await user.save();
                  console.log('✅ User upgraded to pro via subscription update');

                  // Send welcome email to new pro member
                  try {
                    await sendProWelcomeEmail(user);
                    console.log('📧 Pro welcome email sent successfully');
                  } catch (emailError) {
                    console.error('❌ Failed to send pro welcome email:', emailError);
                    // Don't fail the webhook if email fails
                  }
                } else if (updatedSubscription.status === 'canceled' && user.userType === 'pro') {
                  user.userType = 'basic';
                  await user.save();
                  console.log('⬇️ User downgraded to basic via subscription cancellation');
                } else {
                  console.log('ℹ️ No user type change needed for subscription update');
                }
              } else {
                console.log('❌ No user found for subscription update email:', customer.email);
              }
            } else {
              console.log('❌ No customer email found for subscription update');
            }
          } catch (error) {
            console.error('❌ Error updating user via subscription update:', error);
          }
        }
        break;

      case 'customer.subscription.deleted':
        const deletedSubscription = event.data.object;
        console.log('📅 Subscription deleted:', {
          subscriptionId: deletedSubscription.id,
          customerId: deletedSubscription.customer
        });

        // Downgrade user to basic if subscription was deleted
        if (deletedSubscription.customer) {
          try {
            const customer = await stripeService.stripe.customers.retrieve(deletedSubscription.customer);
            console.log('👤 Customer retrieved for subscription deletion:', {
              customerId: customer.id,
              customerEmail: customer.email
            });

            if (customer.email) {
              const user = await User.findOne({ email: customer.email });

              if (user && user.userType === 'pro') {
                user.userType = 'basic';
                await user.save();
                console.log('⬇️ User downgraded to basic via subscription deletion');
              } else {
                console.log('ℹ️ No user found or user not pro for subscription deletion');
              }
            } else {
              console.log('❌ No customer email found for subscription deletion');
            }
          } catch (error) {
            console.error('❌ Error downgrading user via subscription deletion:', error);
          }
        }
        break;

      default:
        console.log('ℹ️ Unhandled webhook event type:', event.type);
    }

    console.log('✅ Webhook processed successfully');
    res.status(200).json({ received: true });

  } catch (error) {
    console.error('❌ Webhook error:', error);
    res.status(400).json({
      error: 'Webhook Error',
      message: error.message
    });
  }
});

// GET /api/payments/verify-session/:sessionId - Verify payment session
router.get('/verify-session/:sessionId', authenticate, async (req, res) => {
  try {
    const { sessionId } = req.params;

    const result = await stripeService.handleSuccessfulPayment(sessionId);

    if (result.success) {
      // Update user to pro if payment was successful
      if (result.customerEmail) {
        try {
          const user = await User.findOne({ email: result.customerEmail });
          if (user && user.userType !== 'pro') {
            user.userType = 'pro';
            await user.save();
            // User upgraded to pro via session verification

            // Send welcome email to new pro member
            try {
              await sendProWelcomeEmail(user);
              // Welcome email sent
            } catch (emailError) {
              console.error('Failed to send pro welcome email:', emailError);
              // Don't fail the verification if email fails
            }
          }
        } catch (error) {
          console.error('Error updating user to pro via session verification:', error);
        }
      }

      res.status(200).json({
        success: true,
        data: result,
        message: 'Payment verified successfully'
      });
    } else {
      res.status(400).json({
        error: 'Payment Verification Failed',
        message: result.error || 'Failed to verify payment'
      });
    }

  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({
      error: 'Server Error',
      message: 'Failed to verify payment. Please try again later.'
    });
  }
});

module.exports = router;
