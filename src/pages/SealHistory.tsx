import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PageHead } from '@/components/PageHead';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { saveSeal, refreshSeal } from '@/lib/sealHistory';
export default function SealHistory() {
  const [txid, setTxid] = useState('');
  const [page, setPage] = useState(0);
  const client = useQueryClient();
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') window.setTimeout(() => { void client.resetQueries({ queryKey: ['seal-history'] }); }, 0);
    });
    return () => subscription.unsubscribe();
  }, [client]);
  const history = useQuery({ queryKey: ['seal-history', page], refetchInterval: 30000, queryFn: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || user.is_anonymous) return { signedIn: false, rows: [] };
    const { data, error } = await supabase.from('bitcoin_seal_history').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * 20, page * 20 + 19);
    if (error) throw new Error('Could not load your history.');
    return { signedIn: true, rows: data };
  }});
  const save = useMutation({ mutationFn: saveSeal, onSuccess: () => { setTxid(''); void client.invalidateQueries({ queryKey: ['seal-history'] }); } });
  const refresh = useMutation({ mutationFn: async () => { await Promise.all((history.data?.rows ?? []).map(row => refreshSeal(row.txid))); }, onSettled: () => { void client.invalidateQueries({ queryKey: ['seal-history'] }); } });
  return <main className="min-h-screen bg-background text-foreground px-5 py-12"><PageHead title="Bitcoin Seal History — Aetherion" description="Private Bitcoin seal transaction history." path="/seal-history" noIndex /><div className="max-w-4xl mx-auto space-y-6">
    <Link to="/aethernet" className="text-primary underline">Back to Aethernet</Link><h1 className="text-3xl font-display">Bitcoin Seal History</h1>
    <p className="text-muted-foreground">Private to your account. Saved status is a last-observed Bitcoin transaction status, not proof of inscription content. Refresh checks mempool.space; no wallet signing or payments occur here.</p>
    {history.isPending && <p role="status">Loading history…</p>}{history.isError && <p role="alert">{history.error.message}</p>}
    {history.data && !history.data.signedIn && <Link to="/auth" className="text-primary underline">Sign in to view and save your seal history</Link>}
    {history.data?.signedIn && <><form onSubmit={e => { e.preventDefault(); save.mutate(txid); }} className="flex flex-wrap gap-3"><Input aria-label="Bitcoin transaction ID" value={txid} onChange={e => setTxid(e.target.value)} className="flex-1 min-w-48" placeholder="64-character transaction ID" /><Button disabled={save.isPending}>Save transaction</Button></form><Button variant="outline" disabled={refresh.isPending || !history.data.rows.length} onClick={() => refresh.mutate()}>Refresh Bitcoin statuses</Button>
    {!history.data.rows.length && <p>No saved seals yet.</p>}
    {history.data.rows.map(row => <article key={row.id} className="rounded-xl border border-border bg-card p-5 space-y-2"><a className="text-primary underline font-mono break-all text-sm" href={`https://mempool.space/tx/${row.txid}`} target="_blank" rel="noreferrer">{row.txid}</a><p>Status: {row.status === 'unknown' ? 'Not checked yet' : row.status === 'not_found' ? 'Not found by status service' : row.status}</p>{row.block_height !== null && <p>Block height: {row.block_height}</p>}{row.fee_sats !== null && <p>Fee: {row.fee_sats} sats</p>}<p className="text-sm text-muted-foreground">Saved: {new Date(row.created_at).toLocaleString()} · Last checked: {row.checked_at ? new Date(row.checked_at).toLocaleString() : 'Never'}</p></article>)}
    <div className="flex gap-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><span>Page {page + 1}</span><Button variant="outline" disabled={history.data.rows.length < 20} onClick={() => setPage(p => p + 1)}>Next</Button></div></>}
    {(save.error || refresh.error) && <p role="alert" className="text-destructive">{(save.error || refresh.error)?.message}</p>}
  </div></main>;
}
