const admin = require('firebase-admin');
const path = require('path');
const env = require('./env');
const logger = require('../utils/logger');

let db;

function initializeFirebase() {
  try {
    const serviceAccountPath = path.resolve(env.firebaseServiceAccountPath);
    const serviceAccount = require(serviceAccountPath);

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });

    db = admin.firestore();
    logger.info('✅ Firebase initialized successfully');
  } catch (error) {
    logger.error('❌ Firebase initialization failed:', error.message);
    logger.warn('⚠️  Running without Firebase — using in-memory storage for development');
    db = null;
  }
}

function getDb() {
  return db;
}

function getAuth() {
  return admin.auth();
}

module.exports = { initializeFirebase, getDb, getAuth };
