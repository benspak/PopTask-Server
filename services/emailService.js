const { Resend } = require('resend');

// Initialize Resend client
const resend = new Resend(process.env.RESEND_API_KEY);

// Check if Resend API key is configured
if (!process.env.RESEND_API_KEY) {
  console.error('❌ RESEND_API_KEY is not configured. Email functionality will not work.');
}

// Email verification template
const createVerificationEmail = (user, verificationUrl) => {
  return {
    subject: 'Verify Your PopTask Account',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your PopTask Account</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3182ce; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #3182ce; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to PopTask!</h1>
          </div>
          <div class="content">
            <h2>Hi ${user.firstName},</h2>
            <p>Thank you for creating your PopTask account! To get started, please verify your email address by clicking the button below:</p>

            <a href="${verificationUrl}" class="button">Verify Email Address</a>

            <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${verificationUrl}</p>

            <p>This verification link will expire in 24 hours.</p>

            <p>If you didn't create a PopTask account, you can safely ignore this email.</p>
          </div>
          <div class="footer">
            <p>© 2024 PopTask. All rights reserved.</p>
            <p>This email was sent to ${user.email}</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Welcome to PopTask!

      Hi ${user.firstName},

      Thank you for creating your PopTask account! To get started, please verify your email address by visiting this link:

      ${verificationUrl}

      This verification link will expire in 24 hours.

      If you didn't create a PopTask account, you can safely ignore this email.

      © 2024 PopTask. All rights reserved.
    `
  };
};

// Password reset template
const createPasswordResetEmail = (user, resetUrl) => {
  return {
    subject: 'Reset Your PopTask Password',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your PopTask Password</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #e53e3e; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #e53e3e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Password Reset Request</h1>
          </div>
          <div class="content">
            <h2>Hi ${user.firstName},</h2>
            <p>We received a request to reset your PopTask password. Click the button below to create a new password:</p>

            <a href="${resetUrl}" class="button">Reset Password</a>

            <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${resetUrl}</p>

            <p>This reset link will expire in 1 hour.</p>

            <p>If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
          </div>
          <div class="footer">
            <p>© 2024 PopTask. All rights reserved.</p>
            <p>This email was sent to ${user.email}</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Password Reset Request

      Hi ${user.firstName},

      We received a request to reset your PopTask password. Visit this link to create a new password:

      ${resetUrl}

      This reset link will expire in 1 hour.

      If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.

      © 2024 PopTask. All rights reserved.
    `
  };
};

