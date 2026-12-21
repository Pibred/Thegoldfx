import { getStore } from "@netlify/blobs";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const body = await req.json();
    const cid = String(body.cid || "").trim();
    const email = String(body.email || "").trim();

    if (!cid || !email) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing cid or email" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const store = getStore("aurum-leads");
    await store.setJSON(cid, {
      email,
      savedAt: new Date().toISOString(),
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("save-email error:", err);
    return new Response(JSON.stringify({ ok: false, error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
