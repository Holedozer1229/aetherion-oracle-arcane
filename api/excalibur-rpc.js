/**
 * Vercel API proxy: /api/excalibur-rpc
 * 
 * Proxies JSON-RPC requests from the Aetherion Oracle to the Excalibur node.
 * Keeps the node's direct endpoint private; the Oracle (and only the Oracle)
 * talks through here.
 * 
 * Configure EXCALIBUR_RPC_URL in Vercel env vars to point at the node's
 * public RPC endpoint.
 */

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const nodeUrl = process.env.EXCALIBUR_RPC_URL;
  if (!nodeUrl) {
    return res.status(503).json({ 
      error: "Excalibur node not configured",
      message: "Set EXCALIBUR_RPC_URL in Vercel environment variables"
    });
  }

  try {
    const response = await fetch(nodeUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req.body),
    });
    
    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (err) {
    return res.status(502).json({ 
      error: "Excalibur node unreachable",
      message: err.message 
    });
  }
}
