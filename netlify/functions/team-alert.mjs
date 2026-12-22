import { getStore } from "@netlify/blobs";

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanVal(value) {
  if (value === null || value === undefined) return "";
  const str = String(value).trim();
  if (!str || str === "-" || str === "null" || str === "undefined") return "";
  if (/^\{\{.*\}\}$/.test(str)) return "";
  return str;
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const expectedSecret = process.env.POSTBACK_SECRET;
  if (expectedSecret) {
    const url = new URL(req.url);
    const keyFromQuery = url.searchParams.get("key") || "";
    const authHeader = req.headers.get("authorization") || "";
    const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();

    if (keyFromQuery !== expectedSecret && bearer !== expectedSecret) {
      return new Response("Unauthorized", { status: 401 });
    }
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TEAM_CHANNEL_ID;

  if (!botToken || !chatId) {
    console.error("TELEGRAM_BOT_TOKEN o TEAM_CHANNEL_ID non configurato su Netlify");
    return new Response("Missing Telegram configuration", { status: 500 });
  }

  try {
    const data = await req.json();

    const clickId = cleanVal(data.click_id);
    const firstName = cleanVal(data.first_name) || "N/D";
    const rawUsername = cleanVal(data.tg_username);
    const tgUsername = rawUsername
      ? rawUsername.startsWith("@")
        ? rawUsername
        : `@${rawUsername}`
      : "Nessuno";
    const tgId = cleanVal(data.tg_id) || "N/D";
    const country = cleanVal(data.country) || "N/D";

    const campaignId = cleanVal(data.campaign_id);
    const campaignName = cleanVal(data.campaign_name);
    const adsetId = cleanVal(data.adset_id);
    const adsetName = cleanVal(data.adset_name);
    const adId = cleanVal(data.ad_id);
    const adName = cleanVal(data.ad_name);
    const placement = cleanVal(data.placement) || "N/D";
    const platform = cleanVal(data.platform) || "N/D";
    const fbclid = cleanVal(data.fbclid);

    let email = "Non disponibile";
    if (clickId) {
      try {
        const store = getStore("aurum-leads");
        const saved = await store.get(clickId, { type: "json" });
        if (saved && saved.email) {
          email = saved.email;
        }
      } catch (blobErr) {
        console.error("Errore lettura Netlify Blobs:", blobErr);
      }
    }

    const formatMetaPair = (name, id) => {
      if (name && id) return `${escapeHtml(name)} (<code>${escapeHtml(id)}</code>)`;
      if (name) return escapeHtml(name);
      if (id) return `<code>${escapeHtml(id)}</code>`;
      return "N/D";
    };

    const nowIT = new Intl.DateTimeFormat("it-IT", {
      timeZone: "Europe/Rome",
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date());

    const lines = [
      "🟢 <b>NUOVA LEAD — AURUM AI</b>",
      "",
      "👤 <b>Dati Contatto</b>",
      `• <b>Email:</b> <code>${escapeHtml(email)}</code>`,
      `• <b>Nome TG:</b> ${escapeHtml(firstName)}`,
      `• <b>Username:</b> ${escapeHtml(tgUsername)}`,
      `• <b>Telegram ID:</b> <code>${escapeHtml(tgId)}</code>`,
      `• <b>Paese:</b> ${escapeHtml(country)}`,
      "",
      "📊 <b>Dati Meta Ads</b>",
      `• <b>Campagna:</b> ${formatMetaPair(campaignName, campaignId)}`,
      `• <b>Adset:</b> ${formatMetaPair(adsetName, adsetId)}`,
      `• <b>Inserzione:</b> ${formatMetaPair(adName, adId)}`,
      `• <b>Piattaforma:</b> ${escapeHtml(platform)}`,
      `• <b>Placement:</b> ${escapeHtml(placement)}`,
      "",
      "🔎 <b>Tracking</b>",
      `• <b>Click ID:</b> <code>${escapeHtml(clickId || "N/D")}</code>`,
      `• <b>FBCLID:</b> ${fbclid ? "Presente ✅" : "Assente (test manuale)"}`,
      `• <b>Data/Ora:</b> ${escapeHtml(nowIT)}`,
    ];

    const payload = {
      chat_id: chatId,
      text: lines.join("\n"),
      parse_mode: "HTML",
      disable_web_page_preview: true,
    };

    if (clickId && clickId.length <= 48) {
      payload.reply_markup = {
        inline_keyboard: [
          [
            {
              text: "💰 SEGNA FTD",
              callback_data: `ftd_ask:${clickId}`,
            },
          ],
        ],
      };
    }

    const tgRes = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!tgRes.ok) {
      const errText = await tgRes.text();
      console.error("Errore invio Telegram:", errText);
      return new Response(`Telegram API Error: ${errText}`, { status: 502 });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("team-alert error:", err);
    return new Response(JSON.stringify({ ok: false, error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
