'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Lock,
  Users,
  Sparkles,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import { SQUAD_VAULT_LOGO_PNG } from '@/lib/logo-image';

interface CustomSelectOption {
  label: string;
  value: string;
}

function CustomOrangeSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: CustomSelectOption[];
  onChange: (val: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((o) => o.value === value) || options[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-[#0c0c0c] border border-white/15 hover:border-[#FF5218] text-white transition-all text-xs font-['DM_Mono'] text-left cursor-pointer shadow-md group"
      >
        <span>{selectedOption.label}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className={`transition-transform duration-200 text-gray-400 ${
            isOpen ? 'rotate-180 text-[#FF5218]' : 'group-hover:text-white'
          }`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute top-full left-0 right-0 mt-2 z-50 rounded-xl bg-[#0c0c0c] border border-white/20 shadow-2xl overflow-hidden py-1 backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 text-xs font-['DM_Mono'] flex items-center justify-between transition-all ${
                    isSelected
                      ? 'bg-[#FF5218] text-black font-extrabold shadow-inner'
                      : 'text-gray-300 hover:bg-[#FF5218]/20 hover:text-[#FF5218]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <span className="font-bold text-black font-mono">✓</span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [squadName, setSquadName] = useState('');
  const [threshold, setThreshold] = useState('75');
  const [depositAmount, setDepositAmount] = useState('10');
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [mousePos, setMousePos] = useState({ x: 50, y: 20 });
  const [isScrolled, setIsScrolled] = useState(false);

  // Handle Scroll state for floating nav scale transition
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 40) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Handle Spotlight cursor tracking across the page
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      setMousePos({ x, y });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Card mouse tracking helper for inner radial glow
  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty('--mouse-x', `${x}px`);
    card.style.setProperty('--mouse-y', `${y}px`);
  };

  const handleCreateSquad = (e: React.FormEvent) => {
    e.preventDefault();
    if (!squadName.trim()) {
      setErrorMessage('Please fill out this field.');
      return;
    }

    setErrorMessage('');
    setIsCreating(true);
    setTimeout(() => {
      const cleanName = squadName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
      const squadId = `${cleanName || 'squad'}-${Math.floor(1000 + Math.random() * 9000)}`;
      router.push(`/war-room/${squadId}?leader=true&threshold=${threshold}&deposit=${depositAmount}&auto=0`);
    }, 700);
  };

  const handleQuickDemo = () => {
    router.push('/war-room/alpha-squad-8842?leader=true&threshold=75&deposit=25&auto=1');
  };

  return (
    <div
      className="relative min-h-screen flex flex-col justify-between"
      style={{ '--mx': `${mousePos.x}%`, '--my': `${mousePos.y}%` } as React.CSSProperties}
    >
      
      {/* Ambient Animated Hero Background Light Rings */}
      <div className="fixed top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-[#FF5218]/10 blur-[140px] pointer-events-none z-0 animate-pulse-glow" />

      {/* ── AP COLLECTIVE FLOATING NAV ── */}
      <div className={`nav-shell ${isScrolled ? 'scrolled' : ''}`}>
        <div className="nav-pill">
          <div className="flex items-center gap-3">
            {/* High-Resolution Logo Image Asset */}
            <img
              src={SQUAD_VAULT_LOGO_PNG}
              alt="SquadVault ER Logo"
              className="w-9 h-9 rounded-xl border border-white/15 hover:border-[#FF5218] transition-all shadow-[0_0_20px_rgba(255,82,24,0.4)] hover:scale-105 cursor-pointer"
            />
            <span className="font-['Bricolage_Grotesque'] font-extrabold text-xl sm:text-2xl tracking-tight text-white flex items-center gap-1.5">
              SquadVault <span className="text-[#FF5218]">ER</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 font-['DM_Mono'] text-xs uppercase tracking-widest text-gray-400">
            <a
              href="#how-it-works"
              className="hover:text-[#FF5218] transition-colors cursor-pointer"
            >
              How It Works
            </a>
            <span>•</span>
            <a
              href="#architecture"
              className="hover:text-[#FF5218] transition-colors cursor-pointer"
            >
              Architecture
            </a>
            <span>•</span>
            <a
              href="#security"
              className="hover:text-[#FF5218] transition-colors cursor-pointer"
            >
              TEE Shield
            </a>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/judge')}
              className="hidden sm:inline-flex btn-ap btn-ap-accent text-xs uppercase tracking-wider group"
            >
              Judge Mode{' '}
              <ShieldCheck className="w-4 h-4 transition-transform group-hover:scale-110" />
            </button>
            <button
              onClick={handleQuickDemo}
              className="btn-ap btn-ap-primary text-xs uppercase tracking-wider group"
            >
              Launch Live Demo{' '}
              <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── HERO SECTION ── */}
      <main className="max-w-[1180px] mx-auto px-8 pt-44 pb-20 relative z-10 w-full">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-7 space-y-8 reveal-fade-up">
            <div className="inline-flex items-center gap-2 font-['DM_Mono'] text-xs uppercase tracking-[0.18em] text-gray-300 border border-white/15 px-4 py-1.5 rounded-full bg-white/[0.04] backdrop-blur-md hover:border-[#FF5218]/50 transition-all cursor-default group">
              <span className="w-2 h-2 bg-[#FF5218] rounded-full animate-ping" />
              <span>Real-time Ephemeral Rollup Engine</span>
            </div>

            <h1 className="font-['Bricolage_Grotesque'] font-extrabold text-4xl sm:text-6xl md:text-7xl leading-[1.03] tracking-tight text-white">
              Trade together in real-time.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF5218] via-[#ff7a4d] to-[#FF5218] animate-pulse">
                Private ER proof included.
              </span>
            </h1>

            <p className="text-gray-300 text-lg md:text-xl font-normal leading-relaxed max-w-2xl">
              Verified Solana devnet co-trading war room for squads and DAOs, with MagicBlock delegation, sealed collaborative orders, TEE attestation, and commit/undelegate proof.
            </p>

            {/* AP Collective Signature Stats Row with Interactive Glow Cards */}
            <div className="grid grid-cols-3 gap-4 pt-4">
              <div
                onMouseMove={handleCardMouseMove}
                className="ap-glow-card p-5 cursor-default group"
              >
                <div className="relative z-10">
                  <div className="font-['DM_Mono'] text-[11px] uppercase tracking-widest text-gray-400 mb-1 group-hover:text-gray-200 transition-colors">
                    Latency
                  </div>
                  <div className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-4xl text-white group-hover:text-[#FF5218] transition-colors">
                    &lt;10ms
                  </div>
                  <div className="font-['DM_Mono'] text-[10px] text-gray-500 uppercase mt-1">
                    Rollup Engine
                  </div>
                </div>
              </div>

              <div
                onMouseMove={handleCardMouseMove}
                className="ap-glow-card p-5 cursor-default group"
              >
                <div className="relative z-10">
                  <div className="font-['DM_Mono'] text-[11px] uppercase tracking-widest text-gray-400 mb-1 group-hover:text-gray-200 transition-colors">
                    Gas Cost
                  </div>
                  <div className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-4xl text-[#10B981] group-hover:scale-105 transition-transform origin-left">
                    0.00 SOL
                  </div>
                  <div className="font-['DM_Mono'] text-[10px] text-gray-500 uppercase mt-1">
                    Per Action
                  </div>
                </div>
              </div>

              <div
                onMouseMove={handleCardMouseMove}
                className="ap-glow-card p-5 cursor-default group"
              >
                <div className="relative z-10">
                  <div className="font-['DM_Mono'] text-[11px] uppercase tracking-widest text-gray-400 mb-1 group-hover:text-gray-200 transition-colors">
                    MEV Shield
                  </div>
                  <div className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-4xl text-purple-400 group-hover:scale-105 transition-transform origin-left">
                    100%
                  </div>
                  <div className="font-['DM_Mono'] text-[10px] text-gray-500 uppercase mt-1">
                    TEE Enclave
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── SQUAD VAULT CREATION CARD (STATIONARY FOR EASY INTERACTION) ── */}
          <div className="lg:col-span-5">
            <div
              onMouseMove={handleCardMouseMove}
              className="ap-glow-card p-8 shadow-2xl !transform-none"
            >
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/12">
                  <h3 className="font-['Bricolage_Grotesque'] font-bold text-xl text-white">Create Squad War Room</h3>
                  <span className="font-['DM_Mono'] text-[10px] font-medium tracking-widest uppercase text-[#FF5218] border border-[#FF5218]/30 px-2.5 py-1 rounded-full bg-[#FF5218]/10 animate-pulse">
                    DEVNET LIVE
                  </span>
                </div>

                <form onSubmit={handleCreateSquad} className="space-y-6">
                  <div>
                    <label className="block font-['DM_Mono'] text-xs text-gray-400 uppercase tracking-widest mb-2">
                      Squad / DAO Name
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="e.g. Solana Alpha Squad"
                        value={squadName}
                        onChange={(e) => {
                          setSquadName(e.target.value);
                          if (errorMessage) setErrorMessage('');
                        }}
                        className="w-full px-4 py-3.5 rounded-xl bg-[#0c0c0c] border border-white/15 text-white placeholder-gray-500 focus:outline-none focus:border-[#FF5218] transition-all text-sm font-['DM_Sans']"
                      />

                      {/* Custom English Validation Tooltip */}
                      {errorMessage && (
                        <div className="absolute top-full left-0 mt-2 z-50 p-2.5 rounded-xl bg-white text-black font-['DM_Sans'] text-xs font-semibold shadow-2xl flex items-center gap-2 border border-[#FF5218] animate-in fade-in slide-in-from-top-1">
                          <span className="w-5 h-5 rounded-full bg-[#FF5218] text-white flex items-center justify-center font-bold text-xs">!</span>
                          <span>{errorMessage}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Custom Stateful Orange Dropdown */}
                    <div className="relative">
                      <label className="block font-['DM_Mono'] text-xs text-gray-400 uppercase tracking-widest mb-2">
                        Consensus Threshold
                      </label>
                      <CustomOrangeSelect
                        value={threshold}
                        options={[
                          { label: '50% Majority', value: '50' },
                          { label: '75% Supermajority', value: '75' },
                          { label: '100% Unanimous', value: '100' },
                        ]}
                        onChange={(val) => setThreshold(val)}
                      />
                    </div>

                    {/* Custom High-Tech Number Stepper (- / +) */}
                    <div>
                      <label className="block font-['DM_Mono'] text-xs text-gray-400 uppercase tracking-widest mb-2">
                        Demo Vault Label
                      </label>
                      <div className="flex items-center rounded-xl bg-[#0c0c0c] border border-white/15 focus-within:border-[#FF5218] transition-all overflow-hidden p-1">
                        <button
                          type="button"
                          onClick={() => setDepositAmount(String(Math.max(1, (parseFloat(depositAmount) || 1) - 1)))}
                          className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/5 hover:bg-[#FF5218] hover:text-black text-gray-300 transition-all font-mono font-bold text-sm"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(e.target.value)}
                          className="w-full bg-transparent text-center text-white focus:outline-none font-['DM_Mono'] text-xs px-2"
                          min="1"
                        />
                        <button
                          type="button"
                          onClick={() => setDepositAmount(String((parseFloat(depositAmount) || 0) + 1))}
                          className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/5 hover:bg-[#FF5218] hover:text-black text-gray-300 transition-all font-mono font-bold text-sm"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2 text-xs font-['DM_Sans'] text-gray-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                      <span>Opens a war-room setup URL with your threshold and vault label</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                      <span>Create Vault, Verify TEE, and Delegate happen with wallet signatures inside the war room</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isCreating}
                    className="w-full btn-ap btn-ap-accent py-4 rounded-xl font-extrabold uppercase tracking-wider text-xs flex items-center justify-center gap-2 group"
                  >
                    {isCreating ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        Opening War Room...
                      </span>
                    ) : (
                      <>
                        Open War Room Setup{' '}
                        <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>

        </div>

        {/* ── SECTION 1: HOW IT WORKS ── */}
        <section id="how-it-works" className="mt-32 pt-12 border-t border-white/10 scroll-mt-28">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="font-['DM_Mono'] text-xs uppercase tracking-[0.2em] text-[#FF5218] mb-3 border border-[#FF5218]/30 px-3 py-1 rounded-full inline-block bg-[#FF5218]/10">
              STEP-BY-STEP PROTOCOL WORKFLOW
            </div>
            <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-5xl text-white">
              How SquadVault ER Works
            </h2>
            <p className="text-gray-400 text-sm mt-3 font-['DM_Sans']">
              Delegate Solana L1 state to MagicBlock, run protected collaborative actions through Private ER, then commit the final state back to L1.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div
              onMouseMove={handleCardMouseMove}
              className="ap-glow-card p-8 group flex flex-col justify-between h-full"
            >
              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="font-['DM_Mono'] text-xs text-[#FF5218] font-bold mb-6 group-hover:scale-105 transition-transform origin-left">
                    01 / INITIALIZE & DELEGATE
                  </div>
                  <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-white mb-3">
                    1. Deposit & Delegate Vault
                  </h4>
                  <p className="text-gray-400 text-sm leading-relaxed mb-6">
                    Squad leader deposits initial SOL on Solana L1 and delegates account state to MagicBlock Ephemeral Rollup via CPI (`delegate_account`).
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 font-['DM_Mono'] text-[11px] text-gray-300 mt-auto">
                  ⚡ CPI: `ephemeral_rollups_sdk::cpi::delegate`
                </div>
              </div>
            </div>

            <div
              onMouseMove={handleCardMouseMove}
              className="ap-glow-card p-8 group flex flex-col justify-between h-full"
            >
              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="font-['DM_Mono'] text-xs text-[#FF5218] font-bold mb-6 group-hover:scale-105 transition-transform origin-left">
                    02 / HIGH-SPEED CO-TRADING
                  </div>
                  <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-white mb-3">
                    2. Private ER Co-Trading
                  </h4>
                  <p className="text-gray-400 text-sm leading-relaxed mb-6">
                    Squad members place sealed orders and votes against delegated state after TEE attestation gates the Private ER endpoint.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 font-['DM_Mono'] text-[11px] text-gray-300 mt-auto">
                  TEE Private ER: attested endpoint required
                </div>
              </div>
            </div>

            <div
              onMouseMove={handleCardMouseMove}
              className="ap-glow-card p-8 group flex flex-col justify-between h-full"
            >
              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="font-['DM_Mono'] text-xs text-[#FF5218] font-bold mb-6 group-hover:scale-105 transition-transform origin-left">
                    03 / INSTANT L1 SETTLEMENT
                  </div>
                  <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-white mb-3">
                    3. 1-Click Net Settlement
                  </h4>
                  <p className="text-gray-400 text-sm leading-relaxed mb-6">
                    When trading ends, net balances are committed and undelegated back to Solana L1 in 1 atomic transaction (`commit_and_undelegate`).
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 font-['DM_Mono'] text-[11px] text-gray-300 mt-auto">
                  ✅ 1 Atomic L1 Commit Tx
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION 2: ARCHITECTURE ── */}
        <section id="architecture" className="mt-28 pt-12 border-t border-white/10 scroll-mt-28">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="font-['DM_Mono'] text-xs uppercase tracking-[0.18em] text-[#10B981] border border-[#10B981]/30 px-3 py-1 rounded-full inline-block bg-[#10B981]/10">
                MAGICBLOCK EPHEMERAL ROLLUP
              </div>
              <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-4xl text-white">
                Ultra-Low Latency State Engine
              </h2>
              <p className="text-gray-300 text-base leading-relaxed">
                By temporary delegating Solana L1 state to Ephemeral Rollup validators, SquadVault achieves sub-10ms execution times—matching centralized exchanges while retaining full L1 security guarantee.
              </p>
              
              <div className="space-y-3 font-['DM_Mono'] text-xs">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/12 flex items-center justify-between">
                  <span className="text-gray-400">Execution Speed:</span>
                  <span className="text-[#10B981] font-bold">Live latency captured</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/12 flex items-center justify-between">
                  <span className="text-gray-400">Protected Path:</span>
                  <span className="text-[#10B981] font-bold">TEE token + PER</span>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/12 flex items-center justify-between">
                  <span className="text-gray-400">State Delegation CPI:</span>
                  <span className="text-white font-bold">ephemeral-rollups-sdk v0.16</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div
                onMouseMove={handleCardMouseMove}
                className="ap-glow-card p-8 !transform-none border-[#10B981]/30"
              >
                <div className="relative z-10 space-y-4 font-['DM_Mono'] text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-white/12">
                    <span className="text-[#10B981] font-bold">SOLANA L1 MAINNET / DEVNET</span>
                    <span className="text-gray-500">PROGRAM: SQVa...99x</span>
                  </div>

                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="text-white font-bold">1. Delegate State (CPI)</div>
                    <div className="text-gray-400 text-[11px]">`delegate_account(ctx, pda_vault)` ➔ Handshake with ER Engine</div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#FF5218]/10 border border-[#FF5218]/40 space-y-2">
                    <div className="text-[#FF5218] font-bold">2. Sealed Orderbook & Consensus</div>
                    <div className="text-gray-300 text-[11px]">`ephemeral_place_sealed_order` + `ephemeral_vote_order` through PER</div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#10B981]/10 border border-[#10B981]/40 space-y-2">
                    <div className="text-[#10B981] font-bold">3. Atomic Settlement</div>
                    <div className="text-gray-300 text-[11px]">`commit_and_undelegate_account` ➔ Final net balance written to L1</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION 3: TEE SECURITY SHIELD ── */}
        <section id="security" className="mt-28 pt-12 border-t border-white/10 scroll-mt-28">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="font-['DM_Mono'] text-xs uppercase tracking-[0.2em] text-purple-400 mb-3 border border-purple-500/30 px-3 py-1 rounded-full inline-block bg-purple-500/10">
              PRIVATE EPHEMERAL ROLLUP (PER)
            </div>
            <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-3xl sm:text-5xl text-white">
              TEE MEV Protection Shield
            </h2>
            <p className="text-gray-400 text-sm mt-3 font-['DM_Sans']">
              The app only shows 100% Protected after MagicBlock TEE quote verification succeeds, then routes delegated actions through the Private ER endpoint.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div
              onMouseMove={handleCardMouseMove}
              className="ap-glow-card p-8 group border-purple-500/30"
            >
              <div className="relative z-10">
                <div className="font-['DM_Mono'] text-xs text-purple-400 font-bold mb-4">CONFIDENTIAL ORDERBOOK</div>
                <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-white mb-2">Sealed Before Reveal</h4>
                <p className="text-gray-400 text-sm leading-relaxed">
                  The first transaction stores only a commitment hash. The creating wallet keeps the salt locally and reveals the order details later.
                </p>
              </div>
            </div>

            <div
              onMouseMove={handleCardMouseMove}
              className="ap-glow-card p-8 group border-purple-500/30"
            >
              <div className="relative z-10">
                <div className="font-['DM_Mono'] text-xs text-purple-400 font-bold mb-4">TEE ATTESTATION GATE</div>
                <h4 className="font-['Bricolage_Grotesque'] font-extrabold text-xl text-white mb-2">Protected Actions Only</h4>
                <p className="text-gray-400 text-sm leading-relaxed">
                  Delegated vault actions are blocked until `verifyTeeIntegrity` passes and the wallet obtains a MagicBlock Private ER auth token.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t border-white/12 py-8 relative z-10">
        <div className="max-w-[1180px] mx-auto px-8 flex flex-col sm:flex-row justify-between items-center gap-4 font-['DM_Mono'] text-xs text-gray-500">
          <div>SquadVault ER</div>
          <div className="flex items-center gap-6">
            <span className="hover:text-gray-300 transition-colors cursor-pointer">MagicBlock Ephemeral Rollup</span>
            <span className="hover:text-gray-300 transition-colors cursor-pointer">Private ER (TEE)</span>
            <span className="hover:text-gray-300 transition-colors cursor-pointer">Devnet Active</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
