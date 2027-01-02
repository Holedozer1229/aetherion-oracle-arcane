CREATE TABLE public.bitcoin_seal_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 txid text NOT NULL CHECK (txid ~ '^[0-9a-f]{64}$'),
 status text NOT NULL DEFAULT 'unknown' CHECK (status IN ('unknown','mempool','confirmed','not_found')),
 block_height bigint,
 fee_sats bigint,
 checked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,txid)
);
CREATE INDEX bitcoin_seal_history_user_created_idx ON public.bitcoin_seal_history(user_id,created_at DESC,id DESC);
GRANT SELECT,INSERT,UPDATE ON public.bitcoin_seal_history TO authenticated;
GRANT ALL ON public.bitcoin_seal_history TO service_role;
ALTER TABLE public.bitcoin_seal_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own seal history" ON public.bitcoin_seal_history FOR SELECT TO authenticated USING (user_id=(select auth.uid()) AND ((select auth.jwt())->>'is_anonymous')::boolean IS NOT TRUE);
CREATE POLICY "Save own seal history" ON public.bitcoin_seal_history FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()) AND ((select auth.jwt())->>'is_anonymous')::boolean IS NOT TRUE);
CREATE POLICY "Update own seal history" ON public.bitcoin_seal_history FOR UPDATE TO authenticated USING (user_id=(select auth.uid()) AND ((select auth.jwt())->>'is_anonymous')::boolean IS NOT TRUE) WITH CHECK (user_id=(select auth.uid()) AND ((select auth.jwt())->>'is_anonymous')::boolean IS NOT TRUE);