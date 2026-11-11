const mongoose = require('mongoose');
const crypto = require('crypto');
const StorageProvider = require('./StorageProvider');

class GridFSStorageProvider extends StorageProvider {
  constructor(options = {}) {
    super();
    this.bucketName = options.bucketName || 'medicine_images';
    this._bucket = null;
    this.baseUrl = options.baseUrl || '/api/medicines/storage';
    this._localFallback = null;
  }

  getLocalFallback() {
    if (!this._localFallback) {
      const LocalStorageProvider = require('./LocalStorageProvider');
      this._localFallback = new LocalStorageProvider({ baseUrl: this.baseUrl });
    }
    return this._localFallback;
  }

  getBucket() {
    if (!this._bucket) {
      if (!mongoose.connection || mongoose.connection.readyState !== 1) {
        return null;
      }
      this._bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
        bucketName: this.bucketName
      });
    }
    return this._bucket;
  }

  async upload(storageKey, buffer, mimeType = 'image/webp', metadata = {}) {
    const bucket = this.getBucket();
    if (!bucket) {
      return this.getLocalFallback().upload(storageKey, buffer, mimeType, metadata);
    }
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    // Check if an existing file with this filename/key already exists
    const existing = await bucket.find({ filename: normalizedKey }).toArray();
    for (const file of existing) {
      try {
        await bucket.delete(file._id);
      } catch (_) {}
    }

    return new Promise((resolve, reject) => {
      const uploadStream = bucket.openUploadStream(normalizedKey, {
        contentType: mimeType,
        metadata: {
          ...metadata,
          checksumSha256: checksum,
          uploadedAt: new Date()
        }
      });

      uploadStream.on('error', reject);
      uploadStream.on('finish', () => {
        resolve({
          storageProvider: 'gridfs',
          storageKey: normalizedKey,
          url: this.getUrl(normalizedKey),
          checksum,
          size: buffer.length,
          mimeType,
          id: uploadStream.id
        });
      });

      uploadStream.end(buffer);
    });
  }

  async get(storageKey) {
    const bucket = this.getBucket();
    if (!bucket) return this.getLocalFallback().get(storageKey);
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const files = await bucket.find({ filename: normalizedKey }).sort({ uploadDate: -1 }).limit(1).toArray();
    if (!files || files.length === 0) {
      // Check fallback before failing
      if (this.getLocalFallback().exists(storageKey)) {
        return this.getLocalFallback().get(storageKey);
      }
      throw new Error(`File not found in GridFS: ${normalizedKey}`);
    }

    return new Promise((resolve, reject) => {
      const chunks = [];
      const downloadStream = bucket.openDownloadStream(files[0]._id);
      downloadStream.on('data', chunk => chunks.push(chunk));
      downloadStream.on('error', reject);
      downloadStream.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  async exists(storageKey) {
    try {
      const bucket = this.getBucket();
      if (!bucket) return this.getLocalFallback().exists(storageKey);
      const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
      const files = await bucket.find({ filename: normalizedKey }).limit(1).toArray();
      if (files.length > 0) return true;
      return this.getLocalFallback().exists(storageKey);
    } catch (_) {
      return false;
    }
  }

  async getMetadata(storageKey) {
    const bucket = this.getBucket();
    if (!bucket) return this.getLocalFallback().getMetadata(storageKey);
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const files = await bucket.find({ filename: normalizedKey }).sort({ uploadDate: -1 }).limit(1).toArray();
    if (!files || files.length === 0) {
      if (await this.getLocalFallback().exists(storageKey)) {
        return this.getLocalFallback().getMetadata(storageKey);
      }
      throw new Error(`File not found in GridFS: ${normalizedKey}`);
    }
    const file = files[0];
    return {
      size: file.length,
      mimeType: file.contentType || 'image/webp',
      checksum: file.metadata?.checksumSha256 || null,
      lastModified: file.uploadDate,
      metadata: file.metadata
    };
  }

  getUrl(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    return `${this.baseUrl}/${normalizedKey}`;
  }

  async delete(storageKey) {
    try {
      const bucket = this.getBucket();
      const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
      const files = await bucket.find({ filename: normalizedKey }).toArray();
      for (const file of files) {
        await bucket.delete(file._id);
      }
      return true;
    } catch (_) {
      return false;
    }
  }
}

module.exports = GridFSStorageProvider;
