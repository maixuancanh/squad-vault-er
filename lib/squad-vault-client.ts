import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { Buffer } from 'buffer';
import {
  MAGIC_CONTEXT_ID,
  MAGIC_PROGRAM_ID,
  DELEGATION_PROGRAM_ID,
  ConnectionMagicRouter,
  getAuthToken,
  getDelegationRecord,
  DelegationStatus,
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
  delegationMetadataPdaFromDelegatedAccount,
  delegationRecordPdaFromDelegatedAccount,
} from '@magicblock-labs/ephemeral-rollups-sdk';

export const SQUAD_VAULT_PROGRAM_ID = new PublicKey(
  '2WrR8jQiyT8bTPN6ixVUV1jTGLiWFdzpX41kj5ekpBfF'
);
export const SOLANA_DEVNET_RPC = 'https://api.devnet.solana.com';
export const MAGICBLOCK_DEVNET_ER_RPC = 'https://devnet.magicblock.app';
export const MAGICBLOCK_DEVNET_TEE_RPC = 'https://devnet-tee.magicblock.app';
export const MAGICBLOCK_DEVNET_TEE_VALIDATOR = new PublicKey(
  'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo'
);
export const SOLSCAN_TX_BASE = 'https://solscan.io/tx';
export const SOLSCAN_ACCOUNT_BASE = 'https://solscan.io/account';

export const MAX_ORDERS = 4;
export const MAX_MEMBERS = 4;

const ACCOUNT_DISCRIMINATOR = discriminator('account:SquadVault');

export interface BrowserSolanaWallet {
  publicKey?: PublicKey;
  isPhantom?: boolean;
  connect: () => Promise<{ publicKey: PublicKey }>;
  disconnect?: () => Promise<void>;
  signAndSendTransaction?: (tx: Transaction) => Promise<{ signature: string }>;
  signTransaction?: (tx: Transaction) => Promise<Transaction>;
  signMessage?: (message: Uint8Array, display?: string) => Promise<{ signature: Uint8Array } | Uint8Array>;
}

export interface SquadVaultOrder {
  orderId: number;
  trader: string;
  symbol: string;
  amount: bigint;
  price: bigint;
  isBuy: boolean;
  approvals: number;
  voterCount: number;
  voters: string[];
  executed: boolean;
  isSealed: boolean;
  revealed: boolean;
  commitment: string;
}

export interface SquadVaultState {
  pubkey: PublicKey;
  leader: string;
  name: string;
  consensusThreshold: number;
  memberCount: number;
  members: string[];
  totalStaked: bigint;
  status: 'ACTIVE' | 'DELEGATED' | 'SETTLED';
  orderCount: number;
  orders: SquadVaultOrder[];
  bump: number;
}

export interface TxProof {
  signature: string;
  latencyMs: number;
  feeLamports?: number;
  slot?: number;
  path?: 'L1' | 'ER' | 'PER';
}

export function getBrowserWallet(): BrowserSolanaWallet | null {
  if (typeof window === 'undefined') return null;
  return (window as typeof window & { solana?: BrowserSolanaWallet }).solana || null;
}

export function getConnection(): Connection {
  return new Connection(SOLANA_DEVNET_RPC, 'confirmed');
}

export function getEphemeralConnection(teeToken?: string): ConnectionMagicRouter {
  const endpoint = teeToken
    ? `${MAGICBLOCK_DEVNET_TEE_RPC}?token=${encodeURIComponent(teeToken)}`
    : MAGICBLOCK_DEVNET_ER_RPC;
  return new ConnectionMagicRouter(endpoint, 'confirmed');
}

export async function getDelegationStatus(vault: PublicKey): Promise<{
  isDelegated: boolean;
  validator?: string;
}> {
  const record = await getDelegationRecord(getConnection(), vault, 'confirmed');
  return record.status === DelegationStatus.Delegated
    ? { isDelegated: true, validator: record.validator.toBase58() }
    : { isDelegated: false };
}

