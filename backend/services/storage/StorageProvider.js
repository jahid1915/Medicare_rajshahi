/**
 * Abstract Base Class for Persistent Storage Providers
 */
class StorageProvider {
  /**
   * Upload binary data to permanent storage
   * @param {string} storageKey - Unique storage key (e.g. medicines/eye-preparations/drylief/abc123/original.webp)
   * @param {Buffer} buffer - File buffer
   * @param {string} mimeType - MIME type
   * @param {Object} metadata - Metadata (checksum, width, height, etc.)
   * @returns {Promise<{ storageKey: string, url: string, checksum: string, size: number }>}
   */
  async upload(storageKey, buffer, mimeType, metadata = {}) {
    throw new Error('upload() must be implemented by storage provider');
  }

  /**
   * Retrieve binary file buffer from storage
   * @param {string} storageKey
   * @returns {Promise<Buffer>}
   */
  async get(storageKey) {
    throw new Error('get() must be implemented by storage provider');
  }

  /**
   * Check if file exists in storage
   * @param {string} storageKey
   * @returns {Promise<boolean>}
   */
  async exists(storageKey) {
    throw new Error('exists() must be implemented by storage provider');
  }

  /**
   * Get metadata and verify file
   * @param {string} storageKey
   * @returns {Promise<{ size: number, mimeType: string, checksum: string, lastModified: Date }>}
   */
  async getMetadata(storageKey) {
    throw new Error('getMetadata() must be implemented by storage provider');
  }

  /**
   * Return serving URL for a given storage key
   * @param {string} storageKey
   * @returns {string}
   */
  getUrl(storageKey) {
    throw new Error('getUrl() must be implemented by storage provider');
  }

  /**
   * Delete object from storage
   * @param {string} storageKey
   * @returns {Promise<boolean>}
   */
  async delete(storageKey) {
    throw new Error('delete() must be implemented by storage provider');
  }
}

module.exports = StorageProvider;

