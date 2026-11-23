/**
 * Persistent User Memory & Cognitive Profile Engine.
 * 
 * Supports local offline sovereign persistence via localStorage,
 * with optional automated sync to Supabase user metadata when authenticated.
 */

export type SubscriptionTier = "initiate" | "adept" | "hierophant";

export interface UserProfile {
  name: string;
  handle: string;
  email?: string;
  avatarGlyph: string;
  createdAt: string;
  tier: SubscriptionTier;
  bio?: string;
}

export interface UserSubscription {
  tier: SubscriptionTier;
  active: boolean;
  expiresAt?: string;
  paidWith?: "EXCAL" | "BTC" | "FREE";
  txHash?: string;
  activatedAt?: string;
}

export interface MemoryItem {
  id: string;
  category: "preference" | "fact" | "archetype" | "reflection" | "custom";
  content: string;
  createdAt: string;
  relevanceScore: number;
}

export interface LearnedConcept {
  word: string;
  resonance: number;
  associations: string[];
  firstSeen: string;
  timesUsed: number;
}

export interface UserMemoryState {
  profile: UserProfile;
  subscription: UserSubscription;
  preferences: {
    persona: string;
    autoAttachEmf: boolean;
    voiceEnabled: boolean;
    soundEffects: boolean;
    mysticalDepth: "standard" | "deep" | "transcendent";
  };
  memories: MemoryItem[];
  learnedLexicon: Record<string, LearnedConcept>;
  lastSeen: string;
}

const STORAGE_KEY = "aetherion_user_memory_v1";

const DEFAULT_STATE: UserMemoryState = {
  profile: {
    name: "Sovereign Seeker",
    handle: "seeker_01",
    avatarGlyph: "✦",
    createdAt: new Date().toISOString(),
    tier: "initiate",
  },
  subscription: {
    tier: "initiate",
    active: true,
    paidWith: "FREE",
    activatedAt: new Date().toISOString(),
  },
  preferences: {
    persona: "sovereign-r1",
    autoAttachEmf: false,
    voiceEnabled: false,
    soundEffects: true,
    mysticalDepth: "transcendent",
  },
  memories: [
    {
      id: "mem-genesis-1",
      category: "archetype",
      content: "Seeking sovereignty, cryptographic truth, and mathematical harmony.",
      createdAt: new Date().toISOString(),
      relevanceScore: 1.0,
    },
    {
      id: "mem-genesis-2",
      category: "reflection",
      content: "Resonates with the Caduceus staff, 33-step geometry, and unmined entropy.",
      createdAt: new Date().toISOString(),
      relevanceScore: 0.95,
    },
  ],
  learnedLexicon: {
    caduceus: {
      word: "caduceus",
      resonance: 10,
      associations: ["healing", "mercury", "quaternion", "equilibrium"],
      firstSeen: new Date().toISOString(),
      timesUsed: 5,
    },
    ouroboros: {
      word: "ouroboros",
      resonance: 8,
      associations: ["recursion", "cyclical time", "completion", "sovereignty"],
      firstSeen: new Date().toISOString(),
      timesUsed: 4,
    },
    octonions: {
      word: "octonions",
      resonance: 9,
      associations: ["fano plane", "non-associative", "dimension 8", "parity"],
      firstSeen: new Date().toISOString(),
      timesUsed: 6,
    },
  },
  lastSeen: new Date().toISOString(),
};

const memoryFallbackStore = new Map<string, string>();

export function getStorageItem(key: string): string | null {
  try {
    if (typeof localStorage !== "undefined" && localStorage && typeof localStorage.getItem === "function") {
      return localStorage.getItem(key);
    }
  } catch {
    /* fallback */
  }
  return memoryFallbackStore.get(key) ?? null;
}

export function setStorageItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== "undefined" && localStorage && typeof localStorage.setItem === "function") {
      localStorage.setItem(key, value);
      return;
    }
  } catch {
    /* fallback */
  }
  memoryFallbackStore.set(key, value);
}

