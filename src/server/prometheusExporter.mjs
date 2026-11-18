/**
 * Prometheus Metrics Exporter for Aetherion Caduceus & Quantum SkyNet
 * Conforms to OpenMetrics / Prometheus standard text format.
 */

import { caduceusEngine } from "./caduceusEngine.mjs";
import { quantumSkyNet } from "./quantumSkyNet.mjs";
import { caduceusDb } from "./caduceusDb.mjs";

export function renderPrometheusMetrics() {
  const engineStatus = caduceusEngine.getStatus();
  const skyNetStatus = quantumSkyNet.getTopology();
  const metrics = caduceusDb.getFrameworkMetrics();

  const lines = [
    "# HELP aetherion_caduceus_self_build_iterations_total Total self-building compilation cycles executed",
    "# TYPE aetherion_caduceus_self_build_iterations_total counter",
    `aetherion_caduceus_self_build_iterations_total ${engineStatus.selfBuildCycles}`,
    "",
    "# HELP aetherion_caduceus_loss_gauge Current cognitive convergence loss",
    "# TYPE aetherion_caduceus_loss_gauge gauge",
    `aetherion_caduceus_loss_gauge ${engineStatus.currentLoss}`,
    "",
    "# HELP aetherion_caduceus_inference_requests_total Total verified deliberation inferences served",
    "# TYPE aetherion_caduceus_inference_requests_total counter",
    `aetherion_caduceus_inference_requests_total ${engineStatus.totalInferences}`,
    "",
    "# HELP aetherion_skynet_p2p_active_peers Active quantum mesh peers connected",
    "# TYPE aetherion_skynet_p2p_active_peers gauge",
    `aetherion_skynet_p2p_active_peers ${skyNetStatus.totalActivePeers}`,
    "",
    "# HELP aetherion_skynet_packets_routed_total Packets routed across quantum mesh",
    "# TYPE aetherion_skynet_packets_routed_total counter",
    `aetherion_skynet_packets_routed_total ${skyNetStatus.totalPacketsRouted}`,
    "",
    "# HELP aetherion_quantum_fidelity_ratio Mean Bell-state entanglement fidelity across channels",
    "# TYPE aetherion_quantum_fidelity_ratio gauge",
    `aetherion_quantum_fidelity_ratio ${skyNetStatus.averageFidelity}`,
    "",
    "# HELP aetherion_quantum_entangled_pairs_active Number of active quantum entangled state channels",
    "# TYPE aetherion_quantum_entangled_pairs_active gauge",
    `aetherion_quantum_entangled_pairs_active ${skyNetStatus.entangledPairsActive}`,
    "",
    "# HELP aetherion_quantum_skin_depth_nanometers Hatano-Nelson non-Hermitian skin depth parameter",
    "# TYPE aetherion_quantum_skin_depth_nanometers gauge",
    `aetherion_quantum_skin_depth_nanometers ${skyNetStatus.skinDepthNm}`,
    "",
    "# HELP aetherion_qkd_secure_keys_established_total Total QKD one-time-pad keys established",
    "# TYPE aetherion_qkd_secure_keys_established_total counter",
    `aetherion_qkd_secure_keys_established_total ${skyNetStatus.totalKeysEstablished}`,
    "",
    "# HELP aetherion_enterprise_arr_usd Annual recurring revenue from enterprise deliberation seats",
    "# TYPE aetherion_enterprise_arr_usd gauge",
    `aetherion_enterprise_arr_usd ${metrics.annualRecurringRevenueUsd}`,
    "",
    "# HELP aetherion_valuation_target_usd Enterprise valuation target according to billion dollar framework",
    "# TYPE aetherion_valuation_target_usd gauge",
    `aetherion_valuation_target_usd ${metrics.valuationTargetUsd}`,
    "",
    "# HELP aetherion_handheld_units_deployed Handheld Pocket Oracle (APO-01) devices deployed",
    "# TYPE aetherion_handheld_units_deployed gauge",
    `aetherion_handheld_units_deployed ${metrics.handheldUnitsDeployed}`,
    "",
    "# HELP aetherion_webrtc_data_channels_active Active peer-to-peer WebRTC data channels",
    "# TYPE aetherion_webrtc_data_channels_active gauge",
    `aetherion_webrtc_data_channels_active ${skyNetStatus.webRtcChannels.activeCount}`,
    "",
    "# HELP aetherion_mdns_discovered_nodes_total Handheld devices discovered via local mDNS multicast",
    "# TYPE aetherion_mdns_discovered_nodes_total gauge",
    `aetherion_mdns_discovered_nodes_total ${skyNetStatus.mDnsDiscovery.discoveredNodesCount}`,
    "",
  ];

  return lines.join("\n");
}
