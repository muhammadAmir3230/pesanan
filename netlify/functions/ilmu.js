// Netlify Function: secure proxy to the ILMU API.
// - Keeps the API key on the server (never shipped to the browser)
// - Avoids CORS problems when calling ILMU from the web app
//
// Set these in Netlify → Site settings → Environment variables:
//   ILMU_API_URL   e.g. https://<ilmu-endpoint>/v1/chat/completions
//   ILMU_API_KEY   your ILMU key
//   ILMU_MODEL     (optional) default model name

const MAX_BODY = 20_000; // characters — WhatsApp messages are short

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  const { ILMU_API_URL, ILMU_API_KEY, ILMU_MODEL } = process.env;
  if (!ILMU_API_URL || !ILMU_API_KEY) {
    return { statusCode: 500, body: JSON.stringify({ error: 'ILMU is not configured on the server' }) };
  }
  if (!event.body || event.body.length > MAX_BODY) {
    return { statusCode: 413, body: JSON.stringify({ error: 'Request too large' }) };
  }

  let payload;
  try { payload = JSON.parse(event.body); }
  catch { return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) }; }

  // Only forward the fields we expect.
  const body = {
    model: payload.model || ILMU_MODEL,
    temperature: typeof payload.temperature === 'number' ? payload.temperature : 0,
    messages: Array.isArray(payload.messages) ? payload.messages.slice(0, 4) : []
  };

  try {
    const res = await fetch(ILMU_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ILMU_API_KEY}` },
      body: JSON.stringify(body)
    });
    const text = await res.text();
    return { statusCode: res.status, headers: { 'Content-Type': 'application/json' }, body: text };
  } catch (err) {
    return { statusCode: 502, body: JSON.stringify({ error: 'Could not reach ILMU' }) };
  }
};
