export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawTopic = typeof req.query?.topic === 'string' ? req.query.topic : '';
  if (!/^houseplant_mrbasil_[a-zA-Z0-9_-]{1,32}$/.test(rawTopic)) {
    res.status(400).json({ error: 'Invalid topic' });
    return;
  }

  try {
    const bodyStr =
      typeof req.body === 'string'
        ? req.body
        : req.body && typeof req.body === 'object'
          ? JSON.stringify(req.body)
          : '';

    if (!bodyStr || bodyStr.length > 16384) {
      res.status(400).json({ error: 'Invalid payload size' });
      return;
    }

    const upstream = await fetch(`https://ntfy.sh/${rawTopic}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain; charset=utf-8'
      },
      body: bodyStr
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      res.status(502).json({ error: 'Upstream relay failed', status: upstream.status, detail: errText.slice(0, 200) });
      return;
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Relay error' });
  }
}
