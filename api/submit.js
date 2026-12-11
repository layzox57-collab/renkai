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

  const embed = {
    title: String(body.title || "Nouvelle candidature").slice(0, 200),
    color: 0x4752c4,
    timestamp: new Date().toISOString(),
    fields: fields.map((f) => ({
      name: String(f.name || "Champ").slice(0, 256),
      value: String(f.value || "—").slice(0, 1024),
    })),
  };

  try {
    const r = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Candidatures",
        embeds: [embed],
        allowed_mentions: { parse: [] }, // empêche les @everyone / @role
      }),
    });

    if (!r.ok) {
      return res.status(502).json({ error: "Discord a refusé le message" });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(502).json({ error: "Envoi impossible" });
  }
};
