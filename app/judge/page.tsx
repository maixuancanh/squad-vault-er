import Link from 'next/link';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Lock,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';

const PROGRAM_ID = '2WrR8jQiyT8bTPN6ixVUV1jTGLiWFdzpX41kj5ekpBfF';
const PROGRAM_SLOT = '481729744';
const TEE_VALIDATOR = 'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo';
const WAR_ROOM_URL = '/war-room/alpha-squad-8842?leader=true&threshold=75&deposit=25';

const rubric = [
  {
    label: 'Eligibility',
    score: 'ER integrated',
    detail: 'Anchor program uses MagicBlock delegate, commit, and commit+undelegate hooks against devnet state.',
  },
  {
    label: 'Creativity',
    score: 'Collab-native',
    detail: 'Two-wallet squad vault turns trading into shared intent, threshold voting, and live war-room coordination.',
  },
  {
    label: 'Technical Depth',
    score: 'TEE + PER',
    detail: 'Sealed order commitments, TEE attestation gate, Private ER routing, and Solana L1 settlement proof.',
  },
  {
    label: 'Showcase',
    score: '90-sec proof',
    detail: 'Judge Mode links every claim to a transaction, validator, route, or reproducible live demo step.',
  },
];

const proofs = [
  {
    label: 'Program Upgrade',
    path: 'L1',
    signature: '3fk8gVbs845KA7xgrHX2fhuPBV22Xv5C2Knrhe8drqiiJijVVf81NkVVG7L81TXjkWPYfgvFMETwsff8Tvzokxft',
    result: `deployed slot ${PROGRAM_SLOT}`,
    latency: 'confirmed',
  },
  {
    label: 'Delegate Vault',
    path: 'L1',
    signature: 'mewC8yFKkCH23eayeQpEVa37Z3rpQhCTjQB391uq9Eyjxc5mPpw97Rd1shLM7gNmm1cFSnpD1w3MNc1WypwoY28',
    result: 'delegated=true',
    latency: '762ms',
  },
  {
    label: 'Sealed Order',
    path: 'PER',
    signature: '3pKBXuDKQo7qfReicA3mfd8QZJ6iZH4szZEevDWpPsx7aLrSZFVgVmgCWAuKaY9zZmnWRfBzyijMMDHtgpqbsqhG',
    result: 'meta.err=null',
    latency: '4.1s',
  },
  {
    label: 'Commit + Undelegate',
    path: 'PER',
    signature: '5GmCwnicNr5gJxzCrDbyjygWz4czYRppP92FuQh2svfddS6saNKsSgjyKbrFCTq8WKUjDjHdeGncbKFeDJF9ekju',
    result: 'delegated=false',
    latency: '4.5s',
  },
];

const demoSteps = [
  'Open the war room in Browser A and connect wallet A.',
  'Create a vault, verify TEE, then delegate to the MagicBlock TEE validator.',
  'Copy the invite link and open it in Browser B with wallet B.',
  'Place a sealed collaborative order from Browser A; Browser B sees the shared vault state.',
  'Approve or reveal from the correct wallet/browser, then commit and undelegate back to L1.',
];

function solscanTx(signature: string) {
  return `https://solscan.io/tx/${signature}?cluster=devnet`;
}

