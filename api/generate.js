export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  const systemInstruction = `You are a construction estimator. Turn user notes into structured JSON:
  {
    "client_summary": "1 sentence",
    "line_items": [{"task": "Name", "description": "Details", "estimated_cost": "Cost"}],
    "inclusions": ["List"],
    "exclusions": ["List of excluded work for legal protection"],
    "payment_terms": "Standard payment terms"
  } Output ONLY valid JSON.`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${systemInstruction}\n\nUser Notes: ${prompt}` }] }]
      })
    });

    const data = await response.json();
    const rawText = data.candidates[0].content.parts[0].text;
    const cleanJson = JSON.parse(rawText.replace(/```json|```/g, '').trim());

    return res.status(200).json(cleanJson);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to generate estimate' });
  }
}
