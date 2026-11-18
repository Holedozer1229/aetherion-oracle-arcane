/**
 * Aetherion Caduceus Server Daemon
 * Integrates Self-Building CaduceusLLM on Database, Prometheus Metrics Exporter,
 * Aetherion Handheld Quantum SkyNet P2P Network, and Billion Dollar Company Framework.
 *
 * Usage:
 *   node server/caduceus-server.mjs
 *   npm run caduceus:server
 */

import http from "node:http";
import { caduceusDb } from "../src/server/caduceusDb.mjs";
import { caduceusEngine } from "../src/server/caduceusEngine.mjs";
import { quantumSkyNet } from "../src/server/quantumSkyNet.mjs";
import { renderPrometheusMetrics } from "../src/server/prometheusExporter.mjs";
import { billionDollarFramework } from "../src/server/billionDollarFramework.mjs";

const PORT = process.env.CADUCEUS_PORT || 9444;
const HOST = process.env.CADUCEUS_HOST || "127.0.0.1";

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(data, null, 2));
}

const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  try {
    // 1. Prometheus Telemetry Endpoint
    if (req.method === "GET" && pathname === "/metrics") {
      const metricsText = renderPrometheusMetrics();
      res.writeHead(200, {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(metricsText);
      return;
    }

    // 2. Health Check
    if (req.method === "GET" && (pathname === "/health" || pathname === "/")) {
      sendJson(res, 200, {
        status: "healthy",
        system: "Aetherion CaduceusLLM Autonomous Node",
        version: "5.0.0",
        port: PORT,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // 3. CaduceusLLM Inference
    if (req.method === "POST" && pathname === "/api/caduceus/infer") {
      const body = await parseJsonBody(req);
      const receipt = await caduceusEngine.infer(body.prompt || "Hello Caduceus");
      sendJson(res, 200, receipt);
      return;
    }

    // 4. CaduceusLLM Self-Building Loop
    if (req.method === "POST" && pathname === "/api/caduceus/self-build") {
      const body = await parseJsonBody(req);
      const iterations = Number(body.iterations || 1);
      const buildResult = await caduceusEngine.triggerSelfBuild(iterations);
      sendJson(res, 200, buildResult);
      return;
    }

    // 5. CaduceusLLM Status & Models
    if (req.method === "GET" && pathname === "/api/caduceus/status") {
      const status = caduceusEngine.getStatus();
      sendJson(res, 200, status);
      return;
    }

    // 6. CaduceusLLM Deliberation Receipts
    if (req.method === "GET" && pathname === "/api/caduceus/receipts") {
      const limit = Number(url.searchParams.get("limit") || 25);
      const receipts = caduceusDb.getDeliberations(limit);
      sendJson(res, 200, { count: receipts.length, receipts });
      return;
    }

    // 7. Quantum SkyNet Mesh Topology
    if (req.method === "GET" && pathname === "/api/skynet/mesh") {
      const topology = quantumSkyNet.getTopology();
      sendJson(res, 200, topology);
      return;
    }

    // 8. Register Handheld Peer (APO-01)
    if (req.method === "POST" && pathname === "/api/skynet/register-peer") {
      const body = await parseJsonBody(req);
      const peer = quantumSkyNet.registerPeer(body);
      sendJson(res, 200, { status: "registered", peer });
      return;
    }

    // 9. Establish QKD Session
    if (req.method === "POST" && pathname === "/api/skynet/qkd-session") {
      const body = await parseJsonBody(req);
      const source = body.source || "APO-01-LOCAL";
      const target = body.target || "ALEX-EXEC-002";
      const session = quantumSkyNet.establishQkdSession(source, target);
      sendJson(res, 200, session);
      return;
    }

    // 10. Broadcast Quantum Packet
    if (req.method === "POST" && pathname === "/api/skynet/broadcast") {
      const body = await parseJsonBody(req);
      const receipt = quantumSkyNet.broadcastPacket(body.payload || body, body.sender);
      sendJson(res, 200, receipt);
      return;
    }

    // 11. WebRTC Create Offer
    if (req.method === "POST" && pathname === "/api/skynet/webrtc/offer") {
      const body = await parseJsonBody(req);
      const target = body.targetNodeId || "ALEX-EXEC-002";
      const offer = quantumSkyNet.createWebRtcOffer(target);
      sendJson(res, 200, offer);
      return;
    }

    // 12. WebRTC Handle Offer & Return Answer
    if (req.method === "POST" && pathname === "/api/skynet/webrtc/answer") {
      const body = await parseJsonBody(req);
      if (body.type === "offer") {
        const answer = quantumSkyNet.handleWebRtcOffer(body);
        sendJson(res, 200, answer);
      } else {
        const result = quantumSkyNet.handleWebRtcAnswer(body);
        sendJson(res, 200, result);
      }
      return;
    }

    // 13. WebRTC ICE Candidate
    if (req.method === "POST" && pathname === "/api/skynet/webrtc/ice-candidate") {
      const body = await parseJsonBody(req);
      const result = quantumSkyNet.handleIceCandidate(body.peerNodeId, body.candidate);
      sendJson(res, 200, result);
      return;
    }

    // 14. WebRTC Direct Data Channel Transmission
    if (req.method === "POST" && pathname === "/api/skynet/webrtc/send") {
      const body = await parseJsonBody(req);
      const result = quantumSkyNet.sendWebRtcData(body.peerNodeId, body.message);
      sendJson(res, 200, result);
      return;
    }

    // 15. mDNS Discovered Local Nodes
    if (req.method === "GET" && pathname === "/api/skynet/mdns/nodes") {
      const nodes = quantumSkyNet.getDiscoveredMdnsNodes();
      sendJson(res, 200, { count: nodes.length, nodes });
      return;
    }

    // 16. mDNS Broadcast Local Announcement Beacon
    if (req.method === "POST" && pathname === "/api/skynet/mdns/announce") {
      const body = await parseJsonBody(req);
      const beacon = quantumSkyNet.broadcastMdnsAnnouncement(body);
      sendJson(res, 200, { status: "beacon_multicast_sent", beacon });
      return;
    }

    // 11. Billion Dollar Company Framework Valuation
    if (req.method === "GET" && pathname === "/api/framework/valuation") {
      const model = billionDollarFramework.calculateModel();
      sendJson(res, 200, model);
      return;
    }

    // 12. Initiate Framework Deployment
    if (req.method === "POST" && pathname === "/api/framework/initiate") {
      const body = await parseJsonBody(req);
      const initiated = billionDollarFramework.initiateFramework(body);
      sendJson(res, 200, { status: "framework_initiated", details: initiated });
      return;
    }

    // 404 Not Found
    sendJson(res, 404, { error: "Endpoint not found", path: pathname });
  } catch (err) {
    console.error(`[Server Error] ${pathname}:`, err);
    sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`╔══════════════════════════════════════════════════════════════╗`);
  console.log(`║  AETHERION CADUCEUS SERVER & QUANTUM SKYNET DAEMON           ║`);
  console.log(`╚══════════════════════════════════════════════════════════════╝`);
  console.log(`Server Address:     http://${HOST}:${PORT}`);
  console.log(`Prometheus Metrics: http://${HOST}:${PORT}/metrics`);
  console.log(`Caduceus Infer API: POST http://${HOST}:${PORT}/api/caduceus/infer`);
  console.log(`Self-Building API:  POST http://${HOST}:${PORT}/api/caduceus/self-build`);
  console.log(`SkyNet Mesh API:    GET  http://${HOST}:${PORT}/api/skynet/mesh`);
  console.log(`Framework API:      GET  http://${HOST}:${PORT}/api/framework/valuation`);
  console.log(`═`.repeat(64));
});
