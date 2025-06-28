const crypto = require('crypto');

/**
 * Generate a unique share token
 * @returns {string} A unique 32-character token
 */
function generateShareToken() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Generate a share URL for a task or project
 * @param {string} type - 'task' or 'project'
 * @param {string} shareToken - The share token
 * @param {string} baseUrl - The base URL of the application
 * @returns {string} The complete share URL
 */
function generateShareUrl(type, shareToken, baseUrl = '') {
  const base = baseUrl || process.env.FRONTEND_URL || 'http://localhost:5173';
  return `${base}/shared/${type}/${shareToken}`;
}

/**
 * Validate share permission
 * @param {string} permission - The permission to validate
 * @returns {boolean} True if valid, false otherwise
 */
function isValidSharePermission(permission) {
  return ['readonly', 'editable'].includes(permission);
}

module.exports = {
  generateShareToken,
  generateShareUrl,
  isValidSharePermission
};
