import { supabase } from '@/integrations/supabase/client';
export function normalizeSealTxid(value: string) {
  const txid = value.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(txid)) throw new Error('Enter a Bitcoin transaction ID with 64 hexadecimal characters.');
  return txid;
}
export async function saveSeal(txid: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) throw new Error('Sign in to save this transaction to your private seal history.');
  const { error } = await supabase.from('bitcoin_seal_history').upsert({ user_id: user.id, txid: normalizeSealTxid(txid) }, { onConflict: 'user_id,txid', ignoreDuplicates: true });
  if (error) throw new Error('Could not save seal history. Please try again.');
}
export async function refreshSeal(txid: string) {
  const response = await fetch(`https://mempool.space/api/tx/${normalizeSealTxid(txid)}`, { signal: AbortSignal.timeout(10000) });
  if (!response.ok && response.status !== 404) throw new Error('Bitcoin status service is unavailable.');
  let update: { status: string; block_height: number | null; fee_sats: number | null; checked_at: string };
  if (response.status === 404) update = { status: 'not_found', block_height: null, fee_sats: null, checked_at: new Date().toISOString() };
  else {
    const tx = await response.json();
    if (typeof tx.status?.confirmed !== 'boolean' || !Number.isSafeInteger(tx.fee) || tx.fee < 0 || (tx.status.confirmed && (!Number.isSafeInteger(tx.status.block_height) || tx.status.block_height < 0))) throw new Error('Invalid Bitcoin status response.');
    update = { status: tx.status.confirmed ? 'confirmed' : 'mempool', block_height: tx.status.confirmed ? tx.status.block_height : null, fee_sats: tx.fee, checked_at: new Date().toISOString() };
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) throw new Error('Sign in to update saved status.');
  const { error } = await supabase.from('bitcoin_seal_history').update(update).eq('user_id', user.id).eq('txid', txid);
  if (error) throw new Error('Could not save the latest Bitcoin status.');
}