export async function requestTeeAuthToken(wallet: BrowserSolanaWallet): Promise<{
  token: string;
  expiresAt: number;
}> {
  if (!wallet.publicKey) throw new Error('Wallet is not connected');
  if (!wallet.signMessage) throw new Error('Wallet does not support signMessage for TEE auth');
  return getAuthToken(MAGICBLOCK_DEVNET_TEE_RPC, wallet.publicKey, async (message) => {
    const signed = await wallet.signMessage!(message, 'utf8');
    return signed instanceof Uint8Array ? signed : signed.signature;
  });
}

export function deriveVaultPda(leader: PublicKey, vaultName: string): PublicKey {
  const [vault] = PublicKey.findProgramAddressSync(
    [Buffer.from('squad_vault'), leader.toBuffer(), Buffer.from(vaultName)],
    SQUAD_VAULT_PROGRAM_ID
  );
  return vault;
}

export async function sendSignedTransaction(
  connection: Connection,
  wallet: BrowserSolanaWallet,
  instructions: TransactionInstruction[],
  path: 'L1' | 'ER' | 'PER' = 'L1'
): Promise<TxProof> {
  if (!wallet.publicKey) throw new Error('Wallet is not connected');
  const start = performance.now();
  const tx = new Transaction().add(...instructions);
  const router = connection as Connection & {
    getLatestBlockhashForTransaction?: (tx: Transaction) => Promise<{
      blockhash?: string;
      lastValidBlockHeight?: number;
      value?: {
        blockhash: string;
        lastValidBlockHeight: number;
      };
    }>;
  };
  const rawBlockhash = router.getLatestBlockhashForTransaction
    ? await router.getLatestBlockhashForTransaction(tx)
    : await connection.getLatestBlockhash('confirmed');
  const { blockhash, lastValidBlockHeight } = 'value' in rawBlockhash && rawBlockhash.value
    ? rawBlockhash.value
    : rawBlockhash as { blockhash: string; lastValidBlockHeight: number };
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = wallet.publicKey;

  let signature: string;
  if (wallet.signTransaction) {
    const signed = await wallet.signTransaction(tx);
    signature = await connection.sendRawTransaction(signed.serialize(), {
      skipPreflight: path !== 'L1',
      maxRetries: 3,
    });
  } else if (path === 'L1' && wallet.signAndSendTransaction) {
    signature = (await wallet.signAndSendTransaction(tx)).signature;
  } else {
    throw new Error('Wallet cannot sign transactions');
  }

  await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');
  const latencyMs = Math.round(performance.now() - start);
  const txInfo = await connection.getTransaction(signature, {
    commitment: 'confirmed',
    maxSupportedTransactionVersion: 0,
  });
  if (txInfo?.meta?.err) {
    throw new Error(`Transaction failed: ${JSON.stringify(txInfo.meta.err)}`);
  }
  return {
    signature,
    latencyMs,
    feeLamports: txInfo?.meta?.fee,
    slot: txInfo?.slot,
    path,
  };
}

export function buildInitializeVaultIx(
  leader: PublicKey,
  vault: PublicKey,
  vaultName: string,
  threshold: number
): TransactionInstruction {
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: leader, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([
      discriminator('global:initialize_vault'),
      encodeString(vaultName),
      Buffer.from([threshold]),
    ]),
  });
}

export function buildJoinVaultIx(vault: PublicKey, member: PublicKey): TransactionInstruction {
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: member, isSigner: true, isWritable: false },
    ],
    data: discriminator('global:join_vault'),
  });
}

export function buildDelegateVaultIx(
  vault: PublicKey,
  payer: PublicKey,
  leader: PublicKey,
  vaultName: string,
  validator: PublicKey = MAGICBLOCK_DEVNET_TEE_VALIDATOR
): TransactionInstruction {
  const buffer = delegateBufferPdaFromDelegatedAccountAndOwnerProgram(
    vault,
    SQUAD_VAULT_PROGRAM_ID
  );
  const delegationRecord = delegationRecordPdaFromDelegatedAccount(vault);
  const delegationMetadata = delegationMetadataPdaFromDelegatedAccount(vault);
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: delegationRecord, isSigner: false, isWritable: true },
      { pubkey: delegationMetadata, isSigner: false, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: SQUAD_VAULT_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: DELEGATION_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: validator, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([
      discriminator('global:delegate_vault'),
      leader.toBuffer(),
      encodeString(vaultName),
    ]),
  });
}

