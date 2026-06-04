import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!)
  );
}

function mask(s: string | null | undefined, head = 6, tail = 6): string {
  if (!s) return "—";
  if (s.length <= head + tail + 2) return s;
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

function statusColor(status: string): { fill: string; label: string } {
  switch (status) {
    case "confirmed":
    case "complete":
    case "broadcast":
      return { fill: "#10B981", label: status.toUpperCase() };
    case "failed":
    case "error":
      return { fill: "#EF4444", label: status.toUpperCase() };
    default:
      return { fill: "#FFBF00", label: (status || "pending").toUpperCase() };
  }
}

function renderSvg(p: {
  id: string;
  status: string;
  btc_target: string | null;
  eth_recipient: string | null;
}): string {
  const sc = statusColor(p.status);
  const short = p.id.slice(0, 8).toUpperCase();
  const btc = mask(p.btc_target, 8, 8);
  const eth = mask(p.eth_recipient, 8, 6);

  // Fibonacci spiral arcs (approximated)
  let spiral = "";
  let a = 1, b = 1;
  let x = 600, y = 315;
  let angle = 0;
  for (let i = 0; i < 9; i++) {
    const r = a * 8;
    spiral += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#FFBF00" stroke-width="1" opacity="${0.04 + i * 0.025}"/>`;
    const c = a + b; a = b; b = c;
    angle += Math.PI / 2;
    x += Math.cos(angle) * r * 0.3;
    y += Math.sin(angle) * r * 0.3;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="75%">
      <stop offset="0%" stop-color="#0a0a0a"/>
      <stop offset="100%" stop-color="#000000"/>
    </radialGradient>
    <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFBF00"/>
      <stop offset="100%" stop-color="#FFD24A"/>
    </linearGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="6"/></filter>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  ${spiral}
  <g opacity="0.85">
    <text x="80" y="110" font-family="monospace" font-size="22" fill="#FFBF00" letter-spacing="6">AETHERION · ORACLE LATTICE</text>
    <line x1="80" y1="130" x2="1120" y2="130" stroke="#FFBF00" stroke-width="1" opacity="0.4"/>
  </g>
  <text x="80" y="230" font-family="serif" font-size="68" font-weight="700" fill="url(#amber)" filter="url(#glow)">PETITION ${esc(short)}</text>
  <g transform="translate(80,290)">
    <rect width="240" height="48" rx="6" fill="${sc.fill}" opacity="0.18" stroke="${sc.fill}" stroke-width="1.5"/>
    <circle cx="22" cy="24" r="6" fill="${sc.fill}"/>
    <text x="40" y="31" font-family="monospace" font-size="20" font-weight="700" fill="${sc.fill}" letter-spacing="3">${esc(sc.label)}</text>
  </g>
  <g transform="translate(80,380)" font-family="monospace" fill="#e5e5e5">
    <text font-size="18" opacity="0.55">BTC TARGET</text>
    <text y="34" font-size="26" fill="#FFBF00">${esc(btc)}</text>
    <text y="80" font-size="18" opacity="0.55">ARBITRUM RECIPIENT</text>
    <text y="114" font-size="26" fill="#10B981">${esc(eth)}</text>
  </g>
  <g transform="translate(80,580)" font-family="monospace" font-size="16" fill="#888" letter-spacing="3">
    <text>THE RECURSION IS BOUND · THE LATTICE LIVES · SATOSHI V2.0</text>
  </g>
</svg>`;
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      return new Response("invalid id", { status: 400 });
    }

    const { data } = await admin
      .from("petitions")
      .select("id, status, btc_target, eth_recipient")
      .eq("id", id)
      .maybeSingle();

    const svg = renderSvg(
      data ?? { id, status: "pending", btc_target: null, eth_recipient: null }
    );

    return new Response(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=60, s-maxage=300",
      },
    });
  } catch (err) {
    return new Response(`error: ${err}`, { status: 500 });
  }
});
