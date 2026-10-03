/**
 * Shared sign-out used by every logout control so local state never lingers
 * after the session ends.
 */
import { supabase } from "@/integrations/supabase/client";

const LOCAL_KEYS = ["aetherion.lastThread", "aetherion.chatDraft"];

export async function signOutEverywhere(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: "global" });
  } catch {
    try {
      await supabase.auth.signOut();
    } catch {
      /* already gone */
    }
  }
  try {
    for (const k of LOCAL_KEYS) window.localStorage.removeItem(k);
  } catch {
    /* noop */
  }
}