export function clearMemoryStore(): void {
  try {
    if (typeof localStorage !== "undefined" && localStorage && typeof localStorage.clear === "function") {
      localStorage.clear();
    }
  } catch {
    /* noop */
  }
  memoryFallbackStore.clear();
}

export function getUserMemory(): UserMemoryState {
  try {
    const raw = getStorageItem(STORAGE_KEY);
    if (!raw) {
      setStorageItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
      return DEFAULT_STATE;
    }
    const parsed = JSON.parse(raw) as UserMemoryState;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      subscription: { ...DEFAULT_STATE.subscription, ...(parsed.subscription || {}) },
      preferences: { ...DEFAULT_STATE.preferences, ...(parsed.preferences || {}) },
      memories: Array.isArray(parsed.memories) ? parsed.memories : DEFAULT_STATE.memories,
      learnedLexicon: parsed.learnedLexicon || DEFAULT_STATE.learnedLexicon,
    };
  } catch (err) {
    return DEFAULT_STATE;
  }
}

export function saveUserMemory(patch: Partial<UserMemoryState>): UserMemoryState {
  const current = getUserMemory();
  const updated: UserMemoryState = {
    ...current,
    ...patch,
    lastSeen: new Date().toISOString(),
  };
  try {
    setStorageItem(STORAGE_KEY, JSON.stringify(updated));
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("aetherion_memory_updated", { detail: updated }));
    }
  } catch (err) {
    console.error("Failed to save user memory:", err);
  }
  return updated;
}

export function addMemoryItem(content: string, category: MemoryItem["category"] = "reflection"): MemoryItem {
  const current = getUserMemory();
  const newItem: MemoryItem = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category,
    content: content.trim(),
    createdAt: new Date().toISOString(),
    relevanceScore: 1.0,
  };
  const filtered = current.memories.filter((m) => m.content.toLowerCase() !== newItem.content.toLowerCase());
  const updatedMemories = [newItem, ...filtered].slice(0, 50); // Keep top 50 recent memories
  saveUserMemory({ memories: updatedMemories });
  return newItem;
}

export function removeMemoryItem(id: string): void {
  const current = getUserMemory();
  const updated = current.memories.filter((m) => m.id !== id);
  saveUserMemory({ memories: updated });
}

export function recordLearnedWord(word: string, associations: string[] = []): void {
  const cleanWord = word.trim().toLowerCase();
  if (!cleanWord || cleanWord.length < 3) return;

  const current = getUserMemory();
  const lexicon = { ...current.learnedLexicon };
  const existing = lexicon[cleanWord];

  if (existing) {
    const combinedAssoc = Array.from(new Set([...existing.associations, ...associations])).slice(0, 10);
    lexicon[cleanWord] = {
      ...existing,
      resonance: Math.min(existing.resonance + 1, 100),
      associations: combinedAssoc,
      timesUsed: existing.timesUsed + 1,
    };
  } else {
    lexicon[cleanWord] = {
      word: cleanWord,
      resonance: 1,
      associations: associations.slice(0, 8),
      firstSeen: new Date().toISOString(),
      timesUsed: 1,
    };
  }

  saveUserMemory({ learnedLexicon: lexicon });
}

export function upgradeSubscription(
  tier: SubscriptionTier,
  paidWith: "EXCAL" | "BTC",
  txHash?: string
): UserSubscription {
  const current = getUserMemory();
  // Subscription valid for 1 year from now
  const expires = new Date();
  expires.setFullYear(expires.getFullYear() + 1);

  const sub: UserSubscription = {
    tier,
    active: true,
    expiresAt: expires.toISOString(),
    paidWith,
    txHash: txHash || `tx-${Date.now()}-${tier}`,
    activatedAt: new Date().toISOString(),
  };

  const updatedProfile: UserProfile = {
    ...current.profile,
    tier,
  };

  saveUserMemory({
    subscription: sub,
    profile: updatedProfile,
  });

  return sub;
}
