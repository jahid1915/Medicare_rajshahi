const mongoose = require('mongoose');
require('dotenv').config({ path: './backend/.env' });

async function run() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await mongoose.connect(uri);
  
  const user = await mongoose.connection.collection('users').findOne({ email: 'doctor@niramoy.health' });
  console.log('User doctor@niramoy.health:', user);

  const doc = await mongoose.connection.collection('doctors').findOne({
    $or: [
      { email: 'doctor@niramoy.health' },
      { user_id: user?._id },
      { name: new RegExp(user?.name, 'i') }
    ]
  });
  console.log('Linked doctor doc:', doc);

  const sampleDoctors = await mongoose.connection.collection('doctors').find().limit(5).toArray();
  console.log('Sample doctors in DB:');
  sampleDoctors.forEach(d => {
    console.log(`- ${d.name} (${d.specialty}) | image: ${d.image_url || d.photo || d.avatar || 'NONE'}`);
  });

  await mongoose.disconnect();
}

run().catch(console.error);

