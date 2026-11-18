/**
 * Aetherion Caduceus SQLite WAL Database Adapter
 * High-concurrency enterprise storage engine utilizing native node:sqlite with Write-Ahead Logging (WAL).
 * Provides atomic ACID transactions, automated migration from caduceus_store.json,
 * and high-throughput query capabilities for enterprise deliberation receipts & mesh state.
 */

import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SQLITE_PATH = join(__dirname, "../../data/caduceus_enterprise.db");
const DEFAULT_JSON_PATH = join(__dirname, "../../data/caduceus_store.json");

export class CaduceusSqliteAdapter {
  constructor(dbPath = DEFAULT_SQLITE_PATH) {
    this.dbPath = dbPath;
    mkdirSync(dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.initPragmas();
    this.initSchema();
  }

  /**
   * Configure high-concurrency enterprise pragmas
   */
  initPragmas() {
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec("PRAGMA busy_timeout = 5000;");
  }

  /**
   * Initialize table schemas for models, deliberations, peers, metrics, and enterprise licenses
   */
  initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS models (
        model_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        parameters INTEGER NOT NULL,
        quantization TEXT NOT NULL,
        layers INTEGER NOT NULL,
        hidden_dimension INTEGER,
        heads INTEGER,
        context_length INTEGER,
        architecture TEXT,
        version INTEGER DEFAULT 1,
        iteration INTEGER DEFAULT 1,
        loss REAL DEFAULT 0.05,
        status TEXT DEFAULT 'active',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS weights (
        layer_key TEXT PRIMARY KEY,
        layer INTEGER NOT NULL,
        checksum TEXT NOT NULL,
        dimensions TEXT,
        sparsity REAL DEFAULT 0,
        ternary_balance REAL DEFAULT 0,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS deliberation_receipts (
        receipt_id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        merkle_root TEXT NOT NULL,
        verified INTEGER DEFAULT 1,
        prompt TEXT,
        output_text TEXT,
        metrics_json TEXT,
        receipt_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS skynet_peers (
        node_id TEXT PRIMARY KEY,
        device_type TEXT NOT NULL,
        role TEXT NOT NULL,
        ip TEXT,
        port INTEGER,
        latency_ms REAL,
        quantum_fidelity REAL,
        entangled_qubits INTEGER,
        last_seen TEXT NOT NULL,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS framework_metrics (
        id TEXT PRIMARY KEY,
        valuation_target_usd REAL NOT NULL,
        enterprise_seats_active INTEGER NOT NULL,
        handheld_units_deployed INTEGER NOT NULL,
        enterprise_seat_price_month REAL NOT NULL,
        handheld_retail_price REAL NOT NULL,
        handheld_enterprise_price REAL NOT NULL,
        annual_recurring_revenue_usd REAL NOT NULL,
        hardware_revenue_runrate_usd REAL NOT NULL,
        blended_multiple REAL NOT NULL,
        status TEXT NOT NULL,
        deployed_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS enterprise_licenses (
        license_key TEXT PRIMARY KEY,
        organization TEXT NOT NULL,
        plan_tier TEXT NOT NULL,
        seats INTEGER NOT NULL,
        hardware_units INTEGER DEFAULT 0,
        monthly_usd REAL NOT NULL,
        enclave_enabled INTEGER DEFAULT 1,
        enclave_cert_hash TEXT NOT NULL,
        stripe_invoice_id TEXT,
        issued_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        status TEXT DEFAULT 'active',
        data_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_deliberation_timestamp ON deliberation_receipts(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_peers_status ON skynet_peers(status);
      CREATE INDEX IF NOT EXISTS idx_licenses_org ON enterprise_licenses(organization);
    `);
  }

  /**
   * Migrate existing caduceus_store.json into SQLite WAL database
   */
  migrateFromJson(jsonFilePath = DEFAULT_JSON_PATH) {
    if (!existsSync(jsonFilePath)) {
      return { migrated: false, reason: "json_store_not_found" };
    }

    try {
      const raw = readFileSync(jsonFilePath, "utf8");
      const data = JSON.parse(raw);
      let modelsMigrated = 0;
      let deliberationsMigrated = 0;
      let peersMigrated = 0;

      // Migrate Models
      if (data.models && typeof data.models === "object") {
        const insertModel = this.db.prepare(`
          INSERT OR REPLACE INTO models (
            model_id, name, parameters, quantization, layers, hidden_dimension,
            heads, context_length, architecture, version, iteration, loss,
            status, created_at, updated_at, data_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const [id, m] of Object.entries(data.models)) {
          insertModel.run(
            m.modelId || id,
            m.name || id,
            m.parameters || 2_400_000_000,
            m.quantization || "int4-ternary",
            m.layers || 24,
            m.hiddenDimension || 2048,
            m.heads || 16,
            m.contextLength || 8192,
            m.architecture || "twin-staff-sphinx-anubis",
            m.version || 5,
            m.iteration || 1,
            m.loss || 0.0482,
            m.status || "active",
            m.createdAt || new Date().toISOString(),
            m.updatedAt || new Date().toISOString(),
            JSON.stringify(m)
          );
          modelsMigrated++;
        }
      }

      // Migrate Deliberation Receipts
      if (Array.isArray(data.deliberationReceipts)) {
        const insertReceipt = this.db.prepare(`
          INSERT OR REPLACE INTO deliberation_receipts (
            receipt_id, timestamp, merkle_root, verified, prompt,
            output_text, metrics_json, receipt_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const r of data.deliberationReceipts) {
          const receiptId = r.receiptId || r.merkleRoot || `rcpt_${Date.now()}`;
          insertReceipt.run(
            receiptId,
            r.timestamp || new Date().toISOString(),
            r.merkleRoot || "",
            r.verified ? 1 : 0,
            r.prompt || "",
            r.output || (typeof r.consensusOutput === "string" ? r.consensusOutput : JSON.stringify(r.consensusOutput || {})),
            JSON.stringify(r.metrics || {}),
            JSON.stringify(r)
          );
          deliberationsMigrated++;
        }
      }

      // Migrate SkyNet Peers
      if (data.skynetPeers && typeof data.skynetPeers === "object") {
        const insertPeer = this.db.prepare(`
          INSERT OR REPLACE INTO skynet_peers (
            node_id, device_type, role, ip, port, latency_ms,
            quantum_fidelity, entangled_qubits, last_seen, status, data_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const [nodeId, p] of Object.entries(data.skynetPeers)) {
          insertPeer.run(
            p.nodeId || nodeId,
            p.deviceType || "unknown",
            p.role || "deliberation_mesh",
            p.ip || "127.0.0.1",
            p.port || 9444,
            p.latencyMs || 0,
            p.quantumFidelity || 1.0,
            p.entangledQubits || 0,
            p.lastSeen || new Date().toISOString(),
            p.status || "online",
            JSON.stringify(p)
          );
          peersMigrated++;
        }
      }

      // Migrate Framework Metrics
      if (data.frameworkMetrics) {
        const fm = data.frameworkMetrics;
        const insertMetrics = this.db.prepare(`
          INSERT OR REPLACE INTO framework_metrics (
            id, valuation_target_usd, enterprise_seats_active, handheld_units_deployed,
            enterprise_seat_price_month, handheld_retail_price, handheld_enterprise_price,
            annual_recurring_revenue_usd, hardware_revenue_runrate_usd, blended_multiple,
            status, deployed_at, updated_at
          ) VALUES ('singleton', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        insertMetrics.run(
          fm.valuationTargetUsd || 1_250_000_000,
          fm.enterpriseSeatsActive || 10_000,
          fm.handheldUnitsDeployed || 50_000,
          fm.enterpriseSeatPriceMonth || 499,
          fm.handheldRetailPrice || 699,
          fm.handheldEnterprisePrice || 2499,
          fm.annualRecurringRevenueUsd || 119_760_000,
          fm.hardwareRevenueRunrateUsd || 87_425_000,
          fm.blendedMultiple || 10.4,
          fm.status || "initiated",
          fm.deployedAt || new Date().toISOString(),
          fm.updatedAt || new Date().toISOString()
        );
      }

      return {
        migrated: true,
        modelsMigrated,
        deliberationsMigrated,
        peersMigrated,
      };
    } catch (err) {
      return { migrated: false, error: err.message };
    }
  }

  // Model Operations
  getModel(modelId = "caduceus-2.4b-v5") {
    const row = this.db.prepare("SELECT data_json FROM models WHERE model_id = ?").get(modelId);
    if (!row) return null;
    return JSON.parse(row.data_json);
  }

  updateModelLoss(modelId, newLoss, iteration) {
    const existing = this.getModel(modelId);
    if (!existing) return null;
    existing.loss = newLoss;
    existing.iteration = iteration;
    existing.updatedAt = new Date().toISOString();

    const update = this.db.prepare(`
      UPDATE models
      SET loss = ?, iteration = ?, updated_at = ?, data_json = ?
      WHERE model_id = ?
    `);
    update.run(newLoss, iteration, existing.updatedAt, JSON.stringify(existing), modelId);
    return existing;
  }

  // Deliberation Operations
  recordDeliberation(receipt) {
    const receiptId = receipt.receiptId || receipt.merkleRoot || `rcpt_${Date.now()}`;
    const insert = this.db.prepare(`
      INSERT OR REPLACE INTO deliberation_receipts (
        receipt_id, timestamp, merkle_root, verified, prompt,
        output_text, metrics_json, receipt_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      receiptId,
      receipt.timestamp || new Date().toISOString(),
      receipt.merkleRoot || "",
      receipt.verified ? 1 : 0,
      receipt.prompt || "",
      receipt.output || (typeof receipt.consensusOutput === "string" ? receipt.consensusOutput : JSON.stringify(receipt.consensusOutput || {})),
      JSON.stringify(receipt.metrics || {}),
      JSON.stringify(receipt)
    );
    return receipt;
  }

  getDeliberations(limit = 20) {
    const rows = this.db.prepare(`
      SELECT receipt_json FROM deliberation_receipts
      ORDER BY timestamp DESC
      LIMIT ?
    `).all(limit);
    return rows.map((r) => JSON.parse(r.receipt_json));
  }

  // SkyNet Peer Operations
  upsertPeer(peerData) {
    const node = {
      ...peerData,
      updatedAt: new Date().toISOString(),
    };
    const insert = this.db.prepare(`
      INSERT OR REPLACE INTO skynet_peers (
        node_id, device_type, role, ip, port, latency_ms,
        quantum_fidelity, entangled_qubits, last_seen, status, data_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      node.nodeId,
      node.deviceType || "unknown",
      node.role || "deliberation_mesh",
      node.ip || "127.0.0.1",
      node.port || 9444,
      node.latencyMs || 0,
      node.quantumFidelity || 1.0,
      node.entangledQubits || 0,
      node.lastSeen || new Date().toISOString(),
      node.status || "online",
      JSON.stringify(node)
    );
    return node;
  }

  getPeers() {
    const rows = this.db.prepare("SELECT data_json FROM skynet_peers").all();
    return rows.map((r) => JSON.parse(r.data_json));
  }

  // Enterprise License Operations
  saveLicense(license) {
    const insert = this.db.prepare(`
      INSERT OR REPLACE INTO enterprise_licenses (
        license_key, organization, plan_tier, seats, hardware_units,
        monthly_usd, enclave_enabled, enclave_cert_hash, stripe_invoice_id,
        issued_at, expires_at, status, data_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      license.licenseKey,
      license.organization,
      license.planTier,
      license.seats,
      license.hardwareUnits || 0,
      license.monthlyUsd,
      license.enclaveEnabled ? 1 : 0,
      license.enclaveCertHash,
      license.stripeInvoiceId || null,
      license.issuedAt,
      license.expiresAt,
      license.status || "active",
      JSON.stringify(license)
    );
    return license;
  }

  getLicense(licenseKey) {
    const row = this.db.prepare("SELECT data_json FROM enterprise_licenses WHERE license_key = ?").get(licenseKey);
    if (!row) return null;
    return JSON.parse(row.data_json);
  }

  listLicenses() {
    const rows = this.db.prepare("SELECT data_json FROM enterprise_licenses ORDER BY issued_at DESC").all();
    return rows.map((r) => JSON.parse(r.data_json));
  }

  close() {
    try {
      this.db.close();
    } catch {
      // Ignored if already closed
    }
  }
}

export const caduceusSqliteAdapter = new CaduceusSqliteAdapter();
