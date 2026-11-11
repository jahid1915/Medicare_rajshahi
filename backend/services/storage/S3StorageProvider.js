const crypto = require('crypto');
const StorageProvider = require('./StorageProvider');

class S3StorageProvider extends StorageProvider {
  constructor(options = {}) {
    super();
    this.bucket = options.bucket || process.env.S3_BUCKET || process.env.AWS_S3_BUCKET;
    this.region = options.region || process.env.AWS_REGION || 'us-east-1';
    this.endpoint = options.endpoint || process.env.S3_ENDPOINT || null;
    this.publicUrlBase = options.publicUrlBase || process.env.S3_PUBLIC_URL || null;
    this.accessKeyId = options.accessKeyId || process.env.AWS_ACCESS_KEY_ID;
    this.secretAccessKey = options.secretAccessKey || process.env.AWS_SECRET_ACCESS_KEY;
    this.fallbackLocal = null;
  }

  isConfigured() {
    return Boolean(this.bucket && (this.accessKeyId || this.endpoint));
  }

  async upload(storageKey, buffer, mimeType = 'image/webp', metadata = {}) {
    if (!this.isConfigured()) {
      throw new Error('S3 Storage is not fully configured (missing S3_BUCKET / AWS credentials)');
    }
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    // If @aws-sdk/client-s3 is available, use it; otherwise fallback or http request
    let s3Client;
    try {
      const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
      s3Client = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey
        }
      });
      await s3Client.send(new PutObjectCommand({
        Bucket: this.bucket,
        Key: normalizedKey,
        Body: buffer,
        ContentType: mimeType,
        Metadata: {
          checksumSha256: checksum,
          ...metadata
        }
      }));
    } catch (err) {
      throw new Error(`S3 upload failed: ${err.message}`);
    }

    return {
      storageProvider: 's3',
      storageKey: normalizedKey,
      url: this.getUrl(normalizedKey),
      checksum,
      size: buffer.length,
      mimeType
    };
  }

  async get(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
    const s3Client = new S3Client({
      region: this.region,
      endpoint: this.endpoint,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey
      }
    });

    const res = await s3Client.send(new GetObjectCommand({
      Bucket: this.bucket,
      Key: normalizedKey
    }));

    const chunks = [];
    for await (const chunk of res.Body) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async exists(storageKey) {
    try {
      const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
      const { S3Client, HeadObjectCommand } = require('@aws-sdk/client-s3');
      const s3Client = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey
        }
      });
      await s3Client.send(new HeadObjectCommand({
        Bucket: this.bucket,
        Key: normalizedKey
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  async getMetadata(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const { S3Client, HeadObjectCommand } = require('@aws-sdk/client-s3');
    const s3Client = new S3Client({
      region: this.region,
      endpoint: this.endpoint,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey
      }
    });
    const res = await s3Client.send(new HeadObjectCommand({
      Bucket: this.bucket,
      Key: normalizedKey
    }));
    return {
      size: res.ContentLength,
      mimeType: res.ContentType || 'image/webp',
      checksum: res.Metadata?.checksumsha256 || null,
      lastModified: res.LastModified
    };
  }

  getUrl(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    if (this.publicUrlBase) {
      return `${this.publicUrlBase.replace(/\/+$/, '')}/${normalizedKey}`;
    }
    return `/api/medicines/storage/${normalizedKey}`;
  }

  async delete(storageKey) {
    const normalizedKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
    const s3Client = new S3Client({
      region: this.region,
      endpoint: this.endpoint,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey
      }
    });
    await s3Client.send(new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: normalizedKey
    }));
    return true;
  }
}

module.exports = S3StorageProvider;

