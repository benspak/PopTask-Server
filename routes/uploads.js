const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const Task = require('../models/Task');
const User = require('../models/User');
const router = express.Router();

// Configure multer for memory storage (files will be stored in DB)
const storage = multer.memoryStorage();

// File filter to allow only specific file types
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'text/plain',           // .txt
    'application/msword',   // .doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'text/csv',             // .csv
    'application/pdf',      // .pdf
    'image/png',            // .png
    'image/jpeg',           // .jpg, .jpeg
    'image/jpg'             // .jpg
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only .txt, .doc, .docx, .csv, .pdf, .png, .jpg, .jpeg files are allowed.'), false);
  }
};

// Configure multer for task file uploads (10MB limit)
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Configure multer for avatar uploads (5MB limit)
const avatarUpload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    // Only allow image files for avatars
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, or GIF images are allowed for avatars.'), false);
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit for avatars
  }
});

// Configure multer for company logo uploads (5MB limit)
const logoUpload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    // Only allow image files for logos
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, or WebP images are allowed for logos.'), false);
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit for logos
  }
});

// Function to calculate file hash from buffer
const calculateFileHash = (buffer) => {
  const hash = crypto.createHash('md5');
  hash.update(buffer);
  return hash.digest('hex');
};

// Function to check for duplicate files
const checkForDuplicateFile = async (taskId, fileHash, originalName) => {
  try {
    const task = await Task.findById(taskId);
    if (!task || !task.fileAttachments) {
      return null;
    }

    // Check for duplicate by hash (same content)
    const duplicateByHash = task.fileAttachments.find(file => file.hash === fileHash);
    if (duplicateByHash) {
      return {
        type: 'content',
        file: duplicateByHash,
        message: 'A file with identical content already exists'
      };
    }

    // Check for duplicate by filename (same name)
    const duplicateByName = task.fileAttachments.find(file =>
      file.originalName.toLowerCase() === originalName.toLowerCase()
    );
    if (duplicateByName) {
      return {
        type: 'filename',
        file: duplicateByName,
        message: 'A file with the same name already exists'
      };
    }

    return null;
  } catch (error) {
    console.error('Error checking for duplicate files:', error);
    return null;
  }
};

// Utility function to handle errors consistently
const handleError = (error, res, operation = 'operation') => {
  console.error(`Error ${operation}:`, error.message);

  const isProduction = process.env.NODE_ENV === 'production';

  // Handle specific error types
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'Validation Error',
      message: 'Please check your input data and try again.'
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: 'Invalid Data',
      message: 'The provided data is not in the correct format.'
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      error: 'Duplicate Entry',
      message: 'This item already exists.'
    });
  }

  // Generic error response
  res.status(500).json({
    success: false,
    error: 'Server Error',
    message: isProduction
      ? 'Something went wrong. Please try again later.'
      : error.message
  });
};

// Upload avatar for user profile
router.post('/avatar', avatarUpload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No avatar uploaded'
      });
    }

    // Validate that it's an image
    if (!req.file.mimetype.startsWith('image/')) {
      return res.status(400).json({
        success: false,
        error: 'Only image files are allowed for avatars'
      });
    }

    // Generate unique filename for avatar
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = 'avatar-' + uniqueSuffix;

    // Convert buffer to base64 for storage in user profile
    const base64Image = req.file.buffer.toString('base64');
    const dataUrl = `data:${req.file.mimetype};base64,${base64Image}`;

    res.json({
      success: true,
      data: {
        filename: filename,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        dataUrl: dataUrl
      },
      message: 'Avatar uploaded successfully'
    });
  } catch (error) {
    handleError(error, res, 'uploading avatar');
  }
});

// Upload company logo
router.post('/logo', logoUpload.single('logo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No logo uploaded'
      });
    }

    // Validate that it's an image
    if (!req.file.mimetype.startsWith('image/')) {
      return res.status(400).json({
        success: false,
        error: 'Only image files are allowed for logos'
      });
    }

    // Generate unique filename for logo
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = 'logo-' + uniqueSuffix;

    // Convert buffer to base64 for storage in company profile
    const base64Image = req.file.buffer.toString('base64');
    const dataUrl = `data:${req.file.mimetype};base64,${base64Image}`;

    res.json({
      success: true,
      data: {
        filename: filename,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        dataUrl: dataUrl
      },
      message: 'Logo uploaded successfully'
    });
  } catch (error) {
    handleError(error, res, 'uploading logo');
  }
});

// Upload file for a specific task
router.post('/task/:taskId', upload.single('file'), async (req, res) => {
  try {
    const { taskId } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = 'file-' + uniqueSuffix;

    // Calculate file hash
    const fileHash = calculateFileHash(req.file.buffer);

    // Check for duplicate files
    const duplicateResult = await checkForDuplicateFile(taskId, fileHash, req.file.originalname);
    if (duplicateResult) {
      return res.status(400).json({
        success: false,
        error: duplicateResult.message,
        duplicateFile: duplicateResult.file
      });
    }

    // Filter out any existing file attachments that don't have data (old format)
    task.fileAttachments = task.fileAttachments.filter(file => file.data);

    // Add file attachment to task
    const fileAttachment = {
      filename: filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      data: req.file.buffer,
      hash: fileHash
    };

    task.fileAttachments.push(fileAttachment);
    await task.save();

    res.json({
      success: true,
      data: {
        filename: fileAttachment.filename,
        originalName: fileAttachment.originalName,
        mimetype: fileAttachment.mimetype,
        size: fileAttachment.size,
        hash: fileAttachment.hash
      },
      message: 'File uploaded successfully'
    });
  } catch (error) {
    handleError(error, res, 'uploading file');
  }
});

// Delete file from a task
router.delete('/task/:taskId/file/:filename', async (req, res) => {
  try {
    const { taskId, filename } = req.params;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

    // Find the file attachment
    const fileIndex = task.fileAttachments.findIndex(file => file.filename === filename);
    if (fileIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    const fileToDelete = task.fileAttachments[fileIndex];

    // Remove file from task
    task.fileAttachments.splice(fileIndex, 1);
    await task.save();

    res.json({
      success: true,
      message: 'File deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'deleting file');
  }
});

// Handle preflight requests for file serving
router.options('/files/:filename', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.status(200).end();
});

// Serve uploaded files
router.get('/files/:filename', async (req, res) => {
  try {
    const { filename } = req.params;

    // Find the file in any task's fileAttachments
    const task = await Task.findOne({
      'fileAttachments.filename': filename
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    // Find the specific file attachment
    const fileAttachment = task.fileAttachments.find(file => file.filename === filename);
    if (!fileAttachment) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    // Set appropriate headers including CORS
    res.set('Content-Type', fileAttachment.mimetype);
    res.set('Content-Disposition', `inline; filename="${fileAttachment.originalName}"`);
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    // Send the file data
    res.send(fileAttachment.data);
  } catch (error) {
    handleError(error, res, 'serving file');
  }
});

module.exports = router;
