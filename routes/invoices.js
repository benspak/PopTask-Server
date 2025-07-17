const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const { authenticate } = require('../middleware/auth');
const { createPaymentLink } = require('../services/stripeService');
const { sendInvoiceEmail } = require('../services/emailService');

router.get('/', authenticate, async (req, res) => {
  try {
    const invoices = await Invoice.find({ createdBy: req.user._id }).populate('clientId projectId');
    res.json({
      success: true,
      data: invoices
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.post('/', authenticate, async (req, res) => {
  try {
    const { clientId, projectId, lineItems, total } = req.body;

    // Handle "general" projectId case - set to null for general tasks
    const processedProjectId = (projectId === '' || projectId === 'general') ? null : projectId;

    const invoice = new Invoice({
      clientId: clientId === '' ? null : clientId,
      projectId: processedProjectId,
      lineItems,
      total,
      createdBy: req.user._id
    });
    const savedInvoice = await invoice.save();
    res.status(201).json({
      success: true,
      data: savedInvoice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, createdBy: req.user._id }).populate('clientId projectId');
    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }
    res.json({
      success: true,
      data: invoice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.put('/:id', authenticate, async (req, res) => {
  try {
    const { clientId, projectId, lineItems, total, status, stripePaymentLink } = req.body;
    const updateData = {};

    // Only update fields that are provided
    if (clientId !== undefined) updateData.clientId = clientId === '' ? null : clientId;
    if (projectId !== undefined) {
      // Handle "general" projectId case - set to null for general tasks
      updateData.projectId = (projectId === '' || projectId === 'general') ? null : projectId;
    }
    if (lineItems !== undefined) updateData.lineItems = lineItems;
    if (total !== undefined) updateData.total = total;
    if (status !== undefined) updateData.status = status;
    if (stripePaymentLink !== undefined) updateData.stripePaymentLink = stripePaymentLink;

    const invoice = await Invoice.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      updateData,
      { new: true }
    ).populate('clientId projectId');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }
    res.json({
      success: true,
      data: invoice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const invoice = await Invoice.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }
    res.json({
      success: true,
      message: 'Invoice deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.post('/:id/payment-link', authenticate, async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }
    const url = await createPaymentLink(invoice);
    invoice.stripePaymentLink = url;
    invoice.status = 'sent';
    await invoice.save();
    res.json({
      success: true,
      data: { url }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.post('/:id/send-email', authenticate, async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, createdBy: req.user._id }).populate('clientId');
    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }

    // Check if client has email
    if (!invoice.clientId || !invoice.clientId.email) {
      return res.status(400).json({
        success: false,
        error: 'Client email is required to send invoice'
      });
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

    res.json({
      success: true,
      message: 'Invoice sent successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to send invoice email',
      message: error.message
    });
  }
});

module.exports = router;
