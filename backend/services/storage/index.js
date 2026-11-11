const GridFSStorageProvider = require('./GridFSStorageProvider');
const LocalStorageProvider = require('./LocalStorageProvider');
const S3StorageProvider = require('./S3StorageProvider');

let instance = null;

function getStorageProvider(preferred = null) {
  const choice = preferred || process.env.STORAGE_PROVIDER || 'gridfs';

  if (choice === 's3') {
    const s3 = new S3StorageProvider();
    if (s3.isConfigured()) return s3;
    console.warn('[Storage] S3 configured as preferred but credentials missing. Falling back to GridFS/Local.');
  }

  if (choice === 'local') {
    return new LocalStorageProvider();
  }

  // Default is GridFS if DB is connected, otherwise LocalStorageProvider
  try {
    const mongoose = require('mongoose');
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      return new GridFSStorageProvider();
    }
    return new LocalStorageProvider();
  } catch (err) {
    return new LocalStorageProvider();
  }
}

function getDefaultStorage() {
  if (!instance) {
    instance = getStorageProvider();
  }
  return instance;
}

module.exports = {
  getStorageProvider,
  getDefaultStorage,
  GridFSStorageProvider,
  LocalStorageProvider,
  S3StorageProvider
};
