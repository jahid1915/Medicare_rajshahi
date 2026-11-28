const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const fail = (message, statusCode = 422) => Object.assign(new Error(message), { statusCode });
const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function languageOf(text) {
  if (/[\u0980-\u09ff]/.test(text)) return 'bn';
  if (/\b(amar|ami|apnar|apni|daktar|doctor|betha|lagbe|kivabe|kibhabe|koto|dam|kothay|korte|parbo|ache|ase|chai|buker|shomossha|oshudh|osudh|khobor|debo|dibo|hobe|janben|bhai|range|bolo|bolen)\b/i.test(text)) return 'bn';
  return 'en';
}
function emergency(text) {
  return /crushing|severe (?:chest|shortness|breath)|chest.*(?:arm|jaw)|cannot breathe|can't breathe|face droop|one.side.*weak|slurred speech|uncontrolled bleeding|poison(?:ing|ed)|overdose|suicid|kill myself|end my life|বুকে.*(?:তীব্র|চাপ)|শ্বাস নিতে পারছি না|প্রচুর রক্ত|বিষ খে|আত্মহত্যা|মরে যেতে|মুখ বেঁকে|কথা জড়িয়ে|buker.*(?:chap|tibro)|shash nite parchi na|bish khe|more jete chai/i.test(text);
}
function emergencyText(lang) {
  return lang === 'bn' ? 'এটি জরুরি অবস্থা হতে পারে। এখনই ৯৯৯-এ কল করুন বা নিকটস্থ জরুরি বিভাগে যান। সম্ভব হলে বিশ্বস্ত কাউকে সঙ্গে রাখুন।' : lang === 'banglish' ? 'Eta emergency hote pare. Ekhoni 999 e call korun ba kacher emergency department e jan. Shombhob hole bishwasto kauke shathe rakhun.' : 'This may be an emergency. Call 999 now or seek immediate care at the nearest emergency department. If possible, have someone you trust stay with you.';
}
function bedState(resource, now = Date.now(), threshold = Number(process.env.AI_BED_FRESH_MS) || 900000) {
  const age = now - new Date(resource?.last_updated).getTime();
  if (!resource || !resource.last_updated || !Number.isFinite(age) || age < 0 || age >= threshold || !['verified', 'hospital_verified', 'admin_verified'].includes(resource.verification_status)) return 'FACILITY_EXISTS_CALL_TO_CONFIRM';
  if (['full', 'unavailable', 'maintenance'].includes(resource.status) || resource.available_count === 0) return 'UNAVAILABLE';
  return Number.isFinite(resource.available_count) && resource.available_count > 0 && ['available', 'limited'].includes(resource.status) ? 'CONFIRMED_AVAILABLE' : 'FACILITY_EXISTS_CALL_TO_CONFIRM';
}
function confidence(value, matched) {
  const score = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return { confidenceScore: score < .85 ? 'LOW' : score < .95 ? 'MEDIUM' : 'HIGH', requiresManualVerification: score < .85 || !matched };
}
function secret() { const key = process.env.AI_DRAFT_SECRET || process.env.JWT_SECRET; if (!key || key.length < 32) throw fail('Agent signing key is not configured', 503); return key; }
function signDraft(kind, data, user) { if (!user?._id) throw fail('Sign in to continue', 401); return jwt.sign({ kind, data }, secret(), { algorithm: 'HS256', subject: String(user._id), audience: 'niramoy-agent', expiresIn: '10m', jwtid: crypto.randomUUID() }); }
function readDraft(token, kind, user) {
  if (!user?._id) throw fail('Sign in to continue', 401);
  let draft; try { draft = jwt.verify(token, secret(), { algorithms: ['HS256'], audience: 'niramoy-agent', subject: String(user._id) }); } catch { throw fail('Draft expired or does not belong to this account', 403); }
  if (draft.kind !== kind) throw fail('Wrong confirmation draft', 403);
  return draft;
}
const intents = [
  ['prescription', /prescription|প্রেসক্রিপশন/i], ['ambulance', /ambulance|অ্যাম্বুলেন্স/i],
  ['hospital', /hospital|হাসপাতাল|\b(?:icu|ccu|nicu|bed)\b|বেড/i],
  ['diagnostic', /diagnostic|\b(?:cbc|test|tests)\b|পরীক্ষা|টেস্ট/i],
  ['medicine', /medicine|ওষুধ|ঔষধ|napa|paracetamol|cart/i],
  ['doctor', /doctor|daktar|ডাক্তার|specialist|বিশেষজ্ঞ|appointment|অ্যাপয়েন্টমেন্ট|betha|kidney|চোখ/i]
];
function intentOf(text) { if (emergency(text)) return 'emergency'; return intents.find(([, re]) => re.test(text))?.[0] || 'knowledge'; }
function specialtyOf(text) {
  if (/kidney|কিডনি/i.test(text) && !/stone|পাথর|surgery/i.test(text)) return { clarification: 'Do you need kidney medical care (Nephrology) or urinary/stone surgery care (Urology)?' };
  const pairs = [['Cardiology', /heart|buker betha|হৃদ|বুকের ব্যথা|cardio/i], ['Urology', /stone|urolog|পাথর/i], ['Nephrology', /nephro/i], ['Ophthalmology', /eye|chokh|চোখ|ophthalm/i], ['Dermatology', /skin|chormo|চর্ম|dermat/i], ['Neurology', /neuro|স্নায়ু/i]];
  return { specialty: pairs.find(([, re]) => re.test(text))?.[0] };
}
function resolveOrdinal(text, entities) {
  const index = /first|প্রথম|prothom/i.test(text) ? 0 : /second|দ্বিতীয়|ditiyo/i.test(text) ? 1 : /third|তৃতীয়/i.test(text) ? 2 : -1;
  if (index < 0) return {};
  const domain = /doctor|daktar|ডাক্তার/i.test(text) ? 'doctorIds' : /medicine|ওষুধ/i.test(text) ? 'medicineIds' : /hospital|হাসপাতাল/i.test(text) ? 'hospitalIds' : 'diagnosticTestIds';
  return entities[domain]?.[index] ? { [domain.slice(0, -1)]: entities[domain][index] } : {};
}
function magicMime(buffer) {
  if (buffer?.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (buffer?.[0] === 255 && buffer?.[1] === 216 && buffer?.[2] === 255) return 'image/jpeg';
  if (buffer?.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  throw fail('Upload a genuine PDF, JPG or PNG file', 415);
}
module.exports = { fail, escapeRegex, languageOf, emergency, emergencyText, bedState, confidence, signDraft, readDraft, intentOf, specialtyOf, resolveOrdinal, magicMime };
