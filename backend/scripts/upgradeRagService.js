const fs = require('fs');
const path = require('path');

const targetPath = path.resolve(__dirname, '../services/ragKnowledgeService.js');
let code = fs.readFileSync(targetPath, 'utf8');

// Insert the syncCollectionWithDeduplication method right after cosineSimilarity
const helperMethod = `
  /**
   * Generic High-Performance Synchronization Engine with Hash Deduplication and Deletion Handling
   */
  async syncCollectionWithDeduplication({
    entityType,
    sourceItems,
    getId,
    buildTitle,
    buildSummary,
    buildContent,
    buildEmbeddingText,
    buildMetadata,
    buildTags,
    sourceName,
    options = {}
  }) {
    const existing = await RagKnowledgeChunk.find({ entityType }).select('entityId hash isActive').lean();
    const existingMap = new Map(existing.map(c => [c.entityId, c]));

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const activeIds = [];
    const ops = [];

    for (const item of sourceItems) {
      const id = String(getId(item));
      activeIds.push(id);

      const content = buildContent(item);
      const hash = this.computeHash(content);
      const existingChunk = existingMap.get(id);

      if (!options.force && existingChunk && existingChunk.hash === hash && existingChunk.isActive) {
        skipped++;
        continue;
      }

      if (existingChunk) updated++;
      else created++;

      const title = buildTitle(item);
      const summary = buildSummary(item);
      const embeddingText = buildEmbeddingText(item);
      const embedding = this.generateDeterministicVector(embeddingText);
      const metadata = buildMetadata(item);
      const tags = buildTags(item);

      ops.push({
        updateOne: {
          filter: { entityType, entityId: id },
          update: {
            $set: {
              title,
              summary,
              content,
              embedding,
              metadata,
              tags,
              source: sourceName,
              hash,
              isActive: true,
              lastSyncedAt: new Date()
            }
          },
          upsert: true
        }
      });
    }

    if (ops.length > 0) {
      // Chunk bulkWrite in batches of 500 for safety across Atlas
      for (let i = 0; i < ops.length; i += 500) {
        const batch = ops.slice(i, i + 500);
        await RagKnowledgeChunk.bulkWrite(batch, { ordered: false });
      }
    }

    // Deactivation of deleted/deactivated source items
    let deactivated = 0;
    if (activeIds.length > 0) {
      const deactResult = await RagKnowledgeChunk.updateMany(
        { entityType, entityId: { $nin: activeIds }, isActive: true },
        { $set: { isActive: false, lastSyncedAt: new Date() } }
      );
      deactivated = deactResult.modifiedCount || 0;
    }

    return {
      category: entityType,
      totalSource: sourceItems.length,
      created,
      updated,
      skipped,
      deactivated,
      timestamp: new Date().toISOString()
    };
  }
`;

if (!code.includes('syncCollectionWithDeduplication')) {
  code = code.replace(
    '  cosineSimilarity(vecA, vecB) {\n    if (!vecA || !vecB || vecA.length !== vecB.length || !vecA.length) return 0;\n    let dot = 0, normA = 0, normB = 0;\n    for (let i = 0; i < vecA.length; i++) {\n      dot += vecA[i] * vecB[i];\n      normA += vecA[i] * vecA[i];\n      normB += vecB[i] * vecB[i];\n    }\n    const denom = Math.sqrt(normA) * Math.sqrt(normB);\n    return denom ? dot / denom : 0;\n  }',
    '  cosineSimilarity(vecA, vecB) {\n    if (!vecA || !vecB || vecA.length !== vecB.length || !vecA.length) return 0;\n    let dot = 0, normA = 0, normB = 0;\n    for (let i = 0; i < vecA.length; i++) {\n      dot += vecA[i] * vecB[i];\n      normA += vecA[i] * vecA[i];\n      normB += vecB[i] * vecB[i];\n    }\n    const denom = Math.sqrt(normA) * Math.sqrt(normB);\n    return denom ? dot / denom : 0;\n  }' + helperMethod
  );
  fs.writeFileSync(targetPath, code, 'utf8');
  console.log('Successfully injected syncCollectionWithDeduplication into ragKnowledgeService.js');
} else {
  console.log('Method already exists');
}

