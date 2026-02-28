const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

async function post(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

async function get(path) {
  const r = await fetch(`${BASE}${path}`);
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export const api = {
  analyze:      (body)    => post("/analyze", body),
  sign:         (body)    => post("/sign", body),
  generateKey:  ()        => post("/keys/generate", {}),
  verifyTx:     (txHash)  => get(`/verify/${txHash}`),
  getBatches:   ()        => get("/batches"),
  getBatchStats:()        => get("/batches/stats"),
  health:       ()        => get("/health"),
};
