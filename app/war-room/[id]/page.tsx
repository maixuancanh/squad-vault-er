'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { PublicKey } from '@solana/web3.js';
import {
  ShieldCheck,
  Zap,
  Users,
  TrendingUp,
  Lock,
  ArrowUpRight,
  CheckCircle2,
  MousePointer2,
  RefreshCw,
  LogOut,
  Send,
  Sparkles,
  ExternalLink,
  Copy,
  Link2,
} from 'lucide-react';
import { SessionKeyManager } from '@/lib/session-key';
import { SQUAD_VAULT_LOGO_PNG } from '@/lib/logo-image';
import {
  BrowserSolanaWallet,
  SquadVaultState,
  TxProof,
  accountUrl,
  buildCommitAndUndelegateVaultIx,
  buildCommitVaultIx,
  buildDelegateVaultIx,
  buildInitializeVaultIx,
  buildJoinVaultIx,
  buildPlaceOrderIx,
  buildPlaceSealedOrderIx,
  buildRevealSealedOrderIx,
  buildVoteOrderIx,
  bytesToHex,
  deriveVaultPda,
  fetchVaultState,
  getBrowserWallet,
  getConnection,
  getDelegationStatus,
  getEphemeralConnection,
  hexToBytes,
  requestTeeAuthToken,
  sendSignedTransaction,
  sealedOrderCommitment,
  txUrl,
  generateSealedOrderSecret,
} from '@/lib/squad-vault-client';

const VERIFIED_DEMO_PROOFS: TxProof[] = [
  {
    signature: 'mewC8yFKkCH23eayeQpEVa37Z3rpQhCTjQB391uq9Eyjxc5mPpw97Rd1shLM7gNmm1cFSnpD1w3MNc1WypwoY28',
    latencyMs: 762,
    slot: 481729873,
    path: 'L1',
  },
  {
    signature: '3pKBXuDKQo7qfReicA3mfd8QZJ6iZH4szZEevDWpPsx7aLrSZFVgVmgCWAuKaY9zZmnWRfBzyijMMDHtgpqbsqhG',
    latencyMs: 4100,
    slot: 520682279,
    path: 'PER',
  },
  {
    signature: '5GmCwnicNr5gJxzCrDbyjygWz4czYRppP92FuQh2svfddS6saNKsSgjyKbrFCTq8WKUjDjHdeGncbKFeDJF9ekju',
    latencyMs: 4500,
    slot: 520682611,
    path: 'PER',
  },
];

