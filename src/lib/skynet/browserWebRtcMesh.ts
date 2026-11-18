/**
 * Browser-Native WebRTC Data Channel Mesh Client
 * Connects frontend browsers, Electron desktop instances, and handheld nodes
 * into the Aetherion Quantum SkyNet P2P mesh via RTCPeerConnection.
 */

export interface WebRtcPacket<T = unknown> {
  type: string;
  senderNodeId: string;
  targetNodeId?: string;
  payload: T;
  timestamp: string;
  signature?: string;
}

export type PacketHandler = (packet: WebRtcPacket) => void;

export class BrowserWebRtcMesh {
  private localNodeId: string;
  private serverUrl: string;
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private dataChannels: Map<string, RTCDataChannel> = new Map();
  private packetHandlers: Set<PacketHandler> = new Set();
  private rtcConfig: RTCConfiguration;

  constructor(localNodeId?: string, serverUrl = "http://127.0.0.1:9444") {
    this.localNodeId =
      localNodeId || `BROWSER-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    this.serverUrl = serverUrl;
    this.rtcConfig = {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
      ],
    };
  }

  public getNodeId(): string {
    return this.localNodeId;
  }

  public onPacket(handler: PacketHandler): () => void {
    this.packetHandlers.add(handler);
    return () => this.packetHandlers.delete(handler);
  }

  /**
   * Initiate a WebRTC direct DataChannel connection to target peer
   */
  public async connectToPeer(targetNodeId: string): Promise<boolean> {
    if (this.dataChannels.has(targetNodeId)) {
      const existing = this.dataChannels.get(targetNodeId);
      if (existing && existing.readyState === "open") return true;
    }

    if (typeof RTCPeerConnection === "undefined") {
      // Running in environment without browser WebRTC (e.g., node script)
      return false;
    }

    try {
      const pc = new RTCPeerConnection(this.rtcConfig);
      this.peerConnections.set(targetNodeId, pc);

      const dc = pc.createDataChannel("aetherion-quantum-dc-v1", {
        ordered: true,
      });
      this.setupDataChannel(targetNodeId, dc);

      pc.onicecandidate = async (event) => {
        if (event.candidate) {
          await fetch(`${this.serverUrl}/api/skynet/webrtc/ice-candidate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              peerNodeId: targetNodeId,
              candidate: event.candidate.candidate,
            }),
          }).catch(() => {});
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const res = await fetch(`${this.serverUrl}/api/skynet/webrtc/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "offer",
          sourceNodeId: this.localNodeId,
          targetNodeId,
          sdp: offer.sdp,
        }),
      });

      if (!res.ok) throw new Error(`Signaling rejected: ${res.status}`);
      const answer = (await res.json()) as { sdp?: string };

      if (answer?.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: answer.sdp }));
        return true;
      }
      return false;
    } catch (err) {
      console.warn(`[WebRTC] Peer connection failed to ${targetNodeId}:`, err);
      return false;
    }
  }

  /**
   * Broadcast message to all connected mesh data channels
   */
  public broadcast<T = unknown>(type: string, payload: T): number {
    const packet: WebRtcPacket<T> = {
      type,
      senderNodeId: this.localNodeId,
      payload,
      timestamp: new Date().toISOString(),
    };
    const serialized = JSON.stringify(packet);
    let sentCount = 0;

    for (const [peerId, dc] of this.dataChannels.entries()) {
      if (dc.readyState === "open") {
        try {
          dc.send(serialized);
          sentCount++;
        } catch (err) {
          console.warn(`[WebRTC] Failed to send to ${peerId}:`, err);
        }
      }
    }

    return sentCount;
  }

  public getConnectedPeerCount(): number {
    let count = 0;
    for (const dc of this.dataChannels.values()) {
      if (dc.readyState === "open") count++;
    }
    return count;
  }

  private setupDataChannel(peerNodeId: string, dc: RTCDataChannel) {
    this.dataChannels.set(peerNodeId, dc);

    dc.onopen = () => {
      console.log(`[WebRTC] DataChannel OPEN with ${peerNodeId}`);
    };

    dc.onclose = () => {
      this.dataChannels.delete(peerNodeId);
      console.log(`[WebRTC] DataChannel CLOSED with ${peerNodeId}`);
    };

    dc.onmessage = (event) => {
      try {
        const packet = JSON.parse(event.data as string) as WebRtcPacket;
        for (const handler of this.packetHandlers) {
          handler(packet);
        }
      } catch {
        // Discard malformed frames
      }
    };
  }

  public disconnect() {
    for (const dc of this.dataChannels.values()) {
      dc.close();
    }
    for (const pc of this.peerConnections.values()) {
      pc.close();
    }
    this.dataChannels.clear();
    this.peerConnections.clear();
  }
}
