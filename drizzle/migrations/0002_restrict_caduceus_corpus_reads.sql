DROP POLICY "caduceus_corpus read (auth)" ON public.caduceus_corpus;
ALTER POLICY "caduceus_corpus admin write" ON public.caduceus_corpus
USING ((select public.has_role((select auth.uid()), 'admin')) AND ((select auth.jwt()) ->> 'is_anonymous')::boolean IS NOT TRUE)
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) AND ((select auth.jwt()) ->> 'is_anonymous')::boolean IS NOT TRUE);
REVOKE ALL ON public.caduceus_corpus FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.caduceus_corpus TO authenticated;
GRANT ALL ON public.caduceus_corpus TO service_role;
CREATE OR REPLACE FUNCTION public.match_caduceus_corpus(_query_embedding extensions.vector, _match_count integer DEFAULT 6, _min_similarity double precision DEFAULT 0.30)
 RETURNS TABLE(id uuid, word text, resolution text, hexagram_number integer, aetherion_phase text, harmony numeric, engine_state jsonb, similarity double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR (auth.jwt() ->> 'is_anonymous')::boolean IS TRUE THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN QUERY
  SELECT c.id, c.word, c.resolution, c.hexagram_number, c.aetherion_phase,
         c.harmony, c.engine_state,
         1 - (c.embedding::halfvec(3072) <=> _query_embedding::halfvec(3072))
  FROM public.caduceus_corpus c
  WHERE c.embedding IS NOT NULL
    AND 1 - (c.embedding::halfvec(3072) <=> _query_embedding::halfvec(3072)) >= _min_similarity
  ORDER BY c.embedding::halfvec(3072) <=> _query_embedding::halfvec(3072)
  LIMIT GREATEST(LEAST(_match_count, 30), 1);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.match_caduceus_corpus(extensions.vector, integer, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_caduceus_corpus(extensions.vector, integer, double precision) TO authenticated, service_role;
DO $test$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='caduceus_corpus' AND qual='true') THEN
  RAISE EXCEPTION 'Corpus must not have unrestricted read policies';
 END IF;
 IF has_table_privilege('anon', 'public.caduceus_corpus', 'SELECT') THEN
  RAISE EXCEPTION 'Guests must not have corpus table read access';
 END IF;
 IF has_function_privilege('anon', 'public.match_caduceus_corpus(extensions.vector,integer,double precision)', 'EXECUTE') THEN
  RAISE EXCEPTION 'Guests must not execute corpus retrieval';
 END IF;
 IF NOT has_function_privilege('authenticated', 'public.match_caduceus_corpus(extensions.vector,integer,double precision)', 'EXECUTE') THEN
  RAISE EXCEPTION 'Signed-in oracle retrieval must remain available';
 END IF;
END;
$test$;