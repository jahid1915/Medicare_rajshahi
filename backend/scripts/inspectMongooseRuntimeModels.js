const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const fs = require('fs');

const modelsDir = path.join(__dirname, '../models');
const files = fs.readdirSync(modelsDir).filter(f => f.endsWith('.js'));

const report = [];

files.forEach(file => {
  try {
    const mod = require(path.join(modelsDir, file));
    // Check if it's a mongoose model
    let model = null;
    if (mod && mod.modelName) {
      model = mod;
    } else if (mod && mod.schema) {
      model = mod;
    } else if (typeof mod === 'function' && mod.collection) {
      model = mod;
    }

    if (model && model.collection) {
      report.push({
        file,
        modelName: model.modelName || 'Unnamed',
        actualCollectionName: model.collection.name
      });
    } else {
      report.push({
        file,
        modelName: 'Exported Object or Schema',
        actualCollectionName: 'N/A'
      });
    }
  } catch (err) {
    report.push({
      file,
      error: err.message
    });
  }
});

console.log(JSON.stringify(report, null, 2));

