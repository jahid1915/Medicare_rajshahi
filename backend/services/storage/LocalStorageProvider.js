const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const StorageProvider = require('./StorageProvider');

class LocalStorageProvider extends StorageProvider {
  constructor(options = {}) {
    super();
    this.rootDir = path.resolve(options.rootDir || process.env.MEDICINE_STORAGE_DIR || path.join(__dirname, '../../public/storage'));
    this.baseUrl = options.baseUrl || '/api/medicines/storage';
    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
    }
  }

  _resolvePath(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const safePath = path.join(this.rootDir, ...normalizedKey.split('/'));
    // Guard against path traversal
    if (!safePath.startsWith(this.rootDir)) {
      throw new Error(`Invalid storage path: ${storageKey}`);
    }
    return safePath;
  }

  async upload(storageKey, buffer, mimeType = 'image/webp', metadata = {}) {
    const fullPath = this._resolvePath(storageKey);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(fullPath, buffer);
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    // Optionally write metadata sidecar
    const metaPath = `${fullPath}.meta.json`;
    fs.writeFileSync(metaPath, JSON.stringify({
      storageKey,
      mimeType,
      checksumSha256: checksum,
      size: buffer.length,
      uploadedAt: new Date().toISOString(),
      ...metadata
    }, null, 2));

    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    return {
      storageProvider: 'local',
      storageKey: normalizedKey,
      url: this.getUrl(normalizedKey),
      checksum,
      size: buffer.length,
      mimeType,
      path: fullPath
    };
  }

  async get(storageKey) {
    const fullPath = this._resolvePath(storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found in local storage: ${storageKey}`);
    }
    return fs.readFileSync(fullPath);
  }

  async exists(storageKey) {
    try {
      const fullPath = this._resolvePath(storageKey);
      return fs.existsSync(fullPath);
    } catch (_) {
      return false;
    }
  }

  async getMetadata(storageKey) {
    const fullPath = this._resolvePath(storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found in local storage: ${storageKey}`);
    }
    const stat = fs.statSync(fullPath);
    const metaPath = `${fullPath}.meta.json`;
    let sidecar = {};
    if (fs.existsSync(metaPath)) {
      try {
        sidecar = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      } catch (_) {}
    }
    const checksum = sidecar.checksumSha256 || crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
    return {
      size: stat.size,
      mimeType: sidecar.mimeType || 'image/webp',
      checksum,
      lastModified: stat.mtime,
      metadata: sidecar
    };
  }

  getUrl(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    return `${this.baseUrl}/${normalizedKey}`;
  }

  async delete(storageKey) {
    try {
      const fullPath = this._resolvePath(storageKey);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      const metaPath = `${fullPath}.meta.json`;
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      return true;
    } catch (_) {
      return false;
    }
  }
}

module.exports = LocalStorageProvider;