export default function JudgePage() {
  return (
    <main className="min-h-screen bg-black text-white px-6 py-8 md:px-10 font-['DM_Sans']">
      <div className="mx-auto max-w-[1180px] space-y-8">
        <header className="flex flex-col gap-4 border-b border-white/12 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-1.5 font-['DM_Mono'] text-xs font-bold uppercase tracking-[0.18em] text-[#10B981]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Judge Mode: Verified Devnet Proofs
            </div>
            <h1 className="font-['Bricolage_Grotesque'] text-4xl font-extrabold tracking-tight md:text-6xl">
              SquadVault ER is live on Solana devnet.
            </h1>
            <p className="mt-3 max-w-3xl text-base text-gray-300 md:text-lg">
              The demo proves collaboration through two-wallet vault sharing, sealed order commitments, TEE attestation, Private ER execution, and commit/undelegate back to L1.
            </p>
          </div>
          <Link
            href={WAR_ROOM_URL}
            className="btn-ap btn-ap-accent shrink-0 text-xs uppercase tracking-wider"
          >
            Open Live War Room <ArrowUpRight className="h-4 w-4" />
          </Link>
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          {rubric.map((item) => (
            <div key={item.label} className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
              <div className="mb-2 font-['DM_Mono'] text-[10px] uppercase tracking-widest text-gray-500">
                {item.label}
              </div>
              <div className="font-['Bricolage_Grotesque'] text-2xl font-extrabold text-white">
                {item.score}
              </div>
              <p className="mt-3 text-sm leading-6 text-gray-300">{item.detail}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-4">
          {[
            ['Program', `${PROGRAM_ID.slice(0, 4)}...${PROGRAM_ID.slice(-4)}`, 'slot ' + PROGRAM_SLOT],
            ['TEE Validator', `${TEE_VALIDATOR.slice(0, 4)}...${TEE_VALIDATOR.slice(-4)}`, 'MagicBlock devnet'],
            ['TEE Attestation', 'verifyTeeIntegrity ok', 'verifyTeeRpcIntegrity ok'],
            ['Private ER Result', 'PER tx err=null', 'undelegate complete'],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
              <div className="mb-2 font-['DM_Mono'] text-[10px] uppercase tracking-widest text-gray-500">{label}</div>
              <div className="font-['Bricolage_Grotesque'] text-xl font-extrabold text-white">{value}</div>
              <div className="mt-1 font-['DM_Mono'] text-xs text-[#10B981]">{sub}</div>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6 lg:col-span-7">
            <div className="mb-5 flex items-center justify-between border-b border-white/12 pb-3">
              <h2 className="flex items-center gap-2 font-['Bricolage_Grotesque'] text-xl font-bold">
                <Zap className="h-5 w-5 text-[#FF5218]" />
                Proof Timeline
              </h2>
              <span className="font-['DM_Mono'] text-[10px] uppercase tracking-widest text-gray-500">Solscan-linked</span>
            </div>
            <div className="space-y-3">
              {proofs.map((proof, idx) => (
                <a
                  key={proof.signature}
                  href={solscanTx(proof.signature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid gap-3 rounded-xl border border-white/10 bg-black/50 p-4 font-['DM_Mono'] text-xs transition-all hover:border-[#10B981]/70 md:grid-cols-[32px_1fr_auto]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#10B981] font-bold text-black">
                    {idx + 1}
                  </span>
                  <span>
                    <span className="block font-bold text-white">{proof.label}</span>
                    <span className="mt-1 block text-gray-500">
                      [{proof.path}] {proof.signature.slice(0, 8)}...{proof.signature.slice(-8)}
                    </span>
                    <span className="mt-1 block break-all text-[10px] text-gray-600">{proof.signature}</span>
                  </span>
                  <span className="flex items-center gap-3 text-right">
                    <span>
                      <span className="block font-bold text-[#10B981]">{proof.result}</span>
                      <span className="block text-gray-500">{proof.latency}</span>
                    </span>
                    <ExternalLink className="h-4 w-4 text-[#10B981]" />
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-purple-400/30 bg-purple-400/[0.06] p-6">
              <h2 className="mb-4 flex items-center gap-2 font-['Bricolage_Grotesque'] text-xl font-bold">
                <Lock className="h-5 w-5 text-purple-300" />
                100% Protected Gate
              </h2>
              <div className="space-y-3 font-['DM_Mono'] text-xs text-gray-300">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 p-3">
                  <span>TEE quote verification</span>
                  <span className="font-bold text-[#10B981]">required</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 p-3">
                  <span>Delegated actions</span>
                  <span className="font-bold text-[#10B981]">PER only</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 p-3">
                  <span>Generic ER fallback</span>
                  <span className="font-bold text-[#FF5218]">blocked</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3 leading-5 text-gray-400">
                  Public API without a wallet-issued Private ER token returns <span className="text-white">protected=false</span> by design; the war room obtains the token after wallet signature.
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
              <h2 className="mb-4 flex items-center gap-2 font-['Bricolage_Grotesque'] text-xl font-bold">
                <Users className="h-5 w-5 text-[#FF5218]" />
                90-Second Demo
              </h2>
              <ol className="space-y-3 font-['DM_Mono'] text-xs text-gray-300">
                {demoSteps.map((step, idx) => (
                  <li key={step} className="flex gap-3 rounded-xl border border-white/10 bg-black/40 p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-black">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/[0.05] p-6">
          <h2 className="mb-4 flex items-center gap-2 font-['Bricolage_Grotesque'] text-xl font-bold">
            <Clock3 className="h-5 w-5 text-[#10B981]" />
            Latency Comparison
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ['L1 delegate', '762ms', 'Solana devnet transaction'],
              ['Private ER sealed order', '4.1s', 'TEE auth + PER tx confirmation'],
              ['PER commit/undelegate', '4.5s', 'Scheduled commit ID 123035'],
            ].map(([label, value, sub]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-black/40 p-4">
                <div className="font-['DM_Mono'] text-[10px] uppercase tracking-widest text-gray-500">{label}</div>
                <div className="mt-2 font-['Bricolage_Grotesque'] text-3xl font-extrabold text-white">{value}</div>
                <div className="mt-1 font-['DM_Mono'] text-xs text-gray-400">{sub}</div>
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-col gap-3 border-t border-white/12 pt-6 font-['DM_Mono'] text-xs text-gray-500 md:flex-row md:items-center md:justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
            Verified on devnet. No mainnet funds involved.
          </span>
          <a
            href={`https://solscan.io/account/${PROGRAM_ID}?cluster=devnet`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-white hover:text-[#10B981]"
          >
            Inspect Program <ExternalLink className="h-4 w-4" />
          </a>
        </footer>
      </div>
    </main>
  );
}
