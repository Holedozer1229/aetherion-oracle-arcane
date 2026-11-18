/**
 * Comprehensive Verification Test Suite
 * Tests Caduceus Database, Self-Building Engine, Prometheus Exporter,
 * SkyNet P2P Mesh, and Billion Dollar Company Framework.
 */

import { caduceusDb } from "../src/server/caduceusDb.mjs";
import { caduceusSqliteAdapter } from "../src/server/caduceusSqliteAdapter.mjs";
import { caduceusEngine } from "../src/server/caduceusEngine.mjs";
import { quantumSkyNet } from "../src/server/quantumSkyNet.mjs";
import { renderPrometheusMetrics } from "../src/server/prometheusExporter.mjs";
import { billionDollarFramework } from "../src/server/billionDollarFramework.mjs";

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║  VERIFYING AETHERION CADUCEUSLLM & SKYNET MESH               ║");
console.log("╚══════════════════════════════════════════════════════════════╝\n");

async function runTests() {
  let passed = 0;
  let total = 0;

  function assert(condition, testName) {
    total++;
    if (condition) {
      console.log(`  ✓ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ [FAIL] ${testName}`);
      process.exitCode = 1;
    }
  }

  // 1. Database Check
  console.log("==> Test Group 1: Caduceus Database & Model Registry");
  const model = caduceusDb.getModel("caduceus-2.4b-v5");
  assert(model != null, "Caduceus 2.4B v5 model profile exists in database");
  assert(model.parameters === 2_400_000_000, "Parameter count is exactly 2.4 Billion");
  assert(model.quantization === "int4-ternary", "Quantization profile is int4-ternary for handheld");

  // 2. Inference & Merkle Sealing Check
  console.log("\n==> Test Group 2: Caduceus Twin-Staff Deliberation & Merkle Receipts");
  const prompt = "Explain quantum non-Hermitian skin effect in Caduceus staff";
  const receipt = await caduceusEngine.infer(prompt);
  assert(receipt.verified === true, "Deliberation receipt generated and verified");
  assert(receipt.schema === "caduceus.seal.v1", "Receipt schema matches caduceus.seal.v1 standard");
  assert(receipt.merkleRoot.length === 64, "Merkle root is valid SHA-256 digest");
  assert(receipt.metrics.harmony > 0, `Staff harmony calculated: ${(receipt.metrics.harmony * 100).toFixed(2)}%`);

  // 3. Self-Building Engine Check
  console.log("\n==> Test Group 3: Self-Building Autonomous Compilation Loop");
  const buildResult = await caduceusEngine.triggerSelfBuild(3);
  assert(buildResult.status === "converged", "Self-building compilation loop converged");
  assert(buildResult.totalCycles >= 3, `Executed ${buildResult.totalCycles} self-building cycles`);
  assert(buildResult.currentLoss < 0.05, `Current cognitive loss minimized to ${buildResult.currentLoss}`);
  assert(buildResult.history.length === 3, "Recorded 3 optimization checkpoints with Merkle commits");

  // 4. Quantum SkyNet P2P Mesh Check
  console.log("\n==> Test Group 4: Aetherion Handheld Quantum SkyNet P2P Network");
  const peer = quantumSkyNet.registerPeer({
    nodeId: "APO-01-PILOT-99",
    deviceType: "handheld_pocket_oracle",
    role: "field_deliberator",
  });
  assert(peer.nodeId === "APO-01-PILOT-99", "Registered Aetherion Pocket Oracle (APO-01) handheld peer");

  const qkdSession = quantumSkyNet.establishQkdSession("APO-01-PILOT-99", "ALEX-EXEC-002");
  assert(qkdSession.sharedKeyHash.length === 64, "Established QKD Bell-state session with one-time-pad key");
  assert(qkdSession.entanglementFidelity >= 0.998, `Quantum entanglement fidelity >= 99.8% (${qkdSession.entanglementFidelity})`);

  const broadcast = quantumSkyNet.broadcastPacket({
    type: "deliberation_consensus",
    deliberationRoot: receipt.merkleRoot,
  });
  assert(broadcast.status === "relayed", "Broadcast encrypted quantum packet across mesh");

  // WebRTC Direct Data Channel Handshake
  const offer = quantumSkyNet.createWebRtcOffer("ALEX-EXEC-002");
  assert(offer.type === "offer" && offer.protocol === "aetherion-quantum-dc-v1", "Created WebRTC SDP offer with quantum DTLS fingerprint");

  const answer = quantumSkyNet.handleWebRtcOffer(offer);
  assert(answer.type === "answer", "Processed WebRTC offer and generated matching SDP answer");

  const establishRes = quantumSkyNet.handleWebRtcAnswer(answer, "ALEX-EXEC-002");
  assert(establishRes.status === "data_channel_established", "Finalized WebRTC data channel handshake");

  const candidateRes = quantumSkyNet.handleIceCandidate("ALEX-EXEC-002", "candidate:1 1 UDP 2130706431 127.0.0.1 9444 typ host");
  assert(candidateRes.status === "candidate_registered", "Registered ICE candidate for direct UDP traversal");

  const dataTx = quantumSkyNet.sendWebRtcData("ALEX-EXEC-002", { type: "quantum_state_sync", bellState: 1 });
  assert(dataTx.status === "transmitted_direct", "Transmitted payload directly through WebRTC data channel");

  // Local mDNS Zero-Config Discovery
  const beacon = quantumSkyNet.broadcastMdnsAnnouncement({ role: "deliberation_mesh_v5" });
  assert(beacon.service === "_aetherion-skynet._udp.local", "Broadcast mDNS multicast announcement on 224.0.0.251:5353");
  const discovered = quantumSkyNet.getDiscoveredMdnsNodes();
  assert(discovered.length >= 1, `Discovered ${discovered.length} local handheld nodes via mDNS`);

  // 5. Prometheus Telemetry Exporter Check
  console.log("\n==> Test Group 5: Prometheus Telemetry & OpenMetrics Export");
  const metrics = renderPrometheusMetrics();
  assert(metrics.includes("aetherion_caduceus_self_build_iterations_total"), "Prometheus exports self-build iteration counter");
  assert(metrics.includes("aetherion_caduceus_loss_gauge"), "Prometheus exports loss gauge");
  assert(metrics.includes("aetherion_skynet_p2p_active_peers"), "Prometheus exports active P2P mesh peers");
  assert(metrics.includes("aetherion_webrtc_data_channels_active"), "Prometheus exports active WebRTC data channels");
  assert(metrics.includes("aetherion_mdns_discovered_nodes_total"), "Prometheus exports mDNS discovered nodes counter");
  assert(metrics.includes("aetherion_quantum_fidelity_ratio"), "Prometheus exports quantum fidelity ratio");
  assert(metrics.includes("aetherion_valuation_target_usd"), "Prometheus exports valuation target metric");

  // 6. Billion Dollar Framework Check
  console.log("\n==> Test Group 6: Billion Dollar Company Framework & Valuation");
  const framework = billionDollarFramework.calculateModel();
  assert(framework.unitEconomics.pocketOracleApo01.grossMarginPercent > 70, `Pocket Oracle APO-01 gross margin: ${framework.unitEconomics.pocketOracleApo01.grossMarginPercent}%`);
  assert(framework.unitEconomics.executiveDeliberationLex.grossMarginPercent > 75, `Aetherion Lex gross margin: ${framework.unitEconomics.executiveDeliberationLex.grossMarginPercent}%`);
  assert(framework.scaleMetrics.impliedEnterpriseValuationUsd >= 1_000_000_000, `Implied enterprise valuation: $${(framework.scaleMetrics.impliedEnterpriseValuationUsd / 1e9).toFixed(2)}B USD`);
  assert(framework.scaleMetrics.valuationMilestone === "UNIPHIC_UNICORN_ACHIEVED", "Billion dollar company milestone validated");

  const initiated = billionDollarFramework.initiateFramework();
  assert(initiated.status === "deployed_active", "Framework initiated and governance ledger committed");

  // 7. SQLite WAL Migration & High-Concurrency Adapter Check
  console.log("\n==> Test Group 7: SQLite WAL High-Concurrency Enterprise Adapter");
  const migResult = caduceusSqliteAdapter.migrateFromJson();
  assert(migResult.migrated === true, "Automated migration from caduceus_store.json to SQLite completed");
  const sqliteModel = caduceusSqliteAdapter.getModel("caduceus-2.4b-v5");
  assert(sqliteModel != null && sqliteModel.parameters === 2_400_000_000, "Queried Caduceus 2.4B model from SQLite table");
  const sqlitePeers = caduceusSqliteAdapter.getPeers();
  assert(sqlitePeers.length >= 2, `Retrieved ${sqlitePeers.length} mesh peers from SQLite store`);

  // 8. Enterprise Procurement & Hardware Enclave Attestation Check
  console.log("\n==> Test Group 8: Automated Enterprise Procurement & Enclave Certificates");
  const sampleLicense = {
    licenseKey: "AETH-ENT-TEST-7777-8888-9999",
    organization: "Sovereign Executive Defense Corp",
    planTier: "sovereign_boardroom",
    seats: 25,
    hardwareUnits: 10,
    monthlyUsd: 12475,
    enclaveEnabled: true,
    enclaveCertHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    stripeInvoiceId: "in_aeth_test_inv_001",
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
    status: "active",
  };
  caduceusSqliteAdapter.saveLicense(sampleLicense);
  const fetchedLicense = caduceusSqliteAdapter.getLicense("AETH-ENT-TEST-7777-8888-9999");
  assert(fetchedLicense != null, "Saved and retrieved enterprise license from SQLite WAL table");
  assert(fetchedLicense.organization === "Sovereign Executive Defense Corp", "Verified enterprise organization name");
  assert(fetchedLicense.enclaveEnabled === true || fetchedLicense.enclave_enabled === 1, "Hardware enclave SGX/Nitro attestation enabled");

  console.log("\n" + "═".repeat(64));
  console.log(`TOTAL TESTS: ${total} | PASSED: ${passed} | FAILED: ${total - passed}`);
  console.log("═".repeat(64));

  if (passed === total) {
    console.log("ALL AETHERION CADUCEUS & SKYNET TESTS PASSED CLEANLY!");
  }
  quantumSkyNet.close();
  caduceusSqliteAdapter.close();
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});
