const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const { authenticate } = require('../middleware/auth');
const { createPaymentLink } = require('../services/stripeService');
const { sendInvoiceEmail } = require('../services/emailService');

router.get('/', authenticate, async (req, res) => {
  try {
    const invoices = await Invoice.find({ createdBy: req.user._id }).populate('clientId projectId');
    res.json(invoices);
  } catch (error) {
    console.error('Error fetching invoices:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});
router.post('/', authenticate, async (req, res) => {
  const { clientId, projectId, lineItems, total } = req.body;
  const invoice = new Invoice({
    clientId,
    projectId,
    lineItems,
    total,
    createdBy: req.user._id
  });
  await invoice.save();
  res.status(201).json(invoice);
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    console.log('Fetching invoice:', req.params.id, 'for user:', req.user._id);
    const invoice = await Invoice.findOne({ _id: req.params.id, createdBy: req.user._id }).populate('clientId projectId');
    if (!invoice) {
      console.log('Invoice not found');
      return res.status(404).json({ error: 'Invoice not found' });
    }
    console.log('Invoice found:', invoice._id);
    res.json(invoice);
  } catch (error) {
    console.error('Error fetching invoice:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { clientId, projectId, lineItems, total, status, stripePaymentLink } = req.body;
    const updateData = {};

    // Only update fields that are provided
    if (clientId !== undefined) updateData.clientId = clientId;
    if (projectId !== undefined) updateData.projectId = projectId;
    if (lineItems !== undefined) updateData.lineItems = lineItems;
    if (total !== undefined) updateData.total = total;
    if (status !== undefined) updateData.status = status;
    if (stripePaymentLink !== undefined) updateData.stripePaymentLink = stripePaymentLink;

    const invoice = await Invoice.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      updateData,
      { new: true }
    ).populate('clientId projectId');

    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    res.json(invoice);
  } catch (error) {
    console.error('Error updating invoice:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const invoice = await Invoice.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    res.json({ message: 'Invoice deleted successfully' });
  } catch (error) {
    console.error('Error deleting invoice:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});
router.post('/:id/payment-link', authenticate, async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
  const url = await createPaymentLink(invoice);
  invoice.stripePaymentLink = url;
  invoice.status = 'sent';
  await invoice.save();
  res.json({ url });
});
router.post('/:id/send-email', authenticate, async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, createdBy: req.user._id }).populate('clientId');
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    // Check if client has email
    if (!invoice.clientId || !invoice.clientId.email) {
      return res.status(400).json({ error: 'Client email is required to send invoice' });
    }

    // Create payment link if it doesn't exist
    if (!invoice.stripePaymentLink) {
      const url = await createPaymentLink(invoice);
      invoice.stripePaymentLink = url;
      invoice.status = 'sent';
      await invoice.save();
    }

    await sendInvoiceEmail({
      to: invoice.clientId.email,
      invoice,
      paymentLink: invoice.stripePaymentLink
    });

    res.json({ success: true, message: 'Invoice sent successfully' });
  } catch (error) {
    console.error('Error sending invoice email:', error);
    res.status(500).json({ error: 'Failed to send invoice email', message: error.message });
  }
});
// Diagnostic endpoint (remove in production)
router.get('/debug/:id', async (req, res) => {
  try {
    console.log('Debug: Checking invoice existence:', req.params.id);
    const invoice = await Invoice.findById(req.params.id).populate('clientId projectId');
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found', id: req.params.id });
    }
    res.json({
      exists: true,
      invoice: {
        id: invoice._id,
        clientId: invoice.clientId,
        projectId: invoice.projectId,
        createdBy: invoice.createdBy,
        status: invoice.status
      }
    });
  } catch (error) {
    console.error('Debug error:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

module.exports = router;
