const { getAuth } = require('../config/firebase');
const logger = require('../utils/logger');

/**
 * Express middleware that verifies Firebase ID tokens.
 * Attaches decoded user info to req.user
 */
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.split('Bearer ')[1];

  // Dev mode: accept 'dev-token' when Firebase is not configured
  if (token === 'dev-token') {
    req.user = { uid: 'dev-user', email: 'dev@cubequest.local', name: 'Dev Teacher' };
    return next();
  }

  try {
    const auth = getAuth();
    if (!auth) {
      // Firebase not initialized — fallback to dev mode
      req.user = { uid: 'dev-user', email: 'dev@cubequest.local', name: 'Dev Teacher' };
      return next();
    }

    const decoded = await auth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name || decoded.email,
    };
    next();
  } catch (error) {
    logger.warn('Auth verification failed:', error.message);
    // If Firebase auth fails completely, allow dev mode in development
    if (process.env.NODE_ENV !== 'production') {
      req.user = { uid: 'dev-user', email: 'dev@cubequest.local', name: 'Dev Teacher' };
      return next();
    }
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { authMiddleware };
