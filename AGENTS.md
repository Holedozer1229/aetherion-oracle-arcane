# Architecture rules

- Keep SphinxOS models pure and its route lazy-loaded, with no service, wallet, chain, or storage imports; this preserves an isolated deterministic research laboratory.

- Keep the atomic swap portal lazy-loaded and its verifier/request helpers browser-only and read-only; this isolates the portal and prevents signing or broadcasting.
- Treat the lock verifier as a BTC P2WSH commitment check only, not HTLC or chain validation, until an authoritative fork script specification is supplied.
- Prepare swap requests as local downloadable drafts until an explicit delivery destination is supplied; never imply successful submission.