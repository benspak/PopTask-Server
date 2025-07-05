const crypto = require('crypto');

/**
 * Generate a unique share token
 * @returns {string} A unique share token
 */
function generateShareToken() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Generate a share URL
 * @param {string} type - The type of resource ('task' or 'project')
 * @param {string} token - The share token
 * @returns {string} The complete share URL
 */
function generateShareUrl(type, token) {
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  return `${baseUrl}/shared/${type}/${token}`;
}

/**
 * Check if a share permission is valid
 * @param {string} permission - The permission to validate
 * @returns {boolean} True if valid, false otherwise
 */
function isValidSharePermission(permission) {
  return ['readonly', 'editable'].includes(permission);
}

/**
 * Validate username format
 * @param {string} username - The username to validate
 * @returns {boolean} True if valid username format, false otherwise
 */
function isValidUsername(username) {
  const usernameRegex = /^[a-zA-Z0-9_-]{3,30}$/;
  return usernameRegex.test(username);
}

/**
 * Validate email format
 * @param {string} email - The email to validate
 * @returns {boolean} True if valid email format, false otherwise
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate and normalize usernames
 * @param {string[]} usernames - Array of usernames
 * @returns {string[]} Array of valid, normalized usernames
 */
function validateAndNormalizeUsernames(usernames) {
  if (!Array.isArray(usernames)) {
    return [];
  }

  return usernames
    .filter(username => username && typeof username === 'string')
    .map(username => username.trim().toLowerCase())
    .filter(username => isValidUsername(username));
}

/**
 * Validate and normalize email addresses
 * @param {string[]} emails - Array of email addresses
 * @returns {string[]} Array of valid, normalized email addresses
 */
function validateAndNormalizeEmails(emails) {
  if (!Array.isArray(emails)) {
    return [];
  }

  return emails
    .filter(email => email && typeof email === 'string')
    .map(email => email.trim().toLowerCase())
    .filter(email => isValidEmail(email));
}

/**
 * Check if a user can add more usernames to shared content based on their user type
 * @param {string} userType - The user's type ('basic', 'pro', 'admin')
 * @param {number} currentCount - Current number of shared usernames
 * @param {number} newCount - Number of new usernames to add
 * @returns {object} Object with canShare boolean and limit info
 */
function checkSharingLimits(userType, currentCount, newCount) {
  const limits = {
    basic: 3,
    pro: Infinity,
    admin: Infinity
  };

  const limit = limits[userType] || limits.basic;
  const totalCount = currentCount + newCount;
  const canShare = totalCount <= limit;

  return {
    canShare,
    limit,
    currentCount,
    newCount,
    totalCount,
    unlimited: limit === Infinity,
    remaining: limit === Infinity ? null : Math.max(0, limit - currentCount)
  };
}

module.exports = {
  generateShareToken,
  generateShareUrl,
  isValidSharePermission,
  isValidUsername,
  isValidEmail,
  validateAndNormalizeUsernames,
  validateAndNormalizeEmails,
  checkSharingLimits
};
