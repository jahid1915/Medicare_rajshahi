// Read-only deployment preflight. Does not create/drop indexes or modify records.
require('dotenv').config({path:require('path').join(__dirname,'../.env')});
const mongoose=require('mongoose');
const names=['Medicine','PharmacyOrder','AmbulanceTracking','HealthRecord','HealthShare','HealthAccess','HealthMeasurement','AmbulanceTrip','CatalogSource','CatalogImport','CatalogImportRow','InventoryImport'];
async function main(){
  await mongoose.connect(process.env.MONGO_URI,{autoIndex:false,autoCreate:false});
  for(const name of names){const Model=require('../models/'+name);const existing=await Model.collection.indexes().catch(error=>{if(error.code===26)return[];throw error;});console.log(JSON.stringify({model:name,existing:existing.map(index=>({name:index.name,key:index.key,unique:!!index.unique})),declared:Model.schema.indexes()}));}
  const Tracking=mongoose.model('AmbulanceTracking');const duplicates=await Tracking.aggregate([{$group:{_id:'$ambulanceId',count:{$sum:1}}},{$match:{count:{$gt:1}}},{$count:'groups'}]);
  console.log(JSON.stringify({duplicateVehicleIdentifierGroups:duplicates[0]?.groups||0}));if(duplicates.length)process.exitCode=1;
}
if(require.main===module)main().catch(()=>{console.error('Read-only index inspection failed; review database connectivity and permissions.');process.exitCode=1;}).finally(()=>mongoose.disconnect());
