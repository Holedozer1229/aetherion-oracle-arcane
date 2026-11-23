# Camelot Fair: Rise of Excalibur × SkyNet

## Integration intent

Connect the first-person skill/strategy game to the same SkyNet peer fabric used by Aetherion chat and compute. The game is a SkyNet service, not a second network:

- Players authenticate to a game session.
- The game can request wallet balance and transaction status.
- Game servers publish signed, replay-resistant match attestations.
- EXCAL chain services quote and verify gameplay-related transactions.
- SkyNet can carry matchmaking, lobby presence, game events, and authenticated service calls.
- Public game nodes may expose server discovery and telemetry; private player data remains addressed/encrypted.

The game repository name appears in the existing integration handoff as `Camelot-Fair-Rise-of-Excalibur`. Its current source repository URL and game-engine implementation were not available in the Aetherion repo audit, so this commit adds the shared bridge contract here rather than pretending to have modified the game client.

## Gameplay economy principles

EXCAL should be a utility layer for play, not a way to buy victory.

Suggested first integration:
1. **Wallet linking:** non-custodial wallet signature challenge; no seed phrases/private keys ever enter the game.
2. **Read-only profile:** show confirmed EXCAL balance and transaction history.
3. **Optional utility spending:** cosmetics, crafting materials, optional tournament entry, and player-market settlement. Show exact amount and network fee before wallet approval.
4. **Skill-first progression:** core weapons, movement, tactical abilities, campaign access, and competitive matchmaking remain earnable through play. Avoid pay-to-win stats.
5. **Verified rewards:** game server proposes a reward only after server-authoritative match validation; chain adapter settles it under a separately approved budget/ruleset. Client-reported kills, score, or elapsed time are never sufficient.
6. **Receipts:** publish transaction IDs and signed match/result commitments, not wallet secrets or private anti-cheat telemetry.

## Required trust boundaries

- The client is untrusted. Game servers own authoritative match state.
- SkyNet transports messages; it does not validate gameplay or authorize token transfers.
- Wallet signature proves control of an address, not player skill or entitlement.
- A balance display is read-only and must use the canonical EXCAL chain/indexer.
- Payments require explicit wallet confirmation and finalized chain receipts.
- Rewards require replay-resistant server challenges, deterministic ruleset/build hashes, anti-cheat review, rate limits, and a capped reward budget.
- Never mint EXCAL from a game client. Do not change EXCAL consensus or monetary issuance in this integration.
- Support disconnect/reconnect and duplicate message delivery idempotently.

## Shared contract added

`src/lib/skynet/camelotGameBridge.ts` defines a versioned game envelope, player session, match attestation, EXCAL quote, and structural validators. Structural validation is not authentication: verify Ed25519 signatures, node/player binding, session authorization, nonce uniqueness, match validity, and chain finality before processing.

## SkyNet service registration target

Advertise a game service such as `camelot-game` with capabilities:
- `lobby.discover`
- `matchmaking.request`
- `player.session`
- `wallet.balance.read`
- `gameplay.attestation.submit`
- `economy.quote`
- `economy.receipt.read`

Do not advertise `economy.reward.settle` until the trusted server and treasury policy are implemented and audited.

## Implementation sequence

1. Obtain the actual game repository and identify Unity/UE5 engine, networking stack, authoritative server, and current wallet bridge.
2. Implement the SkyNet SDK adapter in the game repo using the shared envelope.
3. Add wallet connect/sign-message and read-only balance first.
4. Connect lobby/matchmaking and session lifecycle over authenticated SkyNet peers.
5. Add game server match attestations and anti-cheat validation.
6. Add EXCAL transaction quoting and wallet-confirmed spending for non-pay-to-win utility items.
7. Add rewards only after token contract/network, treasury budget, legal/compliance review, and replay/abuse tests are settled.
8. Run cross-client integration tests and independent security review before mainnet use.

## No assumptions made

The handoff config in the separate Excalibur token repository labels the token symbol EXCAL and canonical symbol EXS, with 8 decimals and a 21M supply. This SkyNet adapter does not hardcode that older economic policy or assume the game is already connected to that token contract. Confirm the canonical chain ID, asset contract/address, decimals, wallet standards, and current EXCAL issuance rules from the actual game/chain repositories before enabling transactions.
