const axios = require('axios');
require('dotenv').config({ path: 'backend/.env' });

async function testFastGeneration() {
  const start = Date.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

  const verifiedContext = `
[Live Diagnostic Database Records]:
- Complete Blood Count (CBC) at Popular Diagnostic Center, Laxmipur, Rajshahi. Fee: 400 BDT.
- Complete Blood Count (CBC) at Labaid Diagnostic, Laxmipur, Rajshahi. Fee: 450 BDT.
- Complete Blood Count (CBC) at Medipath Diagnostic Complex, Rajshahi. Fee: 350 BDT.
`;

  const prompt = `
You are Niramoy AI, a compassionate healthcare assistant in Rajshahi.
User Question: "CBC er dam koto r kothay korte parbo?"

Ground your answer strictly in this verified context:
${verifiedContext}

Answer warmly in concise Bengali under 4 bullet points.
`;

  try {
    const res = await axios.post(url, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 350
      }
    }, { timeout: 10000 });

    const elapsed = Date.now() - start;
    console.log(`⏱️ Response generated in: ${elapsed}ms (${(elapsed / 1000).toFixed(2)}s)!`);
    console.log('\n--- AI RESPONSE ---');
    console.log(res.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim());
  } catch (err) {
    console.error('Error:', err.message);
  }
}

testFastGeneration();

