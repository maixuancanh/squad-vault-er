# SquadVault ER

Solana Blitz V7 hackathon entry for real-time collaborative trading on Solana devnet with MagicBlock Ephemeral Rollups and attestation-gated Private ER.

## What Is Live

- Solana devnet program: `2WrR8jQiyT8bTPN6ixVUV1jTGLiWFdzpX41kj5ekpBfF`
- Latest deployed slot: `481729744`
- MagicBlock TEE validator: `MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo`
- TEE verification: `verifyTeeIntegrity` and `verifyTeeRpcIntegrity` passed against `https://devnet-tee.magicblock.app`
- Private ER sealed order: confirmed with `meta.err=null`
- Commit and undelegate: confirmed with `delegated=false`

## Demo

Start the app:

```bash
npm install
npm run dev
```

Open:

- Public Judge Mode: `https://squad-vault-er.vercel.app/judge`
- Public War Room: `https://squad-vault-er.vercel.app/war-room/alpha-squad-8842?leader=true&threshold=75&deposit=25`
- Local Judge Mode: `http://localhost:3000/judge`
- Local War Room: `http://localhost:3000/war-room/alpha-squad-8842?leader=true&threshold=75&deposit=25`

The full 90-second script and proof table are in `DEMO.md`.

## Hackathon Fit

| Criterion | Evidence |
| --- | --- |
| Eligibility | MagicBlock Ephemeral Rollup integration through `delegate`, `commit`, and `commit_and_undelegate` hooks. |
| Creativity | Collaboration-themed two-wallet squad vault with live orders, threshold voting, and shared invite links. |
| Technical depth | Devnet Anchor program, sealed order commitments, TEE attestation gate, Private ER routing, and L1 settlement proof. |
| Showcase | Public Judge Mode maps each claim to devnet transactions and a 90-second live demo path. |

## Verified Proofs

| Step | Path | Result | Signature |
| --- | --- | --- | --- |
| Program upgrade | L1 | slot `481729744` | `3fk8gVbs845KA7xgrHX2fhuPBV22Xv5C2Knrhe8drqiiJijVVf81NkVVG7L81TXjkWPYfgvFMETwsff8Tvzokxft` |
| Delegate vault | L1 | `delegated=true` | `mewC8yFKkCH23eayeQpEVa37Z3rpQhCTjQB391uq9Eyjxc5mPpw97Rd1shLM7gNmm1cFSnpD1w3MNc1WypwoY28` |
| Sealed order | PER | `meta.err=null` | `3pKBXuDKQo7qfReicA3mfd8QZJ6iZH4szZEevDWpPsx7aLrSZFVgVmgCWAuKaY9zZmnWRfBzyijMMDHtgpqbsqhG` |
| Commit and undelegate | PER | `delegated=false` | `5GmCwnicNr5gJxzCrDbyjygWz4czYRppP92FuQh2svfddS6saNKsSgjyKbrFCTq8WKUjDjHdeGncbKFeDJF9ekju` |

## Architecture

- `programs/squad_vault/src/lib.rs`: Anchor program for vault creation, MagicBlock delegation, sealed order commitments, reveal, vote, commit, and undelegate.
- `lib/squad-vault-client.ts`: Solana/MagicBlock client helpers for L1, ER, and PER routing.
- `app/war-room/[id]/page.tsx`: Two-wallet collaborative war room.
- `app/judge/page.tsx`: Judge-facing proof dashboard.
- `app/api/tee/verify/route.ts`: Server-side TEE attestation verification.

## Claim Boundaries

- `100% Protected` is shown only after TEE attestation succeeds.
- Delegated vault actions require a TEE token and route through Private ER.
- Generic ER fallback is blocked for protected delegated actions.
- Devnet SOL and test infrastructure only; no mainnet funds are used.
