const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { getDefaultStorage } = require('./storage');
const MedicineImage = require('../models/MedicineImage');

class ImageProcessingService {
  constructor(storageProvider = null) {
    this.storage = storageProvider || getDefaultStorage();
  }

  /**
   * Calculate SHA-256 of buffer or file
   */
  calculateChecksum(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * Validate image buffer signature, dimensions, and decode capability
   */
  async validateImageBuffer(buffer) {
    if (!buffer || buffer.length === 0) {
      throw new Error('Image buffer is empty');
    }

    try {
      const meta = await sharp(buffer).metadata();
      if (!meta.width || !meta.height) {
        throw new Error('Image dimensions could not be read');
      }
      return {
        valid: true,
        width: meta.width,
        height: meta.height,
        format: meta.format,
        channels: meta.channels,
        size: buffer.length
      };
    } catch (err) {
      throw new Error(`Corrupted or invalid image data: ${err.message}`);
    }
  }

  /**
   * Extract product packaging from a screenshot or use provided high-res asset
   */
  async extractProductPackaging(screenshotPathOrBuffer, options = {}) {
    let sourceBuffer;
    if (typeof screenshotPathOrBuffer === 'string') {
      if (!fs.existsSync(screenshotPathOrBuffer)) {
        throw new Error(`Source screenshot not found: ${screenshotPathOrBuffer}`);
      }
      sourceBuffer = fs.readFileSync(screenshotPathOrBuffer);
    } else {
      sourceBuffer = screenshotPathOrBuffer;
    }

    const sourceMeta = await this.validateImageBuffer(sourceBuffer);
    const sourceChecksum = this.calculateChecksum(sourceBuffer);

    // If custom bounding box provided (from AI vision / manual review)
    let cropBox;
    if (options.cropBox && options.cropBox.width > 20 && options.cropBox.height > 20) {
      cropBox = options.cropBox;
    } else {
      // Standard Arogga desktop layout crop box for product photo gallery container
      // Screenshot is typically 1440px wide; product packaging is centered at top left
      const left = Math.round(sourceMeta.width * (70 / 1440));
      const top = Math.min(165, Math.round(sourceMeta.height * 0.02));
      const width = Math.min(Math.round(sourceMeta.width * (480 / 1440)), sourceMeta.width - left);
      const height = Math.min(350, sourceMeta.height - top);
      cropBox = { left, top, width, height };
    }

    // Extract candidate region to analyze pixel bounding box
    let masterBuffer;
    let finalCrop = { ...cropBox };

    try {
      const candidateRaw = await sharp(sourceBuffer)
        .extract(cropBox)
        .raw()
        .toBuffer({ resolveWithObject: true });

      const { data, info } = candidateRaw;
      let minX = info.width, maxX = 0, minY = info.height, maxY = 0;

      for (let y = 0; y < info.height; y++) {
        for (let x = 0; x < info.width; x++) {
          const idx = (y * info.width + x) * info.channels;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          // Detect non-white pixels
          if (r < 242 || g < 242 || b < 242) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      // If a distinct object was detected inside candidate area
      if (maxX > minX && maxY > minY && (maxX - minX > 25) && (maxY - minY > 25)) {
        const pad = 10;
        const x0 = Math.max(0, minX - pad);
        const y0 = Math.max(0, minY - pad);
        const w = Math.min(info.width - x0, maxX - minX + 1 + pad * 2);
        const h = Math.min(info.height - y0, maxY - minY + 1 + pad * 2);

        finalCrop = {
          left: Math.max(0, cropBox.left + x0),
          top: Math.max(0, cropBox.top + y0),
          width: Math.min(w, sourceMeta.width - (cropBox.left + x0)),
          height: Math.min(h, sourceMeta.height - (cropBox.top + y0))
        };
      }

      masterBuffer = await sharp(sourceBuffer)
        .extract(finalCrop)
        .webp({ quality: 95, lossless: false })
        .toBuffer();
    } catch (_) {
      // Fallback to initial cropBox
      masterBuffer = await sharp(sourceBuffer)
        .extract(cropBox)
        .webp({ quality: 95 })
        .toBuffer();
    }

    const masterMeta = await this.validateImageBuffer(masterBuffer);

    // Check if result is reasonable packaging image
    const isReasonable = masterMeta.width >= 30 && masterMeta.height >= 30;

    return {
      masterBuffer,
      masterMeta,
      sourceChecksum,
      isReasonable,
      cropBox: finalCrop
    };
  }

  /**
   * Generate detail (600x600) and thumbnail (300x300) webp images fitted cleanly on white background
   */
  async generateDerivatives(masterBuffer) {
    const detailBuffer = await sharp(masterBuffer)
      .resize(600, 600, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .webp({ quality: 90 })
      .toBuffer();

    const thumbnailBuffer = await sharp(masterBuffer)
      .resize(300, 300, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .webp({ quality: 85 })
      .toBuffer();

    const [detailMeta, thumbnailMeta] = await Promise.all([
      this.validateImageBuffer(detailBuffer),
      this.validateImageBuffer(thumbnailBuffer)
    ]);

    return {
      detail: { buffer: detailBuffer, meta: detailMeta, checksum: this.calculateChecksum(detailBuffer) },
      thumbnail: { buffer: thumbnailBuffer, meta: thumbnailMeta, checksum: this.calculateChecksum(thumbnailBuffer) }
    };
  }

  /**
   * Permanently archive medicine packaging images into persistent storage
   * Returns complete verified image records with storage keys and checksums
   */
  async archiveMedicineImages({
    medicineId,
    categorySlug,
    medicineSlug,
    screenshotPathOrBuffer,
    sourceUrl = null,
    highResBuffer = null,
    acquisitionMethod = 'screenshot_crop'
  }) {
    let masterBuffer;
    let masterMeta;
    let sourceChecksum = null;

    if (highResBuffer) {
      masterBuffer = await sharp(highResBuffer).webp({ quality: 95 }).toBuffer();
      masterMeta = await this.validateImageBuffer(masterBuffer);
      sourceChecksum = this.calculateChecksum(highResBuffer);
    } else {
      const extracted = await this.extractProductPackaging(screenshotPathOrBuffer);
      masterBuffer = extracted.masterBuffer;
      masterMeta = extracted.masterMeta;
      sourceChecksum = extracted.sourceChecksum;
      if (!extracted.isReasonable) {
        acquisitionMethod = 'screenshot_crop_uncertain';
      }
    }

    const masterChecksum = this.calculateChecksum(masterBuffer);
    const derivatives = await this.generateDerivatives(masterBuffer);

    // Collision-resistant deterministic storage keys
    const baseKey = `medicines/${categorySlug}/${medicineSlug}/${masterChecksum.slice(0, 12)}`;
    const originalKey = `${baseKey}/original.webp`;
    const detailKey = `${baseKey}/detail.webp`;
    const thumbnailKey = `${baseKey}/thumbnail.webp`;

    // Upload all 3 variants to persistent storage
    const [origUpload, detailUpload, thumbUpload] = await Promise.all([
      this.storage.upload(originalKey, masterBuffer, 'image/webp', {
        medicineSlug,
        categorySlug,
        role: 'original',
        width: masterMeta.width,
        height: masterMeta.height
      }),
      this.storage.upload(detailKey, derivatives.detail.buffer, 'image/webp', {
        medicineSlug,
        categorySlug,
        role: 'detail',
        width: derivatives.detail.meta.width,
        height: derivatives.detail.meta.height
      }),
      this.storage.upload(thumbnailKey, derivatives.thumbnail.buffer, 'image/webp', {
        medicineSlug,
        categorySlug,
        role: 'thumbnail',
        width: derivatives.thumbnail.meta.width,
        height: derivatives.thumbnail.meta.height
      })
    ]);

    // Independent verification: read back from storage and confirm integrity
    const [origVerified, detailVerified, thumbVerified] = await Promise.all([
      this.storage.get(originalKey),
      this.storage.get(detailKey),
      this.storage.get(thumbnailKey)
    ]);

    const vOrigSha = this.calculateChecksum(origVerified);
    const vDetailSha = this.calculateChecksum(detailVerified);
    const vThumbSha = this.calculateChecksum(thumbVerified);

    if (vOrigSha !== masterChecksum || vDetailSha !== derivatives.detail.checksum || vThumbSha !== derivatives.thumbnail.checksum) {
      throw new Error(`Independent image verification failed: checksum mismatch for ${medicineSlug}`);
    }

    // Persist records in MedicineImage collection if medicineId is provided
    const imageRecords = [];
    if (medicineId) {
      const roles = [
        { role: 'primary', key: originalKey, upload: origUpload, meta: masterMeta, sha: masterChecksum },
        { role: 'detail', key: detailKey, upload: detailUpload, meta: derivatives.detail.meta, sha: derivatives.detail.checksum },
        { role: 'thumbnail', key: thumbnailKey, upload: thumbUpload, meta: derivatives.thumbnail.meta, sha: derivatives.thumbnail.checksum }
      ];

      for (const item of roles) {
        const doc = await MedicineImage.findOneAndUpdate(
          { storage_key: item.key },
          {
            medicine_id: medicineId,
            category_slug: categorySlug,
            medicine_slug: medicineSlug,
            image_role: item.role,
            storage_provider: item.upload.storageProvider || 'gridfs',
            storage_key: item.key,
            url: item.upload.url,
            mime_type: 'image/webp',
            width: item.meta.width,
            height: item.meta.height,
            file_size: item.upload.size,
            checksum_sha256: item.sha,
            source_screenshot_checksum: sourceChecksum,
            source_url: sourceUrl,
            acquisition_method: acquisitionMethod,
            verification_status: 'verified',
            verified_at: new Date()
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        imageRecords.push(doc);
      }
    }

    return {
      verified: true,
      masterChecksum,
      primary: {
        storageKey: originalKey,
        url: origUpload.url,
        width: masterMeta.width,
        height: masterMeta.height,
        mimeType: 'image/webp',
        checksumSha256: masterChecksum,
        verificationStatus: 'verified'
      },
      detailUrl: detailUpload.url,
      thumbnailUrl: thumbUpload.url,
      gallery: [
        { role: 'detail', storageKey: detailKey, url: detailUpload.url, checksumSha256: derivatives.detail.checksum },
        { role: 'thumbnail', storageKey: thumbnailKey, url: thumbUpload.url, checksumSha256: derivatives.thumbnail.checksum }
      ],
      imageRecords
    };
  }
}

module.exports = ImageProcessingService;

