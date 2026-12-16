exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const WIX_WEBHOOK_URL = "https://manage.wix.com/_api/webhook-trigger/report/b8f0561e-99ed-424e-8528-5c5482aa69e1/5f184db3-2c83-4bf8-865b-ed636dd14aad";

  try {
    const response = await fetch(WIX_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: event.body
    });

    const text = await response.text();
    return {
      statusCode: response.ok ? 200 : response.status,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: response.ok, status: response.status, wix: text })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: false, error: err.message })
    };
  }
};