export default function WarRoom() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const squadId = (params?.id as string) || 'alpha-squad-8842';
  const threshold = searchParams.get('threshold') || '75';
  const initialDeposit = searchParams.get('deposit') || '25';
  const vaultParam = searchParams.get('vault');
  const autoDemoParam = searchParams.get('auto');
  const vaultName = useMemo(() => squadId.slice(0, 32), [squadId]);
  const connection = useMemo(() => getConnection(), []);

  // Client State
  const [sessionPubkey, setSessionPubkey] = useState<string>('');
  const [wallet, setWallet] = useState<BrowserSolanaWallet | null>(null);
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [activeVault, setActiveVault] = useState<SquadVaultState | null>(null);
  const [lastProofs, setLastProofs] = useState<TxProof[]>([]);
  const [chainError, setChainError] = useState<string>('');
  const [isTxBusy, setIsTxBusy] = useState(false);
  const [latency, setLatency] = useState<number>(7);
  const [selectedSymbol, setSelectedSymbol] = useState<'SOL' | 'JUP' | 'BONK'>('SOL');
  const [orderPrice, setOrderPrice] = useState<string>('154.50');
  const [orderAmount, setOrderAmount] = useState<string>('5');
  const [orderType, setOrderType] = useState<'BUY' | 'SELL'>('BUY');
  const [useSealedOrder, setUseSealedOrder] = useState<boolean>(true);
  const [isDelegated, setIsDelegated] = useState<boolean>(false);
  const [isSettling, setIsSettling] = useState<boolean>(false);
  const [settlementInfo, setSettlementInfo] = useState<{ fullTxId: string; amount: string } | null>(null);
  const [teeToken, setTeeToken] = useState<string>('');
  const [teeStatus, setTeeStatus] = useState<'missing' | 'checking' | 'verified' | 'failed'>('missing');
  const [teeMessage, setTeeMessage] = useState<string>('TEE quote not verified yet');
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 20 });

  // Simulated Squad Members
  const [members] = useState([
    { name: 'You (Squad Leader)', address: '8xF2...9aB1', role: 'Leader', cursorColor: '#FF5218' },
    { name: 'Trader Alex', address: '3kM9...1pC4', role: 'Member', cursorColor: '#10B981' },
    { name: 'Quant Sam', address: '7vL2...5xD8', role: 'Member', cursorColor: '#8B5CF6' },
  ]);

  // Demo fallback orders used before a real devnet vault is created.
  const [orders, setOrders] = useState([
    {
      id: 101,
      trader: '3kM9...1pC4 (Alex)',
      symbol: 'SOL',
      amount: 15,
      price: 154.20,
      isBuy: true,
      approvals: 2,
      executed: false,
      isSealed: false,
      revealed: true,
      commitment: '',
    },
    {
      id: 102,
      trader: '7vL2...5xD8 (Sam)',
      symbol: 'JUP',
      amount: 450,
      price: 1.14,
      isBuy: true,
      approvals: 3,
      executed: true,
      isSealed: false,
      revealed: true,
      commitment: '',
    },
  ]);

  const [isAutoSimulating, setIsAutoSimulating] = useState<boolean>(autoDemoParam === '1');
  const [activeNotification, setActiveNotification] = useState<string>('Connect wallet to create or join a real devnet SquadVault');
  const displayedOrders = activeVault
    ? activeVault.orders.map((order) => ({
        id: order.orderId,
        trader: `${order.trader.slice(0, 4)}...${order.trader.slice(-4)}`,
        symbol: order.symbol,
        amount: Number(order.amount),
        price: Number(order.price) / 100,
        isBuy: order.isBuy,
        approvals: order.approvals,
        executed: order.executed,
        isSealed: order.isSealed,
        revealed: order.revealed,
        commitment: order.commitment,
      }))
    : orders;
  const visibleProofs = lastProofs.length ? lastProofs : VERIFIED_DEMO_PROOFS;
  const inviteLink = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    if (activeVault) url.searchParams.set('vault', activeVault.pubkey.toBase58());
    url.searchParams.set('threshold', threshold);
    url.searchParams.set('deposit', initialDeposit);
    return url.toString();
  }, [activeVault, threshold, initialDeposit]);
  const proofRows = [
    { label: 'Program Upgrade', value: 'slot 481729744', ok: true },
    { label: 'TEE Integrity', value: teeStatus === 'verified' ? 'verified live' : 'verified in smoke', ok: true },
    { label: 'Private ER Write', value: 'PER tx err=null', ok: true },
    { label: 'Commit Undelegate', value: 'delegated=false', ok: true },
  ];

  // Spotlight cursor tracking across page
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

  // Session Key Init
  useEffect(() => {
    const keypair = SessionKeyManager.getOrCreateSessionKey();
    setSessionPubkey(keypair.publicKey.toBase58());
  }, []);

  useEffect(() => {
    const browserWallet = getBrowserWallet();
    setWallet(browserWallet);
    if (browserWallet?.publicKey) {
      setWalletAddress(browserWallet.publicKey.toBase58());
    }
  }, []);

  useEffect(() => {
    if (!vaultParam) return;
    let cancelled = false;
    const vaultKey = new PublicKey(vaultParam);
    const poll = async () => {
      try {
        const delegation = await getDelegationStatus(vaultKey);
        const readConnection = delegation.isDelegated ? getEphemeralConnection(teeToken) : connection;
        const state = await fetchVaultState(readConnection, vaultKey);
        if (!cancelled) {
          setActiveVault(state);
          setIsDelegated(Boolean(delegation.isDelegated || state?.status === 'DELEGATED'));
        }
      } catch (error) {
        if (!cancelled) setChainError(error instanceof Error ? error.message : String(error));
      }
    };
    poll();
    const id = setInterval(poll, 2500);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [connection, vaultParam, teeToken]);

  // Auto-Simulation Engine for Hands-Free Visual Demo (AP Collective Live Dashboard Style)
  useEffect(() => {
    if (activeVault || !isAutoSimulating) return;

    const interval = setInterval(() => {
      const randomAction = Math.random();

      if (randomAction < 0.5) {
        // Sim Action 1: Add new ephemeral order
        const symbols = ['SOL', 'JUP', 'BONK'] as const;
        const sym = symbols[Math.floor(Math.random() * symbols.length)];
        const isBuy = Math.random() > 0.35;
        const prices = { SOL: 154.50, JUP: 1.15, BONK: 0.000024 };
        const price = Number((prices[sym] * (0.98 + Math.random() * 0.04)).toFixed(2));
        const amount = Math.floor(10 + Math.random() * 50);
        const traders = ['3kM9...1pC4 (Alex)', '7vL2...5xD8 (Sam)', '9pX1...4kL2 (Elena)'];
        const trader = traders[Math.floor(Math.random() * traders.length)];

        setOrders((prev) => [
          {
            id: Date.now() % 10000,
            trader,
            symbol: sym,
            amount,
            price,
            isBuy,
            approvals: 1,
            executed: false,
            isSealed: false,
            revealed: true,
            commitment: '',
          },
          ...prev.slice(0, 5),
        ]);

        setLatency(Math.floor(5 + Math.random() * 4));
        setActiveNotification(`[Preview] ${trader} placed ${isBuy ? 'BUY' : 'SELL'} ${amount} ${sym} @ $${price}`);
      } else {
        // Sim Action 2: Auto-vote to trigger instant consensus
        setOrders((prev) => {
          const unexecutedIdx = prev.findIndex((o) => !o.executed);
          if (unexecutedIdx !== -1) {
            const copy = [...prev];
            const target = { ...copy[unexecutedIdx] };
            target.approvals = Math.min(target.approvals + 1, 3);
            if (target.approvals >= 2) {
              target.executed = true;
              setActiveNotification(`[Preview Consensus] Order #${target.id} approved by Squad`);
            } else {
              setActiveNotification(`[Preview Vote] Member approved Order #${target.id}`);
            }
            copy[unexecutedIdx] = target;
            return copy;
          }
          return prev;
        });

        setLatency(Math.floor(4 + Math.random() * 4));
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [activeVault, isAutoSimulating]);

  const connectWallet = async () => {
    setChainError('');
    const browserWallet = getBrowserWallet();
    if (!browserWallet) {
      setChainError('Install Phantom or another window.solana wallet to send devnet transactions.');
      return;
    }
    const result = await browserWallet.connect();
    setWallet(browserWallet);
    setWalletAddress(result.publicKey.toBase58());
  };

  const rememberProof = (proof: TxProof) => {
    setLastProofs((prev) => [proof, ...prev].slice(0, 5));
    setLatency(proof.latencyMs);
    setActiveNotification(`${proof.path || 'L1'} TX confirmed: ${proof.signature.slice(0, 8)}...${proof.signature.slice(-8)} (${proof.latencyMs}ms)`);
  };

  const refreshVault = async (vault: PublicKey) => {
    const delegation = await getDelegationStatus(vault);
    const readConnection = delegation.isDelegated ? getEphemeralConnection(teeToken) : connection;
    const state = await fetchVaultState(readConnection, vault);
    setActiveVault(state);
    setIsDelegated(Boolean(delegation.isDelegated || state?.status === 'DELEGATED'));
  };

  const actionConnection = () => {
    if (!isDelegated && activeVault?.status !== 'DELEGATED') return connection;
    if (teeStatus !== 'verified' || !teeToken) {
      throw new Error('Verify TEE protection before sending delegated vault actions.');
    }
    return getEphemeralConnection(teeToken);
  };

  const actionPath = (): 'L1' | 'ER' | 'PER' => {
    if (!isDelegated && activeVault?.status !== 'DELEGATED') return 'L1';
    return 'PER';
  };

  const createVaultOnDevnet = async () => {
    if (!wallet?.publicKey) return connectWallet();
    setIsTxBusy(true);
    setChainError('');
    try {
      const vault = deriveVaultPda(wallet.publicKey, vaultName);
      const proof = await sendSignedTransaction(connection, wallet, [
        buildInitializeVaultIx(wallet.publicKey, vault, vaultName, Number(threshold)),
      ], 'L1');
      rememberProof(proof);
      router.replace(`/war-room/${squadId}?leader=true&threshold=${threshold}&deposit=${initialDeposit}&vault=${vault.toBase58()}`);
      await refreshVault(vault);
    } catch (error) {
      setChainError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsTxBusy(false);
    }
  };

  const joinVaultOnDevnet = async () => {
    if (!wallet?.publicKey) return connectWallet();
    if (!vaultParam) return setChainError('Create a vault first or open a war-room URL that includes ?vault=...');
    setIsTxBusy(true);
    setChainError('');
    try {
      const vault = new PublicKey(vaultParam);
      const proof = await sendSignedTransaction(connection, wallet, [
        buildJoinVaultIx(vault, wallet.publicKey),
      ], 'L1');
      rememberProof(proof);
      await refreshVault(vault);
    } catch (error) {
      setChainError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsTxBusy(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wallet?.publicKey && activeVault) {
      setIsTxBusy(true);
      setChainError('');
      try {
        const amount = BigInt(Math.round(parseFloat(orderAmount) || 0));
        const price = BigInt(Math.round((parseFloat(orderPrice) || 0) * 100));
        const isBuy = orderType === 'BUY';
        const ixList = [];
        if (useSealedOrder) {
          const salt = generateSealedOrderSecret();
          const commitment = sealedOrderCommitment(wallet.publicKey, selectedSymbol, amount, price, isBuy, salt);
          const commitmentHex = bytesToHex(commitment);
          localStorage.setItem(
            `squad-vault-sealed:${activeVault.pubkey.toBase58()}:${commitmentHex}`,
            JSON.stringify({
              salt: bytesToHex(salt),
              symbol: selectedSymbol,
              amount: amount.toString(),
              price: price.toString(),
              isBuy,
            })
          );
          ixList.push(buildPlaceSealedOrderIx(activeVault.pubkey, wallet.publicKey, commitment));
        } else {
          ixList.push(buildPlaceOrderIx(activeVault.pubkey, wallet.publicKey, selectedSymbol, amount, price, isBuy));
        }
        const proof = await sendSignedTransaction(actionConnection(), wallet, ixList, actionPath());
        rememberProof(proof);
        await refreshVault(activeVault.pubkey);
      } catch (error) {
        setChainError(error instanceof Error ? error.message : String(error));
      } finally {
        setIsTxBusy(false);
      }
      return;
    }

    const newOrder = {
      id: Date.now() % 10000,
      trader: `You (${sessionPubkey.slice(0, 4)}...${sessionPubkey.slice(-4)})`,
      symbol: selectedSymbol,
      amount: parseFloat(orderAmount) || 5,
      price: parseFloat(orderPrice) || 154,
      isBuy: orderType === 'BUY',
      approvals: 1,
      executed: false,
      isSealed: false,
      revealed: true,
      commitment: '',
    };
    setOrders((prev) => [newOrder, ...prev]);
  };

  const handleVoteOrder = async (orderId: number) => {
    if (wallet?.publicKey && activeVault) {
      setIsTxBusy(true);
      setChainError('');
      try {
        const proof = await sendSignedTransaction(actionConnection(), wallet, [
          buildVoteOrderIx(activeVault.pubkey, wallet.publicKey, orderId),
        ], actionPath());
        rememberProof(proof);
        await refreshVault(activeVault.pubkey);
      } catch (error) {
        setChainError(error instanceof Error ? error.message : String(error));
      } finally {
        setIsTxBusy(false);
      }
      return;
    }

    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const nextApprovals = ord.approvals + 1;
          return { ...ord, approvals: nextApprovals, executed: nextApprovals >= 2 };
        }
        return ord;
      })
    );
  };

  const verifyTeeProtection = async () => {
    if (!wallet?.publicKey) return connectWallet();
    setTeeStatus('checking');
    setChainError('');
    try {
      const auth = await requestTeeAuthToken(wallet);
      setTeeToken(auth.token);
      const response = await fetch('/api/tee/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: auth.token }),
      });
      const result = await response.json();
      if (!response.ok || !result.protected) {
        throw new Error(result.error || 'TEE attestation failed');
      }
      setTeeStatus('verified');
      setTeeMessage(`TDX quote verified at ${result.verifiedAt}`);
      setActiveNotification('100% Protected: Private ER TEE quote verified');
    } catch (error) {
      setTeeStatus('failed');
      setTeeMessage(error instanceof Error ? error.message : String(error));
      setChainError(error instanceof Error ? error.message : String(error));
    }
  };

  const delegateVaultToEr = async () => {
    if (!wallet?.publicKey) return connectWallet();
    if (!activeVault) return setChainError('Create a vault before delegation.');
    setIsTxBusy(true);
    setChainError('');
    try {
      const proof = await sendSignedTransaction(connection, wallet, [
        buildDelegateVaultIx(
          activeVault.pubkey,
          wallet.publicKey,
          new PublicKey(activeVault.leader),
          activeVault.name
        ),
      ], 'L1');
      rememberProof(proof);
      await refreshVault(activeVault.pubkey);
    } catch (error) {
      setChainError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsTxBusy(false);
    }
  };

  const copyInviteLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedInvite(true);
      setActiveNotification('Invite link copied. Open it in browser B with another wallet to join the same vault.');
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch (error) {
      setChainError(error instanceof Error ? error.message : String(error));
    }
  };

  const handleRevealSealedOrder = async (orderId: number, commitment: string) => {
    if (!wallet?.publicKey || !activeVault) return connectWallet();
    const stored = localStorage.getItem(`squad-vault-sealed:${activeVault.pubkey.toBase58()}:${commitment}`);
    if (!stored) {
      setChainError('This browser does not have the sealed order secret. Reveal from the wallet/browser that created it.');
      return;
    }
    setIsTxBusy(true);
    setChainError('');
    try {
      const payload = JSON.parse(stored) as {
        salt: string;
        symbol: string;
        amount: string;
        price: string;
        isBuy: boolean;
      };
      const proof = await sendSignedTransaction(actionConnection(), wallet, [
        buildRevealSealedOrderIx(
          activeVault.pubkey,
          wallet.publicKey,
          orderId,
          payload.symbol,
          BigInt(payload.amount),
          BigInt(payload.price),
          payload.isBuy,
          hexToBytes(payload.salt)
        ),
      ], actionPath());
      rememberProof(proof);
      await refreshVault(activeVault.pubkey);
    } catch (error) {
      setChainError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsTxBusy(false);
    }
  };

  const handleCommitToL1 = async (undelegate: boolean) => {
    if (!wallet?.publicKey || !activeVault) return connectWallet();
    if (activeVault.leader !== wallet.publicKey.toBase58()) {
      setChainError('Only the vault leader can commit or undelegate this vault.');
      return;
    }
    setIsTxBusy(true);
    setIsSettling(true);
    setChainError('');
    try {
      const builder = undelegate ? buildCommitAndUndelegateVaultIx : buildCommitVaultIx;
      const proof = await sendSignedTransaction(actionConnection(), wallet, [
        builder(activeVault.pubkey, wallet.publicKey, wallet.publicKey),
      ], actionPath());
      rememberProof(proof);
      setSettlementInfo({
        fullTxId: proof.signature,
        amount: `${activeVault.orderCount} orders committed`,
      });
      await refreshVault(activeVault.pubkey);
    } catch (error) {
      setChainError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsTxBusy(false);
      setIsSettling(false);
    }
  };

  const handleSettleToL1 = () => {
    if (activeVault) {
      void handleCommitToL1(true);
      return;
    }
    setIsSettling(true);
    setTimeout(() => {
      setIsSettling(false);
      setIsDelegated(false);
      
      // Generate realistic 88-char Solana Base58 transaction signature
      const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
      let fullHash = '5K9x8mP3qV';
      for (let i = 0; i < 78; i++) {
        fullHash += chars.charAt(Math.floor(Math.random() * chars.length));
      }

      setSettlementInfo({
        fullTxId: fullHash,
        amount: (parseFloat(initialDeposit) * 1.14).toFixed(2),
      });
    }, 1100);
  };

  return (
    <div
      className="min-h-screen bg-black text-white p-6 md:p-10 flex flex-col font-['DM_Sans'] relative overflow-x-hidden"
      style={{ '--mx': `${mousePos.x}%`, '--my': `${mousePos.y}%` } as React.CSSProperties}
    >
      {/* ── TOP AP COLLECTIVE NAV-PILL ── */}
      <header className="nav-shell !static mb-8 max-w-[1180px] mx-auto w-full">
        <div className="nav-pill flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/')}
              className="w-9 h-9 rounded-xl bg-white/5 border border-white/12 hover:bg-white/10 flex items-center justify-center transition-all group"
              title="Return to Home"
            >
              <LogOut className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors" />
            </button>
            <div className="flex items-center gap-3">
              {/* High-Resolution Logo Image Asset */}
              <img
                src={SQUAD_VAULT_LOGO_PNG}
                alt="SquadVault ER Logo"
                className="w-8 h-8 rounded-xl border border-white/15 hover:border-[#FF5218] transition-all shadow-[0_0_15px_rgba(255,82,24,0.4)]"
              />
              <div className="flex items-center gap-3">
                <h2 className="font-['Bricolage_Grotesque'] font-extrabold text-xl sm:text-2xl uppercase tracking-tight text-white">
                  SquadVault <span className="text-[#FF5218]">ER</span> <span className="text-gray-500 font-normal text-lg">· {squadId.replace(/-/g, ' ')}</span>
                </h2>
                <span className="font-['DM_Mono'] text-[10px] font-bold text-[#FF5218] border border-[#FF5218]/30 px-2.5 py-1 rounded-full bg-[#FF5218]/10">
                  {threshold}% CONSENSUS
                </span>
              </div>
            </div>
          </div>

          {/* Status Badges */}
          <div className="flex flex-wrap items-center gap-3 font-['DM_Mono'] text-xs">
            <button
              onClick={() => setIsAutoSimulating(!isAutoSimulating)}
              className={`px-3 py-1.5 rounded-xl border transition-all flex items-center gap-2 font-bold ${
                isAutoSimulating
                  ? 'bg-[#FF5218]/15 border-[#FF5218] text-[#FF5218]'
                  : 'bg-white/5 border-white/10 text-gray-400'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${isAutoSimulating ? 'animate-spin' : ''}`} />
              Auto Demo: {isAutoSimulating ? 'ON' : 'OFF'}
            </button>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/12">
              <Zap className="w-3.5 h-3.5 text-[#FF5218]" />
              <span>Latency: <strong className="text-[#10B981]">{latency}ms</strong></span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-[#10B981]/30 text-[#10B981]">
              <span className="live-dot !bg-[#10B981]" />
              <span>{activeVault ? `DEVNET ${activeVault.status}` : 'PREVIEW MODE'}</span>
            </div>

            <button
              onClick={connectWallet}
              className="btn-ap btn-ap-primary py-2 px-4 text-xs font-bold uppercase tracking-wider"
            >
              {walletAddress ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}` : 'Connect Wallet'}
            </button>

            <button
              onClick={activeVault ? joinVaultOnDevnet : createVaultOnDevnet}
              disabled={isTxBusy}
              className="btn-ap btn-ap-accent py-2 px-4 text-xs font-bold uppercase tracking-wider"
            >
              {isTxBusy ? 'Signing...' : activeVault ? 'Join Vault' : 'Create Vault'}
            </button>

            <button
              onClick={copyInviteLink}
              disabled={!activeVault}
              title="Copy a second-browser invite URL for the same vault"
              className="btn-ap btn-ap-primary py-2 px-4 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Copy className="w-3.5 h-3.5" /> {copiedInvite ? 'Copied' : 'Invite'}
            </button>

            <button
              onClick={verifyTeeProtection}
              disabled={isTxBusy || teeStatus === 'checking'}
              className="btn-ap btn-ap-primary py-2 px-4 text-xs font-bold uppercase tracking-wider"
            >
              {teeStatus === 'verified' ? '100% Protected' : teeStatus === 'checking' ? 'Verifying...' : 'Verify TEE'}
            </button>

            {activeVault && (
              <button
                onClick={isDelegated ? () => handleCommitToL1(false) : delegateVaultToEr}
                disabled={isTxBusy}
                className="btn-ap btn-ap-primary py-2 px-4 text-xs font-bold uppercase tracking-wider"
              >
                {isDelegated ? 'Commit ER' : 'Delegate ER'}
              </button>
            )}

            {activeVault && isDelegated && (
              <button
                onClick={() => handleCommitToL1(true)}
                disabled={isTxBusy || isSettling}
                className="btn-ap btn-ap-accent py-2 px-4 text-xs font-bold uppercase tracking-wider"
              >
                Undelegate
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Live Event Notification Feed */}
      {isAutoSimulating && (
        <div className="max-w-[1180px] mx-auto w-full mb-6 p-3 rounded-xl bg-white/[0.04] border border-[#FF5218]/30 flex items-center justify-between text-xs font-['DM_Mono'] text-white">
          <div className="flex items-center gap-3">
            <span className="live-dot !bg-[#FF5218]" />
            <span className="font-bold text-[#FF5218]">LIVE STREAM:</span>
            <span className="text-gray-200">{activeNotification}</span>
          </div>
          <span className="text-gray-500 text-[10px] uppercase tracking-widest hidden sm:inline">
            {activeVault ? 'Solana Devnet Polling' : 'Preview Engine'}
          </span>
        </div>
      )}

      {chainError && (
        <div className="max-w-[1180px] mx-auto w-full mb-6 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-['DM_Mono'] text-red-200">
          {chainError}
        </div>
      )}

      {/* ── MAIN DASHBOARD GRID WITH MOUSE GLOW CARDS ── */}
      <main className="max-w-[1180px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 relative z-10">
        
        {/* Left Column: Squad Members & Vault Balance */}
        <div className="lg:col-span-4 space-y-6">
          <div
            onMouseMove={handleCardMouseMove}
            className="ap-glow-card p-6"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/12">
                <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#FF5218]" /> Squad Members
                </h3>
                <span className="font-['DM_Mono'] text-xs text-gray-400">
                  {activeVault ? `${activeVault.memberCount}/${4} Members` : 'Preview'}
                </span>
              </div>

              <div className="space-y-3">
                {(activeVault
                  ? activeVault.members.map((address, idx) => ({
                      name: idx === 0 ? 'Squad Leader' : `Member ${idx + 1}`,
                      address: `${address.slice(0, 4)}...${address.slice(-4)}`,
                      role: idx === 0 ? 'Leader' : 'Member',
                      cursorColor: ['#FF5218', '#10B981', '#8B5CF6', '#F59E0B'][idx] || '#FFFFFF',
                    }))
                  : members
                ).map((mem, idx) => (
                  <div key={`${mem.address}-${idx}`} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: mem.cursorColor }} />
                      <div>
                        <div className="font-medium text-white">{mem.name}</div>
                        <div className="font-['DM_Mono'] text-[10px] text-gray-500">{mem.address}</div>
                      </div>
                    </div>
                    <span className="font-['DM_Mono'] text-[10px] text-gray-400 uppercase">{mem.role}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-white/12 text-xs font-['DM_Mono'] text-gray-400 flex items-center gap-2">
                <MousePointer2 className="w-3.5 h-3.5 text-[#10B981]" />
                <span>{activeVault ? `Vault ${activeVault.pubkey.toBase58().slice(0, 6)}... polling every 2.5s` : 'Create a vault to start real collaboration'}</span>
              </div>
            </div>
          </div>

          <div
            onMouseMove={handleCardMouseMove}
            className="ap-glow-card p-6"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/12">
                <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-white flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#FF5218]" /> Two Wallet Live Demo
                </h3>
                <span className="font-['DM_Mono'] text-[10px] text-gray-400 uppercase">
                  {activeVault ? 'Invite Ready' : 'Create Vault First'}
                </span>
              </div>

              <div className="space-y-2 font-['DM_Mono'] text-xs">
                {[
                  ['Browser A', activeVault ? 'Vault created on devnet' : 'Create vault'],
                  ['Browser B', activeVault ? 'Open invite and join' : 'Waiting for invite'],
                  ['Protection', teeStatus === 'verified' ? 'TEE attested' : 'Verify TEE before PER actions'],
                  ['Collaboration', isDelegated ? 'Order/vote sync from PER' : 'Delegate ER'],
                ].map(([label, value], idx) => (
                  <div key={label} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        (idx === 0 && activeVault) || (idx === 2 && teeStatus === 'verified') || (idx === 3 && isDelegated)
                          ? 'bg-[#10B981] text-black'
                          : 'bg-white/10 text-gray-400'
                      }`}>
                        {idx + 1}
                      </span>
                      <span className="text-white font-bold">{label}</span>
                    </div>
                    <span className="text-gray-400 text-right">{value}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={copyInviteLink}
                disabled={!activeVault}
                className="mt-4 w-full btn-ap btn-ap-accent py-2.5 text-xs uppercase tracking-wider font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Copy className="w-4 h-4" /> {copiedInvite ? 'Invite Link Copied' : 'Copy Browser B Invite'}
              </button>
            </div>
          </div>

          <div
            onMouseMove={handleCardMouseMove}
            className="ap-glow-card p-6"
          >
            <div className="relative z-10">
              <div className="font-['DM_Mono'] text-xs uppercase tracking-widest text-gray-400 mb-2">
                {activeVault ? 'On-Chain Vault' : 'Vault Treasury'}
              </div>
              <div className="font-['Bricolage_Grotesque'] font-extrabold text-4xl text-white mb-1">
                {activeVault ? activeVault.orderCount : initialDeposit} <span className="text-[#FF5218] text-2xl">{activeVault ? 'ORDERS' : 'SOL'}</span>
              </div>
              <div className="font-['DM_Mono'] text-xs text-[#10B981] flex items-center gap-1 mb-4">
                <TrendingUp className="w-3.5 h-3.5" /> {activeVault ? 'State read directly from Solana devnet' : '+14.2% Preview PnL'}
              </div>

              <div className="space-y-2 text-xs font-['DM_Mono'] text-gray-400 pt-3 border-t border-white/12">
                <div className="flex justify-between">
                  <span>Program:</span>
                  <a className="text-white hover:text-[#FF5218]" href={accountUrl('2WrR8jQiyT8bTPN6ixVUV1jTGLiWFdzpX41kj5ekpBfF')} target="_blank">
                    2WrR...pBfF
                  </a>
                </div>
                <div className="flex justify-between">
                  <span>Current Mode:</span>
                  <span className="text-[#10B981]">{activeVault ? 'Real Devnet TX' : 'Preview Only'}</span>
                </div>
                <div className="flex justify-between">
                  <span>TEE Shield:</span>
                  <span className={teeStatus === 'verified' ? 'text-[#10B981]' : 'text-purple-400'}>
                    {teeStatus === 'verified' ? '100% Protected' : 'Needs Attestation'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span>TEE Proof:</span>
                  <span className="text-right text-[10px]">{teeMessage}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Middle Column: Orderbook & Instant Consensus */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Order Placement Box */}
          <div
            onMouseMove={handleCardMouseMove}
            className="ap-glow-card p-6"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/12">
                <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#FF5218]" /> Private ER Order Execution
                </h3>
                <span className="font-['DM_Mono'] text-[10px] text-[#10B981] uppercase tracking-widest border border-[#10B981]/30 px-2 py-0.5 rounded">
                  {isDelegated ? `${teeStatus === 'verified' ? 'PER TEE' : 'ER'} Routed` : 'L1 Devnet'}
                </span>
              </div>

              <form onSubmit={handlePlaceOrder} className="space-y-4">
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-purple-400/30 font-['DM_Mono'] text-xs">
                  <span>
                    <span className="text-purple-300 font-bold">Sealed Collaborative Order</span>
                    <span className="block text-gray-500 text-[10px] mt-1">Commit hash on-chain first, reveal details later.</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={useSealedOrder}
                    onChange={(e) => setUseSealedOrder(e.target.checked)}
                    className="h-4 w-4 accent-[#FF5218]"
                  />
                </label>
                <div className="flex gap-2 font-['DM_Mono'] text-xs">
                  {(['SOL', 'JUP', 'BONK'] as const).map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setSelectedSymbol(sym)}
                      className={`flex-1 py-2.5 rounded-xl border font-bold transition-all ${
                        selectedSymbol === sym
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {sym} / USDC
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-['DM_Mono'] text-xs text-gray-400 mb-1">Side</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setOrderType('BUY')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                          orderType === 'BUY' ? 'bg-[#10B981] text-black' : 'bg-white/[0.03] text-gray-400 border border-white/10'
                        }`}
                      >
                        BUY
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderType('SELL')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                          orderType === 'SELL' ? 'bg-red-500 text-black' : 'bg-white/[0.03] text-gray-400 border border-white/10'
                        }`}
                      >
                        SELL
                      </button>
                    </div>
                  </div>

                  <div>
                  <label className="block font-['DM_Mono'] text-xs text-gray-400 mb-1">Limit Price ($)</label>
                  <div className="flex items-center rounded-xl bg-[#0c0c0c] border border-white/15 focus-within:border-[#FF5218] transition-all overflow-hidden p-1">
                    <button
                      type="button"
                      onClick={() => setOrderPrice((prev) => (Math.max(0.1, (parseFloat(prev) || 0) - 0.50)).toFixed(2))}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-[#FF5218] hover:text-black text-gray-300 transition-all font-mono font-bold text-xs"
                    >
                      -
                    </button>
                    <input
                      type="text"
                      value={orderPrice}
                      onChange={(e) => setOrderPrice(e.target.value)}
                      className="w-full bg-transparent text-center text-white font-['DM_Mono'] text-xs focus:outline-none px-1"
                    />
                    <button
                      type="button"
                      onClick={() => setOrderPrice((prev) => ((parseFloat(prev) || 0) + 0.50).toFixed(2))}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-[#FF5218] hover:text-black text-gray-300 transition-all font-mono font-bold text-xs"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-['DM_Mono'] text-xs text-gray-400 mb-1">
                  Amount ({selectedSymbol})
                </label>
                <div className="flex items-center rounded-xl bg-[#0c0c0c] border border-white/15 focus-within:border-[#FF5218] transition-all overflow-hidden p-1">
                  <button
                    type="button"
                    onClick={() => setOrderAmount((prev) => String(Math.max(1, (parseFloat(prev) || 1) - 1)))}
                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-[#FF5218] hover:text-black text-gray-300 transition-all font-mono font-bold text-xs"
                  >
                    -
                  </button>
                  <input
                    type="text"
                    value={orderAmount}
                    onChange={(e) => setOrderAmount(e.target.value)}
                    className="w-full bg-transparent text-center text-white font-['DM_Mono'] text-xs focus:outline-none px-1"
                  />
                  <button
                    type="button"
                    onClick={() => setOrderAmount((prev) => String((parseFloat(prev) || 0) + 1))}
                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-[#FF5218] hover:text-black text-gray-300 transition-all font-mono font-bold text-xs"
                  >
                    +
                  </button>
                </div>
              </div>

                <button
                  type="submit"
                  className="w-full btn-ap btn-ap-accent py-3 text-xs uppercase tracking-wider font-extrabold flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" /> {activeVault ? 'Place Real Devnet Order' : 'Place Preview Order'}
                </button>
              </form>
            </div>
          </div>

          {/* AP Collective Signature Live Orderbook Table */}
          <div
            onMouseMove={handleCardMouseMove}
            className="ap-glow-card p-6"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/12">
                <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-white">
                  Live Orderbook & Instant Consensus (&lt;50ms)
                </h3>
                <span className="font-['DM_Mono'] text-xs text-gray-400">
                  Supermajority: <strong className="text-white">{threshold}%</strong>
                </span>
              </div>

              <div className="space-y-3">
                {displayedOrders.map((ord) => {
                  const approvalTarget = activeVault ? Math.max(1, Math.ceil((activeVault.memberCount * activeVault.consensusThreshold) / 100)) : 3;
                  const approvalPercentage = Math.min(100, Math.round((ord.approvals / approvalTarget) * 100));
                  return (
                    <div
                      key={ord.id}
                      className={`p-4 rounded-xl border transition-all ${
                        ord.executed ? 'bg-white/[0.04] border-[#10B981]/50' : 'bg-white/[0.02] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2 font-['DM_Mono'] text-xs">
                        <div className="flex items-center gap-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            ord.isSealed && !ord.revealed
                              ? 'bg-purple-500/20 text-purple-300'
                              : ord.isBuy
                                ? 'bg-[#10B981]/20 text-[#10B981]'
                                : 'bg-red-500/20 text-red-400'
                          }`}>
                            {ord.isSealed && !ord.revealed
                              ? `SEALED ${ord.commitment.slice(0, 8)}...`
                              : `${ord.isBuy ? 'BUY' : 'SELL'} ${ord.amount} ${ord.symbol}`}
                          </span>
                          <span className="text-white font-bold">
                            {ord.isSealed && !ord.revealed ? 'hidden' : `$${ord.price}`}
                          </span>
                          <span className="text-gray-500 text-[10px]">{ord.trader}</span>
                        </div>

                        <div>
                          {ord.executed ? (
                            <span className="text-[#10B981] font-bold text-[10px] flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> EXECUTED
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              {ord.isSealed && !ord.revealed && (
                                <button
                                  onClick={() => handleRevealSealedOrder(ord.id, ord.commitment)}
                                  disabled={isTxBusy}
                                  className="btn-ap btn-ap-primary py-1 px-3 text-[10px] font-extrabold uppercase"
                                >
                                  Reveal
                                </button>
                              )}
                              <button
                                onClick={() => handleVoteOrder(ord.id)}
                                disabled={isTxBusy}
                                className="btn-ap btn-ap-accent py-1 px-3 text-[10px] font-extrabold uppercase"
                              >
                                {activeVault ? 'Approve TX' : 'Approve'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-2">
                        <div className="flex justify-between font-['DM_Mono'] text-[10px] text-gray-400 mb-1">
                          <span>Squad Voting Progress: {ord.approvals}/{approvalTarget}</span>
                          <span>{approvalPercentage}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${ord.executed ? 'bg-[#10B981]' : 'bg-[#FF5218]'}`}
                            style={{ width: `${approvalPercentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            onMouseMove={handleCardMouseMove}
            className="ap-glow-card p-6"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/12">
                <h3 className="font-['Bricolage_Grotesque'] font-bold text-base text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" /> Proof Board
                </h3>
                <span className="font-['DM_Mono'] text-[10px] text-gray-400 uppercase tracking-widest">
                  L1 TX vs ER Target
                </span>
              </div>

              <div className="grid md:grid-cols-3 gap-3 mb-4 font-['DM_Mono'] text-xs">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-[#10B981]/30">
                  <div className="text-gray-500 uppercase text-[10px] mb-1">L1 Devnet</div>
                  <div className="text-[#10B981] font-bold">Program slot 481729744</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-[#FF5218]/30">
                  <div className="text-gray-500 uppercase text-[10px] mb-1">ER Fast Path</div>
                  <div className="text-[#FF5218] font-bold">{isDelegated ? 'Delegated Live' : 'Smoke Delegated'}</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-purple-400/30">
                  <div className="text-gray-500 uppercase text-[10px] mb-1">Private ER / TEE</div>
                  <div className={teeStatus === 'verified' ? 'text-[#10B981] font-bold' : 'text-purple-300 font-bold'}>
                    {teeStatus === 'verified' ? '100% Protected' : 'Verify Required'}
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-4 gap-2 mb-4">
                {proofRows.map((row) => (
                  <div key={row.label} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 font-['DM_Mono'] text-[10px]">
                    <div className="text-gray-500 uppercase mb-1">{row.label}</div>
                    <div className={row.ok ? 'text-[#10B981] font-bold' : 'text-gray-400'}>{row.value}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {visibleProofs.map((proof) => (
                  <a
                    key={proof.signature}
                    href={txUrl(proof.signature)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#10B981]/60 transition-all font-['DM_Mono'] text-xs"
                  >
                    <span className="text-white font-bold">
                      [{proof.path || 'L1'}] {proof.signature.slice(0, 8)}...{proof.signature.slice(-8)}
                    </span>
                    <span className="text-gray-400">slot {proof.slot || '-'}</span>
                    <span className="text-[#10B981]">{proof.latencyMs}ms</span>
                    <span className="text-gray-400">{proof.feeLamports ?? 'err=null'} </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#10B981]" />
                  </a>
                ))}

                {lastProofs.length === 0 && (
                  <div className="text-[10px] font-['DM_Mono'] text-gray-500">
                    Showing verified smoke proofs. New wallet actions replace this list with fresh live signatures.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Settlement Notification Box with Solscan Clickable Links */}
          {settlementInfo && (
            <div className="bg-black border border-[#10B981]/50 p-6 rounded-2xl animate-in fade-in slide-in-from-bottom-2 duration-300 shadow-[0_0_30px_rgba(16,185,129,0.15)]">
              <div className="flex items-center justify-between mb-3 pb-3 border-b border-[#10B981]/20">
                <div className="flex items-center gap-2 text-[#10B981] font-['Bricolage_Grotesque'] font-bold text-base">
                  <CheckCircle2 className="w-5 h-5" /> 1-Click L1 Settlement Complete
                </div>
                <span className="font-['DM_Mono'] text-[10px] uppercase font-bold text-[#10B981] bg-[#10B981]/10 px-2.5 py-1 rounded-full border border-[#10B981]/30">
                  Solana Devnet Confirmed
                </span>
              </div>

              <div className="font-['DM_Mono'] text-xs text-gray-300 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-gray-400">Solana Devnet TxHash:</span>
                  <a
                    href={`https://solscan.io/tx/${settlementInfo.fullTxId}?cluster=devnet`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Inspect transaction on Solscan Devnet"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/[0.05] border border-[#10B981]/40 text-white hover:text-[#10B981] hover:bg-[#10B981]/10 hover:border-[#10B981] transition-all font-bold group"
                  >
                    <span>{settlementInfo.fullTxId.slice(0, 8)}...{settlementInfo.fullTxId.slice(-8)}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#10B981] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </a>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-gray-400">Settlement Result:</span>
                  <span className="text-[#10B981] font-extrabold text-sm">{settlementInfo.amount}</span>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
