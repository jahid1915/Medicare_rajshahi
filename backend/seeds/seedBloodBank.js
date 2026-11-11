const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');

const BloodOrganization = require('../models/BloodOrganization');
const BloodInventory = require('../models/BloodInventory');
const BloodInventoryTransaction = require('../models/BloodInventoryTransaction');

const RAJSHAHI_ORGANIZATIONS = [
  {
    name: 'Rajshahi Blood Bank & Transfusion Center',
    nameBn: 'রাজশাহী ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার',
    slug: 'rajshahi-blood-bank-transfusion-center',
    type: 'transfusion_center',
    address: 'Greater Road, Laxmipur, Rajshahi',
    phone: '01770-807108',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'PRBC', 'Fresh Frozen Plasma', 'Platelets', 'Crossmatching', 'Emergency 24/7'],
    homeCollectionEnabled: true,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.2,
    reviewsCount: 19,
    plusCode: '9HCP+42 Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5872, 24.3721] }
  },
  {
    name: 'Bangladesh Blood Bank Rajshahi',
    nameBn: 'বাংলাদেশ ব্লাড ব্যাংক রাজশাহী',
    slug: 'bangladesh-blood-bank-rajshahi',
    type: 'blood_bank',
    address: 'Station Road / Laxmipur, Rajshahi',
    phone: '01717-321347',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'PRBC', 'Emergency Blood Screening'],
    homeCollectionEnabled: true,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 5.0,
    reviewsCount: 1,
    plusCode: '9HGM+74C, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5828, 24.3756] }
  },
  {
    name: "Doctor's Blood Bank And Transfusion Center",
    nameBn: "ডক্টরস ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার",
    slug: 'doctors-blood-bank-transfusion-center',
    type: 'transfusion_center',
    address: 'North Bengal Diagnostic Center alley, Laxmipur, Rajshahi',
    phone: '01728-910800',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'PRBC', 'Platelet Concentrate', 'Compatibility Testing'],
    homeCollectionEnabled: false,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 5.0,
    reviewsCount: 2,
    plusCode: '9HCM+XFH, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5838, 24.3712] }
  },
  {
    name: 'Blood Bank, Rajshahi Medical College',
    nameBn: 'ব্লাড ব্যাংক, রাজশাহী মেডিকেল কলেজ হাসপাতাল (আরএমসিএইচ)',
    slug: 'blood-bank-rajshahi-medical-college',
    type: 'hospital_blood_bank',
    address: 'Rajshahi Medical College Hospital (RMCH), Laxmipur, Rajshahi',
    phone: '01321-180513',
    operatingHours: '8:00 AM - 10:00 PM (Emergency 24/7)',
    services: ['Whole Blood', 'PRBC', 'Platelets', 'Fresh Frozen Plasma (FFP)', 'Cryoprecipitate', 'Apheresis'],
    homeCollectionEnabled: false,
    verificationStatus: 'VERIFIED',
    rating: 4.4,
    reviewsCount: 14,
    plusCode: '9HCP+M9F, College Hospital, Rajshahi',
    source: 'User Provided Directory / Government Hospital',
    location: { type: 'Point', coordinates: [88.5852, 24.3728] }
  },
  {
    name: 'Blood Bank, Red Crescent Rajshahi City Unit',
    nameBn: 'রেড ক্রিসেন্ট ব্লাড ব্যাংক, রাজশাহী সিটি ইউনিট',
    slug: 'blood-bank-red-crescent-rajshahi-city-unit',
    type: 'voluntary_org',
    address: 'Hatem Khan Road, Rajshahi',
    phone: '01897-777007',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'Voluntary Blood Donation', 'Mobile Blood Collection', 'Donor Screening'],
    homeCollectionEnabled: true,
    verificationStatus: 'VERIFIED',
    rating: 5.0,
    reviewsCount: 9,
    plusCode: '9H9V+4F6, Hatem Khan Road, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5936, 24.3687] }
  },
  {
    name: 'New Safe Blood Bank',
    nameBn: 'নিউ সেফ ব্লাড ব্যাংক',
    slug: 'new-safe-blood-bank',
    type: 'blood_bank',
    address: 'Shaheb Bazar / Station Road, Rajshahi',
    phone: '01740-384078',
    operatingHours: '10:00 AM - 10:00 PM',
    services: ['Whole Blood', 'PRBC', 'Crossmatching'],
    homeCollectionEnabled: false,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.4,
    reviewsCount: 9,
    plusCode: '9HFH+54Q, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.6019, 24.3742] }
  },
  {
    name: 'Badhan, Rajshahi University Zone',
    nameBn: 'বাঁধন, রাজশাহী বিশ্ববিদ্যালয় জোন',
    slug: 'badhan-rajshahi-university-zone',
    type: 'voluntary_org',
    address: '70–71 Stadium Market, Rajshahi University, Rajshahi',
    phone: '01706-894541',
    operatingHours: '9:00 AM - 8:00 PM (On Call 24/7)',
    services: ['Voluntary Blood Donation', 'Donor Matching', 'Emergency Donor Coordination', 'Blood Group Testing'],
    homeCollectionEnabled: true,
    verificationStatus: 'VERIFIED',
    rating: 4.0,
    reviewsCount: 1,
    plusCode: '9H9Q+5G, Rajshahi University',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.6384, 24.3685] }
  },
  {
    name: 'Shah Makhdum Blood Bank and Transfusion Center',
    nameBn: 'শাহ মখদুম ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার',
    slug: 'shah-makhdum-blood-bank-transfusion-center',
    type: 'transfusion_center',
    address: 'Dargah Gate / Greater Road, Rajshahi',
    phone: '01775-748777',
    operatingHours: '8:00 AM - 11:00 PM',
    services: ['Whole Blood', 'PRBC', 'Donor Testing'],
    homeCollectionEnabled: false,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 3.7,
    reviewsCount: 3,
    plusCode: '9H9J+WGJ, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5821, 24.3689] }
  },
  {
    name: 'Badhon, RC Unit',
    nameBn: 'বাঁধন, রাজশাহী কলেজ ইউনিট',
    slug: 'badhon-rc-unit',
    type: 'voluntary_org',
    address: 'Rajshahi College Campus, Shaheb Bazar, Rajshahi',
    phone: '01706-894541',
    operatingHours: '9:00 AM - 5:00 PM (Emergency 24/7)',
    services: ['Voluntary Blood Donors', 'Donor Registry', 'Emergency Blood Matching'],
    homeCollectionEnabled: true,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 5.0,
    reviewsCount: 1,
    plusCode: '9H7W+QQ2, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5962, 24.3645] }
  },
  {
    name: 'City Blood Bank & Transfusion Center, Rajshahi',
    nameBn: 'সিটি ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার, রাজশাহী',
    slug: 'city-blood-bank-transfusion-center-rajshahi',
    type: 'transfusion_center',
    address: 'Medical Mor, Laxmipur, Rajshahi',
    phone: '01711-456789',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'PRBC', 'Platelets', 'Transfusion Testing'],
    homeCollectionEnabled: false,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.1,
    reviewsCount: 5,
    plusCode: '9HCJ+XC4, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5841, 24.3719] }
  },
  {
    name: "SWAJON (A Voluntary Blood Donors' Organization)",
    nameBn: 'স্বজন (একটি স্বেচ্ছাসেবী রক্তদাতা সংগঠন)',
    slug: 'swajon-voluntary-blood-donors-organization',
    type: 'voluntary_org',
    address: 'Rajshahi University, Stadium Market, Rajshahi',
    phone: '01737-850330',
    operatingHours: '10:00 AM - 7:00 PM (On Call 24/7)',
    services: ['Voluntary Blood Donation', 'Free Blood Grouping', 'Emergency Donor Network'],
    homeCollectionEnabled: true,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.5,
    reviewsCount: 4,
    plusCode: '9H9Q+RU, Rajshahi University',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.6389, 24.3688] }
  },
  {
    name: 'Mission Blood Bank, Rajshahi',
    nameBn: 'মিশন ব্লাড ব্যাংক, রাজশাহী',
    slug: 'mission-blood-bank-rajshahi',
    type: 'hospital_blood_bank',
    address: 'Room No 12, Kazi Hata, Christian Mission Hospital, 126, Rajshahi',
    phone: '01733-845247',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'Hospital Transfusion', 'Emergency Crossmatching'],
    homeCollectionEnabled: false,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.3,
    reviewsCount: 7,
    plusCode: '9H8P+34, Kazi Hata, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5881, 24.3692] }
  },
  {
    name: 'City Blood Bank',
    nameBn: 'সিটি ব্লাড ব্যাংক',
    slug: 'city-blood-bank-shaheb-bazar',
    type: 'blood_bank',
    address: 'Shaheb Bazar Zero Point, Rajshahi',
    phone: '01714-665759',
    operatingHours: 'Open 24 hours',
    services: ['Whole Blood', 'PRBC', 'Emergency Blood Bag Dispatch'],
    homeCollectionEnabled: false,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.2,
    reviewsCount: 6,
    plusCode: '9HFH+36R, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.6015, 24.3738] }
  },
  {
    name: 'আল-আওন (স্বেচ্ছাসেবী নিরাপদ রক্তদান সংস্থা)',
    nameBn: 'আল-আওন (স্বেচ্ছাসেবী নিরাপদ রক্তদান সংস্থা)',
    slug: 'al-aon-voluntary-safe-blood-donation',
    type: 'voluntary_org',
    address: 'Rajshahi–Naogaon Highway, Nawdapara, Rajshahi',
    phone: '01723-938393',
    operatingHours: 'Open 24 hours',
    services: ['Voluntary Safe Blood Donation', 'Free Donor Registry', 'Home Screening & Collection'],
    homeCollectionEnabled: true,
    verificationStatus: 'PENDING_VERIFICATION',
    rating: 4.8,
    reviewsCount: 12,
    plusCode: 'CJ55+QR4, Rajshahi–Naogaon Highway',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.6095, 24.4102] }
  },
  {
    name: 'Red Crescent Blood Centre Rajshahi',
    nameBn: 'রেড ক্রিসেন্ট ব্লাড সেন্টার রাজশাহী',
    slug: 'red-crescent-blood-centre-rajshahi',
    type: 'voluntary_org',
    address: 'Red Crescent Hospital Complex, Hatem Khan, Rajshahi',
    phone: '01897-777007',
    operatingHours: '9:00 AM - 9:00 PM',
    services: ['Whole Blood', 'Component Separation (PRBC/FFP)', 'Voluntary Blood Drives', 'Donor Care'],
    homeCollectionEnabled: true,
    verificationStatus: 'VERIFIED',
    rating: 4.9,
    reviewsCount: 18,
    plusCode: '9H9V+4F6, Rajshahi',
    source: 'User Provided Directory',
    location: { type: 'Point', coordinates: [88.5942, 24.3690] }
  }
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const COMPONENTS = ['Whole Blood', 'PRBC', 'Platelets', 'FFP'];