// Shared access granted template
const createSharedAccessEmail = (recipientEmail, resourceType, resourceName, inviter, shareUrl) => {
  return {
    subject: `You've been given access to a ${resourceType} on PopTask!`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>PopTask Shared Access</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3182ce; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #3182ce; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>PopTask Shared Access</h1>
          </div>
          <div class="content">
            <h2>Hello!</h2>
            <p><strong>${inviter}</strong> has given you editing access to the following ${resourceType} on PopTask:</p>
            <p style="font-size: 18px; font-weight: bold;">${resourceName}</p>
            <a href="${shareUrl}" class="button">View ${resourceType.charAt(0).toUpperCase() + resourceType.slice(1)}</a>
            <p>If the button doesn't work, copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${shareUrl}</p>
            <p>If you don't have a PopTask account, you can register for free to access and edit this ${resourceType}.</p>
          </div>
          <div class="footer">
            <p>© 2024 PopTask. All rights reserved.</p>
            <p>This email was sent to ${recipientEmail}</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      PopTask Shared Access\n\n${inviter} has given you editing access to the following ${resourceType} on PopTask:\n\n${resourceName}\n\nView it here: ${shareUrl}\n\nIf you don't have a PopTask account, you can register for free to access and edit this ${resourceType}.\n\n© 2024 PopTask. All rights reserved.\nThis email was sent to ${recipientEmail}
    `
  };
};

// Company verification template
const createCompanyVerificationEmail = (company, verificationUrl) => {
  return {
    subject: `Verify ${company.name} on PopTask`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify ${company.name} on PopTask</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #38a169; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #38a169; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          .company-info { background: #e6fffa; padding: 15px; border-radius: 6px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Company Verification Request</h1>
          </div>
          <div class="content">
            <h2>Hello!</h2>
            <p>You've been asked to verify the following company on PopTask:</p>

            <div class="company-info">
              <h3 style="margin-top: 0;">${company.name}</h3>
              ${company.description ? `<p><strong>Description:</strong> ${company.description}</p>` : ''}
              ${company.industry ? `<p><strong>Industry:</strong> ${company.industry}</p>` : ''}
              ${company.website ? `<p><strong>Website:</strong> <a href="${company.website}" target="_blank">${company.website}</a></p>` : ''}
              ${company.location.city || company.location.country ? `<p><strong>Location:</strong> ${[company.location.city, company.location.state, company.location.country].filter(Boolean).join(', ')}</p>` : ''}
            </div>

            <p>To verify this company and confirm its legitimacy, please click the button below:</p>

            <a href="${verificationUrl}" class="button">Verify Company</a>

            <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${verificationUrl}</p>

            <p>This verification link will expire in 24 hours.</p>

            <p><strong>What happens when you verify?</strong></p>
            <ul>
              <li>The company will be marked as verified on PopTask</li>
              <li>It will appear in search results with a verified badge</li>
              <li>Other users will trust this company's legitimacy</li>
            </ul>

            <p>If you don't recognize this company or believe this is an error, you can safely ignore this email.</p>
          </div>
          <div class="footer">
            <p>© 2024 PopTask. All rights reserved.</p>
            <p>This email was sent to ${company.contact.email}</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Company Verification Request

      Hello!

      You've been asked to verify the following company on PopTask:

      Company: ${company.name}
      ${company.description ? `Description: ${company.description}` : ''}
      ${company.industry ? `Industry: ${company.industry}` : ''}
      ${company.website ? `Website: ${company.website}` : ''}
      ${company.location.city || company.location.country ? `Location: ${[company.location.city, company.location.state, company.location.country].filter(Boolean).join(', ')}` : ''}

      To verify this company and confirm its legitimacy, please visit this link:

      ${verificationUrl}

      This verification link will expire in 24 hours.

      What happens when you verify?
      - The company will be marked as verified on PopTask
      - It will appear in search results with a verified badge
      - Other users will trust this company's legitimacy

      If you don't recognize this company or believe this is an error, you can safely ignore this email.

      © 2024 PopTask. All rights reserved.
    `
  };
};

// Send email function using Resend
const sendEmail = async (to, subject, html, text) => {
  try {
    // Check if Resend API key is configured
    if (!process.env.RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY is not configured. Please set up your email configuration.');
    }

    const from = process.env.RESEND_FROM || 'noreply@poptask.me';
    const response = await resend.emails.send({
      from,
      to,
      subject,
      html,
      text
    });
    if (response.error) {
      console.error('❌ Email sending failed:', response.error);
      throw new Error('Failed to send email');
    }
    console.log('📧 Email sent successfully:', response.id);
    return response;
  } catch (error) {
    console.error('❌ Email sending failed:', error.message);
    throw new Error('Failed to send email');
  }
};

// Send verification email
const sendVerificationEmail = async (user, verificationUrl) => {
  const emailContent = createVerificationEmail(user, verificationUrl);
  return await sendEmail(user.email, emailContent.subject, emailContent.html, emailContent.text);
};

// Send password reset email
const sendPasswordResetEmail = async (user, resetUrl) => {
  const emailContent = createPasswordResetEmail(user, resetUrl);
  return await sendEmail(user.email, emailContent.subject, emailContent.html, emailContent.text);
};

const sendSharedAccessEmail = async (recipientEmail, resourceType, resourceName, inviter, shareUrl) => {
  const emailContent = createSharedAccessEmail(recipientEmail, resourceType, resourceName, inviter, shareUrl);
  return await sendEmail(recipientEmail, emailContent.subject, emailContent.html, emailContent.text);
};

const sendCompanyVerificationEmail = async (company, verificationUrl) => {
  try {
    const emailContent = createCompanyVerificationEmail(company, verificationUrl);
    return await sendEmail(company.contact.email, emailContent.subject, emailContent.html, emailContent.text);
  } catch (error) {
    console.error('Error sending company verification email:', error);
    throw error;
  }
};

