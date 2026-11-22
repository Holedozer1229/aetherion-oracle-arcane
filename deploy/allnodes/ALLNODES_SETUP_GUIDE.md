# ALLNODES HOSTING & STACK DEPLOYMENT GUIDE

**Target Host**: [Allnodes Dedicated Server & VPS Hosting](https://www.allnodes.com/server/host)  
**Location Recommendation**: **Ashburn (Virginia, US)** or **Frankfurt (Germany)** — lowest latency to Ethereum block builders (Flashbots, Titan, BeaverBuild).

---

### The Three Managed Services Hosted on Allnodes

```mermaid
flowchart TD
    subgraph AllnodesHost["Allnodes Dedicated Host / VPS"]
        Watcher["1. MEV & Underwriter Settlement Watcher
        (Listens 24/7 on Ethereum Mainnet for bundle fill)"]
        Caduceus["2. Caduceus Soft Silicon Server (Port 8765)
        (Verifiable Cognition API & ISA Control Plane)"]
        Miner["3. Tetra-PoW EXCAL Continuous Miner
        (Background CPU Mining — 50 EXCAL per block)"]
        RPC["4. Private RPC Proxy & Flashbots Direct
        (Zero-rate-limit private endpoint)"]
    end

    Watcher --> Ethereum["Ethereum Mainnet (Block Builders)"]
    Caduceus --> Clients["Aetherion Web & Handheld Clients"]
    Miner --> Ledger["EXCAL Cryptographic Ledger"]
```

---

### Step-by-Step Setup on Allnodes

#### Step 1: Order Server on Allnodes
1. Go to [https://www.allnodes.com/server/host](https://www.allnodes.com/server/host).
2. Select **Dedicated Server** or **VPS**:
   * **Recommended Spec**:
     * **CPU**: 4+ vCPU (or AMD EPYC bare-metal for mining acceleration).
     * **RAM**: 8 GB – 16 GB.
     * **Storage**: 100 GB NVMe SSD.
     * **Location**: Ashburn, US (closest to Flashbots builders).
     * **OS**: Ubuntu 22.04 LTS or 24.04 LTS.
3. Complete checkout and copy your server IP address and SSH root login.

---

#### Step 2: One-Line Stack Initialization
Connect to your Allnodes server via SSH from PowerShell or terminal:

```bash
ssh root@<YOUR_ALLNODES_IP>
```

Run this single command to clone the repo and start all three services under **PM2**:

```bash
git clone https://github.com/aetherion/aetherion-oracle-arcane.git && \
cd aetherion-oracle-arcane && \
chmod +x ./scripts/bootstrap-allnodes-host.sh && \
./scripts/bootstrap-allnodes-host.sh
```

---

#### Step 3: Verify Live Daemon Status

Check your running services:
```bash
pm2 status
```

Output:
```
┌────┬─────────────────────────┬─────────┬──────┬────────┬─────────┐
│ id │ name                    │ mode    │ ↺    │ status │ cpu     │
├────┼─────────────────────────┼─────────┼──────┼────────┼─────────┤
│ 0  │ aetherion-mev-watcher   │ fork    │ 0    │ online │ 0.5%    │
│ 1  │ aetherion-caduceus      │ fork    │ 0    │ online │ 0.2%    │
│ 2  │ aetherion-tetra-miner   │ fork    │ 0    │ online │ 98.2%   │
└────┴─────────────────────────┴─────────┴──────┴────────┴─────────┘
```

* **Stream live watcher logs**:
  ```bash
  pm2 logs aetherion-mev-watcher
  ```
* **Stream mining logs**:
  ```bash
  pm2 logs aetherion-tetra-miner
  ```

---

#### Step 4: Configure Private Dedicated RPC Endpoint
In `aetherion-oracle-arcane/.env` on your Allnodes server:

```env
ETH_RPC_URL="https://ethereum.publicnode.com"
FLASHBOTS_RELAY_URL="https://relay.flashbots.net"
CADUCEUS_PORT=8765
```

---

### Benefits of Running This Stack on Allnodes

1. **Zero Downtime for Settlement**: You no longer need to keep your laptop awake waiting for Wintermute or block builders to execute the trade. The Allnodes host monitors Mainnet 24 hours a day, 7 days a week.
2. **Dedicated Mining Hashrate**: The CPU on the Allnodes server mines Tetra-PoW EXCAL blocks non-stop without throttling your personal computer.
3. **Sub-10ms Latency to Flashbots**: Hosting in Ashburn places your bundle broadcaster milliseconds away from Titan and BeaverBuild mempools.
