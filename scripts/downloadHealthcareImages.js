const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const targetDir = path.resolve('frontend/public/assets/healthcare');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// 1. Copy user uploaded reference image
const userUploadSrc = 'C:/Users/Lenovo/.gemini/antigravity/brain/ae417114-d68b-4131-a923-6b7bcfa85840/.user_uploaded/media_1793817476224_28ccb865.jpg';
if (fs.existsSync(userUploadSrc)) {
  fs.copyFileSync(userUploadSrc, path.join(targetDir, 'hero-doctor-consultation-1.jpg'));
  console.log('✓ Copied user reference image to hero-doctor-consultation-1.jpg');
}

const imagesToDownload = [
  {
    filename: 'hero-doctor-consultation-2.jpg',
    category: 'doctor_consultation',
    url: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80',
    description: 'Doctor consulting with patient in modern clinic',
    usage: 'Hero slideshow slide 2 & consultation features'
  },
  {
    filename: 'hero-doctor-consultation-3.jpg',
    category: 'doctor_consultation',
    url: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80',
    description: 'Senior compassionate physician consulting with patient',
    usage: 'Hero slideshow slide 3 & patient care section'
  },
  {
    filename: 'hero-doctor-consultation-4.jpg',
    category: 'doctor_consultation',
    url: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=1200&q=80',
    description: 'Doctor explaining health diagnosis with digital tablet',
    usage: 'Hero slideshow slide 4 & digital health highlights'
  },
  {
    filename: 'doctor-portrait-male-1.jpg',
    category: 'doctor_portraits',
    url: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80',
    description: 'Warm professional male physician in clinic',
    usage: 'Doctor showcase gallery & floating card badge'
  },
  {
    filename: 'doctor-portrait-female-1.jpg',
    category: 'doctor_portraits',
    url: 'https://images.unsplash.com/photo-1594824813579-247b9933256d?auto=format&fit=crop&w=800&q=80',
    description: 'Caring female physician portrait in clinical setting',
    usage: 'Doctor showcase gallery'
  },
  {
    filename: 'doctor-portrait-southasian-1.jpg',
    category: 'doctor_portraits',
    url: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=800&q=80',
    description: 'South Asian healthcare professional portrait',
    usage: 'Doctor showcase gallery'
  },
  {
    filename: 'doctor-portrait-female-2.jpg',
    category: 'doctor_portraits',
    url: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=800&q=80',
    description: 'Specialist physician with stethoscope and chart',
    usage: 'Doctor showcase gallery'
  },
  {
    filename: 'facility-modern-hospital-1.jpg',
    category: 'hospital_facilities',
    url: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
    description: 'Modern hospital interior and patient care wing',
    usage: 'Hospital service card & facility overview'
  },
  {
    filename: 'facility-hospital-exterior-1.jpg',
    category: 'hospital_facilities',
    url: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80',
    description: 'Modern hospital building facade in daylight',
    usage: 'Hospital resources & emergency services section'
  },
  {
    filename: 'diagnostic-laboratory-1.jpg',
    category: 'diagnostics_lab',
    url: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1200&q=80',
    description: 'Accredited medical diagnostic laboratory with microscope',
    usage: 'Diagnostic services card & test booking feature'
  },
  {
    filename: 'diagnostic-laboratory-2.jpg',
    category: 'diagnostics_lab',
    url: 'https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1200&q=80',
    description: 'Scientist analyzing medical laboratory samples',
    usage: 'Diagnostics and clinical test section'
  },
  {
    filename: 'pharmacy-medicines-1.jpg',
    category: 'pharmacy',
    url: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=1200&q=80',
    description: 'Clean organized pharmacy shelves with medications',
    usage: 'Pharmacy services card & medicine search highlight'
  },
  {
    filename: 'pharmacy-pharmacist-1.jpg',
    category: 'pharmacy',
    url: 'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?auto=format&fit=crop&w=1200&q=80',
    description: 'Pharmacist checking verified medicines and prescriptions',
    usage: 'Online pharmacy and medicine delivery section'
  },
  {
    filename: 'digital-health-telemedicine-1.jpg',
    category: 'digital_health',
    url: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80',
    description: 'Physician using tablet for digital medical records',
    usage: 'Modern connected care & AI assistant section'
  },
  {
    filename: 'digital-health-consult-1.jpg',
    category: 'digital_health',
    url: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80',
    description: 'Doctor reviewing telemetry and patient health metrics',
    usage: 'Teleconsultation and digital health section'
  },
  {
    filename: 'emergency-ambulance-1.jpg',
    category: 'emergency_ambulance',
    url: 'https://images.unsplash.com/photo-1587745416684-47953f16f02f?auto=format&fit=crop&w=1200&q=80',
    description: 'Emergency response ambulance vehicle ready for dispatch',
    usage: 'Ambulance service card & 24/7 hotline banner'
  },
  {
    filename: 'patient-care-compassion-1.jpg',
    category: 'patient_care',
    url: 'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1200&q=80',
    description: 'Reassuring healthcare worker holding patient hand with empathy',
    usage: 'Trust, compassion, and human-centered care section'
  }
];

function downloadFile(item) {
  return new Promise((resolve, reject) => {
    const dest = path.join(targetDir, item.filename);
    const getWithRedirects = (currentUrl, depth = 0) => {
      if (depth > 5) return reject(new Error('Too many redirects: ' + currentUrl));
      const client = currentUrl.startsWith('https') ? https : http;
      client.get(currentUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return getWithRedirects(res.headers.location, depth + 1);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`Failed to get '${currentUrl}' (${res.statusCode})`));
        }
        const fileStream = fs.createWriteStream(dest);
        res.pipe(fileStream);
        fileStream.on('finish', () => {
          fileStream.close();
          console.log(`✓ Downloaded ${item.filename} (${fs.statSync(dest).size} bytes)`);
          resolve();
        });
      }).on('error', reject);
    };
    getWithRedirects(item.url);
  });
}

(async () => {
  console.log(`Starting download of ${imagesToDownload.length} healthcare images...`);
  for (const item of imagesToDownload) {
    try {
      await downloadFile(item);
    } catch (err) {
      console.error(`✗ Error downloading ${item.filename}:`, err.message);
    }
  }

  // Create Manifest
  const manifest = [
    {
      filename: 'hero-doctor-consultation-1.jpg',
      category: 'doctor_consultation',
      source: 'User reference upload (Modern clinical consultation office)',
      license: 'User supplied reference asset for Niramoy project',
      description: 'Female doctor in glasses consulting male patient in bright modern clinic with medicine bottles on desk',
      usage: 'Hero primary slideshow slide 1 & main focal photography'
    },
    ...imagesToDownload.map(img => ({
      filename: img.filename,
      category: img.category,
      source: img.url,
      license: 'Unsplash License (Free for commercial and personal use, no attribution required)',
      description: img.description,
      usage: img.usage
    }))
  ];

  fs.writeFileSync(path.join(targetDir, 'image-manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`✓ Successfully created image-manifest.json with ${manifest.length} entries.`);
})();

