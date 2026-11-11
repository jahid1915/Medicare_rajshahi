const fs = require('fs'), path = require('path');
require('dotenv').config({ path: path.join(__dirname,'../.env'), quiet:true });
const mongoose = require('mongoose'), Medicine = require('../models/Medicine');
const { inspect } = require('../services/aroggaCsvService');
const { serialize } = require('../services/medicineSerializer');
async function main() {
  const csv = inspect(fs.readFileSync(process.argv[2],'utf8'));
  await mongoose.connect(process.env.MONGO_URI,{autoIndex:false,serverSelectionTimeoutMS:10000});
  const rows=await Medicine.find({is_active:true}).select('source_key source_id brand_name image_url image_rights_reference').lean();
  const imported=rows.filter(m=>m.source_key==='arogga');
  const images=rows.map(m=>({id:String(m._id),source_id:m.source_id,name:m.brand_name,status:!m.image_url ? 'missing' : !m.image_rights_reference ? 'rights_not_documented' : !serialize(m).product_info.image ? 'invalid_url' : 'permitted_url',url:serialize(m).product_info.image}));
  const report={csv_valid_unique:csv.report.valid_unique,database_active:rows.length,database_arogga:imported.length,missing_source_ids:csv.rows.filter(r=>!imported.some(m=>m.source_id===r.source_id)).map(r=>r.source_id),image_summary:Object.fromEntries(['missing','rights_not_documented','invalid_url','permitted_url'].map(s=>[s,images.filter(r=>r.status===s).length])),images};
  fs.writeFileSync(path.join(__dirname,'../../docs/medicine-image-audit.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,images:undefined},null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