// Feedback email template
const createFeedbackEmail = (feedbackData) => {
  const { subject, body, userAgent, ipAddress, timestamp } = feedbackData;

  return {
    subject: `PopTask Feedback: ${subject}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>PopTask Feedback</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3182ce; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .feedback-box { background: white; padding: 20px; margin: 20px 0; border-left: 4px solid #3182ce; }
          .meta-info { background: #e2e8f0; padding: 15px; margin: 20px 0; border-radius: 6px; font-size: 14px; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>PopTask Feedback</h1>
          </div>
          <div class="content">
            <h2>New Feedback Received</h2>

            <div class="feedback-box">
              <h3>Subject: ${subject}</h3>
              <p style="white-space: pre-wrap;">${body}</p>
            </div>

            <div class="meta-info">
              <p><strong>Submitted:</strong> ${new Date(timestamp).toLocaleString()}</p>
              <p><strong>IP Address:</strong> ${ipAddress}</p>
              <p><strong>User Agent:</strong> ${userAgent}</p>
            </div>
          </div>
          <div class="footer">
            <p>© 2024 PopTask. All rights reserved.</p>
            <p>This feedback was submitted via the PopTask application.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      PopTask Feedback

      Subject: ${subject}

      Message:
      ${body}

      Submitted: ${new Date(timestamp).toLocaleString()}
      IP Address: ${ipAddress}
      User Agent: ${userAgent}

      © 2024 PopTask. All rights reserved.
    `
  };
};

// Send feedback email
const sendFeedbackEmail = async (feedbackData) => {
  const emailContent = createFeedbackEmail(feedbackData);
  const recipientEmail = 'benvspak@gmail.com';
  return await sendEmail(recipientEmail, emailContent.subject, emailContent.html, emailContent.text);
};

