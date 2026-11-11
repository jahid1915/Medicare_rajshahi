const mongoose = require('mongoose');
require('dotenv').config({ path: './backend/.env' });

async function syncDoctor() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await mongoose.connect(uri);

  const User = mongoose.connection.collection('users');
  const Doctor = mongoose.connection.collection('doctors');

  const user = await User.findOne({ email: 'doctor@niramoy.health' });
  if (!user) {
    console.log('Doctor user not found!');
    process.exit(1);
  }

  let doc = await Doctor.findOne({ user_id: user._id });
  if (!doc) {
    doc = await Doctor.findOne({ email: 'doctor@niramoy.health' });
  }
  if (!doc) {
    doc = await Doctor.findOne({ name: /Golam Robbani/i });
  }

  if (doc) {
    console.log(`Found linked doctor: ${doc.name} (imageUrl: ${doc.imageUrl})`);
    
    // Ensure doctor document has user_id
    await Doctor.updateOne(
      { _id: doc._id },
      { $set: { user_id: user._id, email: user.email } }
    );

    // Update user document with name and profile picture
    const img = doc.imageUrl || '/doctor-images/abm-golam-robbani.jpg';
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          name: doc.name,
          profile_picture: img,
          avatar: img
        }
      }
    );
    console.log(`Synced user ${user.email} -> name: ${doc.name}, profile_picture: ${img}`);
  }

  // Also check hospital admin user Dr. Farhana Ahmed
  const hospAdmin = await User.findOne({ email: 'hospital.admin@niramoy.health' });
  if (hospAdmin && !hospAdmin.profile_picture) {
    const farhanaImg = '/doctor-images/dr-farhana-ahmed.jpg';
    await User.updateOne(
      { _id: hospAdmin._id },
      {
        $set: {
          profile_picture: farhanaImg,
          avatar: farhanaImg
        }
      }
    );
    console.log(`Synced hospital admin profile picture: ${farhanaImg}`);
  }

  await mongoose.disconnect();
}

syncDoctor().catch(console.error);

