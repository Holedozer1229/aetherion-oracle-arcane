/**
 * Aetherion Caduceus Database — Persistent Storage Layer
 * Stores models, tensor weights, training corpus, Merkle receipts,
 * SkyNet P2P mesh peers, and Billion Dollar Framework metrics.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_DIR = join(__dirname, "../../data");
const DB_FILE = join(DB_DIR, "caduceus_store.json");

export class CaduceusDatabase {
  constructor(filePath = DB_FILE) {
    this.filePath = filePath;
    this.state = {
      meta: {
        version: "1.0.0",
        initializedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      models: {},
      weights: {},
      trainingCorpus: [],
      deliberationReceipts: [],
      skynetPeers: {},
      enterpriseLicenses: {},
      frameworkMetrics: {
        valuationTargetUsd: 1_250_000_000,
        enterpriseSeatsActive: 10_000,
        handheldUnitsDeployed: 50_000,
        enterpriseSeatPriceMonth: 499,
        handheldRetailPrice: 699,
        handheldEnterprisePrice: 2499,
        annualRecurringRevenueUsd: 119_760_000,
        hardwareRevenueRunrateUsd: 87_425_000,
        blendedMultiple: 10.4,
        status: "initiated",
        deployedAt: new Date().toISOString(),
      },
    };
    this.init();
  }

  init() {
    mkdirSync(dirname(this.filePath), { recursive: true });
    if (existsSync(this.filePath)) {
      try {
        const raw = readFileSync(this.filePath, "utf8");
        this.state = JSON.parse(raw);
      } catch (err) {
        console.warn(`[CaduceusDb] Could not read existing DB, resetting: ${err.message}`);
        this.save();
      }
    } else {
      this.bootstrapDefaults();
      this.save();
    }
  }

  save() {
    this.state.meta.updatedAt = new Date().toISOString();
    writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), "utf8");
  }

  bootstrapDefaults() {
    // Model 0: Caduceus-2.4B-v5 Sovereign Handheld Edition
    this.state.models["caduceus-2.4b-v5"] = {
      modelId: "caduceus-2.4b-v5",
      name: "Aetherion CaduceusLLM v5",
      parameters: 2_400_000_000,
      quantization: "int4-ternary",
      layers: 24,
      hiddenDimension: 2048,
      heads: 16,
      contextLength: 8192,
      architecture: "twin-staff-sphinx-anubis",
      version: 5,
      iteration: 1,
      loss: 0.0482,
      status: "active",
      createdAt: new Date().toISOString(),
    };

    // Initialize base layer weights summary
    for (let l = 0; l < 24; l++) {
      const layerKey = `layer_${l}_weights`;
      this.state.weights[layerKey] = {
        layer: l,
        checksum: createHash("sha256").update(`weights_${l}_v5`).digest("hex"),
        dimensions: [2048, 2048],
        sparsity: 0.42,
        ternaryBalance: 0.333,
        updatedAt: new Date().toISOString(),
      };
    }

    // Seed default Handheld SkyNet P2P peers
    this.upsertPeer({
      nodeId: "APO-01-TX-001",
      deviceType: "handheld_pocket_oracle",
      role: "deliberation_mesh",
      ip: "10.137.0.1",
      port: 9444,
      latencyMs: 1.4,
      quantumFidelity: 0.9992,
      entangledQubits: 8,
      lastSeen: new Date().toISOString(),
      status: "online",
    });

    this.upsertPeer({
      nodeId: "ALEX-EXEC-002",
      deviceType: "executive_deliberation_lex",
      role: "boardroom_enclave",
      ip: "10.137.0.2",
      port: 9444,
      latencyMs: 2.1,
      quantumFidelity: 0.9985,
      entangledQubits: 16,
      lastSeen: new Date().toISOString(),
      status: "online",
    });
  }

  recordDeliberation(receipt) {
    this.state.deliberationReceipts.unshift(receipt);
    if (this.state.deliberationReceipts.length > 500) {
      this.state.deliberationReceipts.pop();
    }
    this.save();
    return receipt;
  }

  getDeliberations(limit = 20) {
    return this.state.deliberationReceipts.slice(0, limit);
  }

  getModel(modelId = "caduceus-2.4b-v5") {
    return this.state.models[modelId] || null;
  }

  updateModelLoss(modelId, newLoss, iteration) {
    if (this.state.models[modelId]) {
      this.state.models[modelId].loss = newLoss;
      this.state.models[modelId].iteration = iteration;
      this.state.models[modelId].updatedAt = new Date().toISOString();
      this.save();
    }
  }

  upsertPeer(peerData) {
    this.state.skynetPeers[peerData.nodeId] = {
      ...peerData,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return this.state.skynetPeers[peerData.nodeId];
  }

  getPeers() {
    return Object.values(this.state.skynetPeers);
  }

  getFrameworkMetrics() {
    return this.state.frameworkMetrics;
  }

  updateFrameworkMetrics(updates) {
    this.state.frameworkMetrics = {
      ...this.state.frameworkMetrics,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return this.state.frameworkMetrics;
  }

  saveLicense(license) {
    if (!this.state.enterpriseLicenses) this.state.enterpriseLicenses = {};
    this.state.enterpriseLicenses[license.licenseKey] = {
      ...license,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return this.state.enterpriseLicenses[license.licenseKey];
  }

  getLicense(licenseKey) {
    if (!this.state.enterpriseLicenses) return null;
    return this.state.enterpriseLicenses[licenseKey] || null;
  }

  listLicenses() {
    if (!this.state.enterpriseLicenses) return [];
    return Object.values(this.state.enterpriseLicenses);
  }
}

export const caduceusDb = new CaduceusDatabase();