export function buildPlaceOrderIx(
  vault: PublicKey,
  signer: PublicKey,
  symbol: string,
  amount: bigint,
  price: bigint,
  isBuy: boolean
): TransactionInstruction {
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: signer, isSigner: true, isWritable: false },
    ],
    data: Buffer.concat([
      discriminator('global:ephemeral_place_order'),
      encodeString(symbol),
      encodeU64(amount),
      encodeU64(price),
      Buffer.from([isBuy ? 1 : 0]),
    ]),
  });
}

export function buildVoteOrderIx(
  vault: PublicKey,
  signer: PublicKey,
  orderId: number
): TransactionInstruction {
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: signer, isSigner: true, isWritable: false },
    ],
    data: Buffer.concat([discriminator('global:ephemeral_vote_order'), Buffer.from([orderId])]),
  });
}

export function buildPlaceSealedOrderIx(
  vault: PublicKey,
  signer: PublicKey,
  commitment: Uint8Array
): TransactionInstruction {
  if (commitment.length !== 32) throw new Error('Sealed order commitment must be 32 bytes');
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: signer, isSigner: true, isWritable: false },
    ],
    data: Buffer.concat([
      discriminator('global:ephemeral_place_sealed_order'),
      Buffer.from(commitment),
    ]),
  });
}

export function buildRevealSealedOrderIx(
  vault: PublicKey,
  signer: PublicKey,
  orderId: number,
  symbol: string,
  amount: bigint,
  price: bigint,
  isBuy: boolean,
  salt: Uint8Array
): TransactionInstruction {
  if (salt.length !== 32) throw new Error('Sealed order salt must be 32 bytes');
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: signer, isSigner: true, isWritable: false },
    ],
    data: Buffer.concat([
      discriminator('global:ephemeral_reveal_sealed_order'),
      Buffer.from([orderId]),
      encodeString(symbol),
      encodeU64(amount),
      encodeU64(price),
      Buffer.from([isBuy ? 1 : 0]),
      Buffer.from(salt),
    ]),
  });
}

export function buildCommitVaultIx(
  vault: PublicKey,
  payer: PublicKey,
  leader: PublicKey
): TransactionInstruction {
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: leader, isSigner: true, isWritable: false },
      { pubkey: SQUAD_VAULT_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: MAGIC_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: MAGIC_CONTEXT_ID, isSigner: false, isWritable: true },
    ],
    data: discriminator('global:commit_vault'),
  });
}

export function buildCommitAndUndelegateVaultIx(
  vault: PublicKey,
  payer: PublicKey,
  leader: PublicKey
): TransactionInstruction {
  return new TransactionInstruction({
    programId: SQUAD_VAULT_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: leader, isSigner: true, isWritable: false },
      { pubkey: SQUAD_VAULT_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: MAGIC_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: MAGIC_CONTEXT_ID, isSigner: false, isWritable: true },
    ],
    data: discriminator('global:commit_and_undelegate_vault'),
  });
}

export async function fetchVaultState(
  connection: Connection,
  vault: PublicKey
): Promise<SquadVaultState | null> {
  const account = await connection.getAccountInfo(vault, 'confirmed');
  if (!account) return null;
  return decodeVaultState(vault, account.data);
}