// Pro member welcome template
const createProWelcomeEmail = (user) => {
  return {
    subject: 'Welcome to PopTask Pro! 🎉',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to PopTask Pro!</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: bold; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          .feature { background: white; padding: 15px; margin: 10px 0; border-radius: 6px; border-left: 4px solid #667eea; }
          .star { color: #ffd700; font-size: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 Welcome to PopTask Pro!</h1>
            <p style="font-size: 18px; margin-top: 10px;">You're now part of an elite group of productivity champions!</p>
          </div>
          <div class="content">
            <h2>Hi ${user.firstName},</h2>
            <p>Congratulations on upgrading to PopTask Pro! You've just unlocked unlimited productivity potential. Here's what you now have access to:</p>

            <div class="feature">
              <h3 style="margin-top: 0;">✨ Unlimited Everything</h3>
              <p>Create unlimited tasks and projects without any restrictions.</p>
            </div>

            <div class="feature">
              <h3 style="margin-top: 0;">👥 Team Collaboration</h3>
              <p>Invite up to 5 team members to collaborate on your projects.</p>
            </div>

            <div class="feature">
              <h3 style="margin-top: 0;">🚀 Priority Support</h3>
              <p>Get faster responses and dedicated support when you need help.</p>
            </div>

            <div class="feature">
              <h3 style="margin-top: 0;">📊 Advanced Analytics</h3>
              <p>Track your productivity trends and optimize your workflow.</p>
            </div>

            <a href="${process.env.FRONTEND_URL}/dashboard" class="button">Start Creating Unlimited Tasks</a>

            <p style="margin-top: 30px; font-weight: bold; color: #667eea;">Your investment in productivity will pay for itself many times over!</p>

            <p>If you have any questions or need help getting started, just reply to this email. We're here to help you succeed!</p>

            <p>Happy tasking,<br>The PopTask Team</p>
          </div>
          <div class="footer">
            <p>© 2024 PopTask. All rights reserved.</p>
            <p>This email was sent to ${user.email}</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Welcome to PopTask Pro! 🎉

      Hi ${user.firstName},

      Congratulations on upgrading to PopTask Pro! You've just unlocked unlimited productivity potential.

      Here's what you now have access to:

      ✨ Unlimited Everything
      Create unlimited tasks and projects without any restrictions.

      👥 Unlimited Collaboration
      Invite more than 3 team members to collaborate on your projects and tasks.

      🚀 Priority Support
      Get faster responses and dedicated support when you need help.

      Start creating unlimited tasks: ${process.env.FRONTEND_URL}/dashboard

      Your investment in productivity will pay for itself many times over!

      If you have any questions or need help getting started, just provide feedback or ask in the app!

      Happy tasking,
      The PopTask Team

      © 2025 PopTask. All rights reserved.
      This email was sent to ${user.email}
    `
  };
};

const sendProWelcomeEmail = async (user) => {
  try {
    const emailData = createProWelcomeEmail(user);
    return await sendEmail(user.email, emailData.subject, emailData.html, emailData.text);
  } catch (error) {
    console.error('❌ Failed to send pro welcome email:', error);
    throw error;
  }
};

async function sendInvoiceEmail({ to, invoice, paymentLink }) {
  try {
    if (!to || !invoice || !paymentLink) {
      throw new Error('Missing required parameters for invoice email');
    }

    const emailContent = createInvoiceEmail(invoice, paymentLink);

    return await sendEmail(to, emailContent.subject, emailContent.html, emailContent.text);
  } catch (error) {
    console.error('❌ Failed to send invoice email:', error);
    throw error;
  }
}

// Helper function to format hours to hh:mm format
const formatHoursToTime = (hours) => {
  if (!hours || hours === 0) return '00:00';

  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

const createInvoiceEmail = (invoice, paymentLink) => {
  const lineItemsHtml = invoice.lineItems && invoice.lineItems.length > 0
    ? invoice.lineItems.map(item => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.description || 'Service'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${formatHoursToTime(item.hours || 0)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">$${item.rate || 0}/h</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">$${((item.hours || 0) * (item.rate || 0)).toFixed(2)}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" style="padding: 8px; text-align: center; color: #666;">No line items</td></tr>';

  return {
    subject: `Invoice #${invoice._id} - $${invoice.total.toFixed(2)}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3182ce; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .invoice-details { background: white; padding: 20px; margin: 20px 0; border-radius: 6px; }
          .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          .table th, .table td { padding: 8px; text-align: left; border-bottom: 1px solid #eee; }
          .table th { background: #f8f9fa; font-weight: bold; }
          .total { font-size: 18px; font-weight: bold; text-align: right; margin-top: 20px; }
          .button { display: inline-block; background: #3182ce; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: bold; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Invoice</h1>
            <p>Thank you for your business!</p>
          </div>
          <div class="content">
            <div class="invoice-details">
              <h2>Invoice Details</h2>
              <p><strong>Invoice ID:</strong> ${invoice._id}</p>
              <p><strong>Date:</strong> ${new Date(invoice.createdAt).toLocaleDateString()}</p>
              <p><strong>Status:</strong> ${invoice.status || 'draft'}</p>
            </div>

            <table class="table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th style="text-align: center;">Hours</th>
                  <th style="text-align: center;">Rate</th>
                  <th style="text-align: right;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${lineItemsHtml}
              </tbody>
            </table>

            <div class="total">
              <strong>Total: $${invoice.total.toFixed(2)}</strong>
            </div>

            <div style="text-align: center;">
              <a href="${paymentLink}" class="button">Pay Now</a>
            </div>

            <p style="margin-top: 30px; font-size: 14px; color: #666;">
              This invoice was generated by PopTask. If you have any questions, please contact us.
            </p>
          </div>
          <div class="footer">
            <p>© 2025 PopTask. All rights reserved.</p>
            <p>This invoice was sent via PopTask</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Invoice #${invoice._id}

      Date: ${new Date(invoice.createdAt).toLocaleDateString()}
      Status: ${invoice.status || 'draft'}

      Line Items:
      ${invoice.lineItems && invoice.lineItems.length > 0
        ? invoice.lineItems.map(item =>
            `${item.description || 'Service'}: ${formatHoursToTime(item.hours || 0)} @ $${item.rate || 0}/h = $${((item.hours || 0) * (item.rate || 0)).toFixed(2)}`
          ).join('\n')
        : 'No line items'
      }

      Total: $${invoice.total.toFixed(2)}

      Pay Now: ${paymentLink}

      © 2025 PopTask. All rights reserved.
    `
  };
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendSharedAccessEmail,
  sendCompanyVerificationEmail,
  sendFeedbackEmail,
  sendProWelcomeEmail,
  sendInvoiceEmail
};