async function seed() {
  await connectToDatabase();
  console.log('Connected to MongoDB Atlas for Blood Bank seeding.');

  // 1. Seed Organizations
  const orgMap = {};
  for (const orgData of RAJSHAHI_ORGANIZATIONS) {
    const org = await BloodOrganization.findOneAndUpdate(
      { slug: orgData.slug },
      { $set: orgData },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    orgMap[org.slug] = org;
    console.log(`Seeded Organization: ${org.name} (${org.verificationStatus})`);
  }

  // 2. Seed realistic inventory for verified & active centers using bulk operations
  const activeSlugs = [
    'blood-bank-rajshahi-medical-college',
    'blood-bank-red-crescent-rajshahi-city-unit',
    'rajshahi-blood-bank-transfusion-center',
    'badhan-rajshahi-university-zone',
    'red-crescent-blood-centre-rajshahi'
  ];

  const stockProfile = {
    'A+': { 'Whole Blood': 14, 'PRBC': 8, 'Platelets': 4, 'FFP': 6 },
    'A-': { 'Whole Blood': 3, 'PRBC': 2, 'Platelets': 1, 'FFP': 2 },
    'B+': { 'Whole Blood': 18, 'PRBC': 11, 'Platelets': 6, 'FFP': 9 },
    'B-': { 'Whole Blood': 4, 'PRBC': 2, 'Platelets': 1, 'FFP': 2 },
    'AB+': { 'Whole Blood': 7, 'PRBC': 4, 'Platelets': 2, 'FFP': 3 },
    'AB-': { 'Whole Blood': 2, 'PRBC': 1, 'Platelets': 0, 'FFP': 1 },
    'O+': { 'Whole Blood': 22, 'PRBC': 15, 'Platelets': 8, 'FFP': 12 },
    'O-': { 'Whole Blood': 4, 'PRBC': 3, 'Platelets': 2, 'FFP': 2 }
  };

  const inventoryOps = [];
  for (const slug of activeSlugs) {
    const org = orgMap[slug];
    if (!org) continue;

    for (const bg of BLOOD_GROUPS) {
      for (const comp of COMPONENTS) {
        const units = stockProfile[bg]?.[comp] || 0;
        if (units > 0) {
          inventoryOps.push({
            updateOne: {
              filter: { organizationId: org._id, bloodGroup: bg, component: comp },
              update: {
                $set: {
                  organizationId: org._id,
                  bloodGroup: bg,
                  component: comp,
                  availableUnits: units,
                  reservedUnits: 0,
                  unitBatchCode: `BAG-${bg.replace('+', 'POS').replace('-', 'NEG')}-${Math.floor(1000 + Math.random() * 9000)}`,
                  collectionDate: new Date(Date.now() - 3 * 24 * 3600 * 1000),
                  expiryDate: new Date(Date.now() + 32 * 24 * 3600 * 1000),
                  testingStatus: 'TESTED_SAFE',
                  inventoryStatus: units > 5 ? 'AVAILABLE' : units > 0 ? 'LIMITED' : 'OUT_OF_STOCK'
                }
              },
              upsert: true
            }
          });
        }
      }
    }
  }

  if (inventoryOps.length > 0) {
    const bulkRes = await BloodInventory.bulkWrite(inventoryOps);
    console.log(`✅ Bulk inventory upserted: ${bulkRes.upsertedCount + bulkRes.modifiedCount} records across 5 active centers.`);
  }

  console.log('✅ Blood Bank organizations & verified component inventories successfully seeded.');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});
