import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

const SESSION_STORAGE_KEY = 'squad_vault_session_key';

export class SessionKeyManager {
  /**
   * Gets existing Session Key or generates a new Ephemeral Keypair in memory/sessionStorage
   */
  static getOrCreateSessionKey(): Keypair {
    if (typeof window === 'undefined') {
      return Keypair.generate();
    }

    const storedSecret = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (storedSecret) {
      try {
        const secretKey = bs58.decode(storedSecret);
        return Keypair.fromSecretKey(secretKey);
      } catch (e) {
        console.warn('Failed to parse stored session key, generating new keypair.');
      }
    }

    const newKeypair = Keypair.generate();
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      bs58.encode(newKeypair.secretKey)
    );
    return newKeypair;
  }

  /**
   * Clears the session key upon exit/logout
   */
  static clearSession(): void {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }
}
