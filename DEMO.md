# SquadVault ER Judge Demo

## Live URLs

- Public Judge Mode: `https://squad-vault-er.vercel.app/judge`
- Public War Room: `https://squad-vault-er.vercel.app/war-room/alpha-squad-8842?leader=true&threshold=75&deposit=25`
- Local Judge Mode: `http://127.0.0.1:3000/judge`
- Local War Room: `http://127.0.0.1:3000/war-room/alpha-squad-8842?leader=true&threshold=75&deposit=25`
- Program: `https://solscan.io/account/2WrR8jQiyT8bTPN6ixVUV1jTGLiWFdzpX41kj5ekpBfF?cluster=devnet`

## Hackathon Rubric Map

| Criterion | Demo Moment |
| --- | --- |
| Eligibility | Show the Judge Mode proof cards for MagicBlock ER delegate, PER sealed order, and commit/undelegate. |
| Creativity | Open the squad invite in two browsers/wallets and show both users viewing the same vault state. |
| Technical depth | Verify TEE, place a sealed order commitment, reveal from the creator browser, vote, then settle. |
| Showcase | Keep the Proof Timeline visible and click any Solscan-linked transaction when asked for evidence. |

## Verified Devnet Proofs

| Step | Path | Result | Signature |
| --- | --- | --- | --- |
| Program upgrade | L1 | slot `481729744` | `3fk8gVbs845KA7xgrHX2fhuPBV22Xv5C2Knrhe8drqiiJijVVf81NkVVG7L81TXjkWPYfgvFMETwsff8Tvzokxft` |
| Delegate vault | L1 | `delegated=true`, validator `MTEW...xzo` | `mewC8yFKkCH23eayeQpEVa37Z3rpQhCTjQB391uq9Eyjxc5mPpw97Rd1shLM7gNmm1cFSnpD1w3MNc1WypwoY28` |
| Sealed order | PER | `meta.err=null` | `3pKBXuDKQo7qfReicA3mfd8QZJ6iZH4szZEevDWpPsx7aLrSZFVgVmgCWAuKaY9zZmnWRfBzyijMMDHtgpqbsqhG` |
| Commit and undelegate | PER | `delegated=false`, scheduled commit ID `123035` | `5GmCwnicNr5gJxzCrDbyjygWz4czYRppP92FuQh2svfddS6saNKsSgjyKbrFCTq8WKUjDjHdeGncbKFeDJF9ekju` |

## 90-Second Script

1. Open Judge Mode and show the verified proof timeline.
2. Open the War Room in Browser A, connect wallet A, create a vault, verify TEE, and delegate.
3. Click Invite and open the copied URL in Browser B with wallet B.
4. Place a sealed order from Browser A. The order writes through Private ER only after TEE attestation.
5. Vote/reveal from the correct wallet/browser.
6. Commit and undelegate. Show the transaction link and the `delegated=false` proof.

## Key Claim Boundaries

- `100% Protected` is only shown after MagicBlock TEE attestation succeeds.
- Delegated actions are blocked unless the app has a TEE token and routes through Private ER.
- Generic ER fallback is not used for protected delegated actions.
- All proof signatures above are devnet/test infrastructure only; no mainnet SOL is involved.