export async function findVaultsForWallet(
  connection: Connection,
  wallet: PublicKey
): Promise<SquadVaultState[]> {
  const accounts = await connection.getProgramAccounts(SQUAD_VAULT_PROGRAM_ID, {
    commitment: 'confirmed',
  });
  return accounts
    .map((account) => {
      try {
        return decodeVaultState(account.pubkey, account.account.data);
      } catch {
        return null;
      }
    })
    .filter((vault): vault is SquadVaultState =>
      Boolean(vault && vault.members.includes(wallet.toBase58()))
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function txUrl(signature: string): string {
  return `${SOLSCAN_TX_BASE}/${signature}?cluster=devnet`;
}

export function accountUrl(address: string): string {
  return `${SOLSCAN_ACCOUNT_BASE}/${address}?cluster=devnet`;
}

export function generateSealedOrderSecret(): Uint8Array {
  const salt = new Uint8Array(32);
  crypto.getRandomValues(salt);
  return salt;
}

export function sealedOrderCommitment(
  trader: PublicKey,
  symbol: string,
  amount: bigint,
  price: bigint,
  isBuy: boolean,
  salt: Uint8Array
): Uint8Array {
  return sha256(
    Buffer.concat([
      Buffer.from('squad-vault-sealed-order:v1'),
      trader.toBuffer(),
      Buffer.from(symbol, 'utf8'),
      encodeU64(amount),
      encodeU64(price),
      Buffer.from([isBuy ? 1 : 0]),
      Buffer.from(salt),
    ])
  );
}

export function bytesToHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

export function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from(Buffer.from(hex, 'hex'));
}

function decodeVaultState(pubkey: PublicKey, data: Buffer): SquadVaultState {
  const reader = new DataReader(data);
  const disc = reader.bytes(8);
  if (!Buffer.from(disc).equals(ACCOUNT_DISCRIMINATOR)) {
    throw new Error('Invalid SquadVault account discriminator');
  }

  const leader = reader.publicKey().toBase58();
  const name = reader.string();
  const consensusThreshold = reader.u8();
  const memberCount = reader.u8();
  const members = Array.from({ length: MAX_MEMBERS }, () => reader.publicKey().toBase58()).filter(
    (key) => key !== PublicKey.default.toBase58()
  );
  const totalStaked = reader.u64();
  const statusIndex = reader.u8();
  const orderCount = reader.u8();
  const orders = Array.from({ length: MAX_ORDERS }, () => decodeOrder(reader)).filter(
    (order) => order.orderId > 0
  );
  const bump = reader.u8();

  return {
    pubkey,
    leader,
    name,
    consensusThreshold,
    memberCount,
    members,
    totalStaked,
    status: ['ACTIVE', 'DELEGATED', 'SETTLED'][statusIndex] as SquadVaultState['status'],
    orderCount,
    orders: orders.slice(0, orderCount),
    bump,
  };
}

function decodeOrder(reader: DataReader): SquadVaultOrder {
  const orderId = reader.u8();
  const trader = reader.publicKey().toBase58();
  const symbol = decodeFixedString(reader.bytes(8));
  const amount = reader.u64();
  const price = reader.u64();
  const isBuy = reader.bool();
  const approvals = reader.u8();
  const voterCount = reader.u8();
  const voters = Array.from({ length: MAX_MEMBERS }, () => reader.publicKey().toBase58()).filter(
    (key) => key !== PublicKey.default.toBase58()
  );
  const executed = reader.bool();
  const isSealed = reader.bool();
  const revealed = reader.bool();
  const commitment = bytesToHex(reader.bytes(32));
  return {
    orderId,
    trader,
    symbol,
    amount,
    price,
    isBuy,
    approvals,
    voterCount,
    voters,
    executed,
    isSealed,
    revealed,
    commitment,
  };
}

function discriminator(namespace: string): Buffer {
  return Buffer.from(sha256(new TextEncoder().encode(namespace)).slice(0, 8));
}

function encodeString(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  const len = Buffer.alloc(4);
  len.writeUInt32LE(bytes.length, 0);
  return Buffer.concat([len, bytes]);
}

function encodeU64(value: bigint): Buffer {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(value);
  return buffer;
}

function decodeFixedString(bytes: Uint8Array): string {
  const end = bytes.findIndex((byte) => byte === 0);
  return Buffer.from(end === -1 ? bytes : bytes.slice(0, end)).toString('utf8');
}

class DataReader {
  private offset = 0;

  constructor(private readonly data: Buffer) {}

  bytes(length: number): Uint8Array {
    const value = this.data.subarray(this.offset, this.offset + length);
    this.offset += length;
    return value;
  }

  u8(): number {
    return this.bytes(1)[0];
  }

  bool(): boolean {
    return this.u8() === 1;
  }

  u64(): bigint {
    const value = this.data.readBigUInt64LE(this.offset);
    this.offset += 8;
    return value;
  }

  string(): string {
    const length = this.data.readUInt32LE(this.offset);
    this.offset += 4;
    return Buffer.from(this.bytes(length)).toString('utf8');
  }

  publicKey(): PublicKey {
    return new PublicKey(this.bytes(32));
  }
}
