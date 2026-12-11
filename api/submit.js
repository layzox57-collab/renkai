// Reçoit le formulaire et le poste dans un salon Discord via un webhook.
// L'adresse du webhook reste secrète : elle est stockée dans la variable
// d'environnement DISCORD_WEBHOOK_URL (jamais dans la page du site).

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Méthode non autorisée" });
  }

  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) {
    return res.status(500).json({ error: "Webhook non configuré" });
  }

  const body = req.body || {};

  // Piège anti-robots : ce champ caché doit rester vide
  if (body.website) {
    return res.status(200).json({ ok: true });
  }

  const fields = Array.isArray(body.fields) ? body.fields.slice(0, 20) : [];
  if (fields.length === 0) {
    return res.status(400).json({ error: "Formulaire vide" });
  }

  const title = String(body.title || "Nouvelle candidature").slice(0, 200);

  // Discord limite une réponse à 1024 caractères par champ : on découpe
  const chunks = [];
  for (const f of fields) {
    const name = String(f.name || "Champ").slice(0, 200);
    const value = String(f.value || "—").slice(0, 4000);
    for (let i = 0, n = 0; i < value.length; i += 1024, n++) {
      chunks.push({
        name: n ? name + " (suite)" : name,
        value: value.slice(i, i + 1024),
      });
    }
  }

  // Discord limite un message à ~6000 caractères : on répartit en plusieurs messages
  const messages = [];
  let current = [];
  let size = title.length + 10;
  for (const c of chunks) {
    const add = c.name.length + c.value.length;
    if (current.length && (current.length >= 25 || size + add > 5500)) {
      messages.push(current);
      current = [];
      size = title.length + 10;
    }
    current.push(c);
    size += add;
  }
  if (current.length) messages.push(current);

  try {
    for (let i = 0; i < Math.min(messages.length, 4); i++) {
      const r = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "Candidatures",
          embeds: [{
            title: i === 0 ? title : title + " (suite)",
            color: 0x4752c4,
            timestamp: new Date().toISOString(),
            fields: messages[i],
          }],
          allowed_mentions: { parse: [] }, // empêche les @everyone / @role
        }),
      });
      if (!r.ok) {
        return res.status(502).json({ error: "Discord a refusé le message" });
      }
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(502).json({ error: "Envoi impossible" });
  }
};
