use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;

declare_id!("2WrR8jQiyT8bTPN6ixVUV1jTGLiWFdzpX41kj5ekpBfF");

const MAX_VAULT_NAME_LEN: usize = 32;
const MAX_ORDERS: usize = 4;
const MAX_MEMBERS: usize = 4;

#[ephemeral]
#[program]
pub mod squad_vault {
    use super::*;

    pub fn initialize_vault(
        ctx: Context<InitializeVault>,
        vault_name: String,
        consensus_threshold: u8,
    ) -> Result<()> {
        require!(
            !vault_name.trim().is_empty() && vault_name.as_bytes().len() <= MAX_VAULT_NAME_LEN,
            SquadVaultError::InvalidVaultName
        );
        require!(
            (1..=100).contains(&consensus_threshold),
            SquadVaultError::InvalidConsensusThreshold
        );

        let vault = &mut ctx.accounts.vault;
        vault.leader = ctx.accounts.leader.key();
        vault.name = vault_name;
        vault.consensus_threshold = consensus_threshold;
        vault.member_count = 1;
        vault.members = [Pubkey::default(); MAX_MEMBERS];
        vault.members[0] = ctx.accounts.leader.key();
        vault.total_staked = 0;
        vault.status = VaultStatus::Active;
        vault.order_count = 0;
        vault.orders = [Order::default(); MAX_ORDERS];
        vault.bump = ctx.bumps.vault;

        msg!("SquadVault initialized by leader: {}", vault.leader);
        Ok(())
    }

    pub fn join_vault(ctx: Context<JoinVault>) -> Result<()> {
        let vault = &mut ctx.accounts.vault;
        require!(
            vault.status == VaultStatus::Active || vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotJoinable
        );

        let member = ctx.accounts.member.key();
        let existing = vault
            .members
            .iter()
            .take(vault.member_count as usize)
            .any(|key| *key == member);
        require!(!existing, SquadVaultError::MemberAlreadyJoined);
        require!(
            (vault.member_count as usize) < MAX_MEMBERS,
            SquadVaultError::MemberCapacityFull
        );

        let member_index = vault.member_count as usize;
        vault.members[member_index] = member;
        vault.member_count += 1;
        msg!("SquadVault member joined: {}", member);
        Ok(())
    }

    pub fn delegate_vault(
        ctx: Context<DelegateVault>,
        leader: Pubkey,
        vault_name: String,
    ) -> Result<()> {
        let (expected_vault, _) = Pubkey::find_program_address(
            &[b"squad_vault", leader.as_ref(), vault_name.as_bytes()],
            &crate::ID,
        );
        require!(
            ctx.accounts.vault.key() == expected_vault,
            SquadVaultError::InvalidVaultName
        );

        let seeds: &[&[u8]] = &[b"squad_vault", leader.as_ref(), vault_name.as_bytes()];
        ctx.accounts.delegate_vault(
            &ctx.accounts.payer,
            seeds,
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|acc| acc.key()),
                ..Default::default()
            },
        )?;

        msg!("SquadVault delegated to MagicBlock Ephemeral Rollup");
        Ok(())
    }

    pub fn ephemeral_place_order(
        ctx: Context<EphemeralAction>,
        symbol: String,
        amount: u64,
        price: u64,
        is_buy: bool,
    ) -> Result<()> {
        require!(
            !symbol.trim().is_empty() && symbol.as_bytes().len() <= 8,
            SquadVaultError::InvalidSymbol
        );
        require!(amount > 0, SquadVaultError::InvalidAmount);
        require!(price > 0, SquadVaultError::InvalidPrice);

        let vault = &mut ctx.accounts.vault;
        require!(
            vault.status == VaultStatus::Active || vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotTrading
        );
        require!(
            vault.is_member(&ctx.accounts.signer.key()),
            SquadVaultError::SignerNotMember
        );
        require!(vault.order_count < MAX_ORDERS as u8, SquadVaultError::OrderbookFull);

        let idx = vault.order_count as usize;
        let mut voters = [Pubkey::default(); MAX_MEMBERS];
        voters[0] = ctx.accounts.signer.key();
        vault.orders[idx] = Order {
            order_id: vault.order_count + 1,
            trader: ctx.accounts.signer.key(),
            symbol: symbol_to_bytes(&symbol),
            amount,
            price,
            is_buy,
            approvals: 1,
            voter_count: 1,
            voters,
            executed: 1 >= consensus_needed(vault.member_count, vault.consensus_threshold),
            is_sealed: false,
            revealed: true,
            commitment: [0u8; 32],
        };

        vault.order_count += 1;
        msg!("Ephemeral order #{} placed for {}", idx + 1, symbol);
        Ok(())
    }

    pub fn ephemeral_place_sealed_order(
        ctx: Context<EphemeralAction>,
        commitment: [u8; 32],
    ) -> Result<()> {
        let vault = &mut ctx.accounts.vault;
        require!(
            vault.status == VaultStatus::Active || vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotTrading
        );
        require!(
            vault.is_member(&ctx.accounts.signer.key()),
            SquadVaultError::SignerNotMember
        );
        require!(vault.order_count < MAX_ORDERS as u8, SquadVaultError::OrderbookFull);

        let idx = vault.order_count as usize;
        let mut voters = [Pubkey::default(); MAX_MEMBERS];
        voters[0] = ctx.accounts.signer.key();
        vault.orders[idx] = Order {
            order_id: vault.order_count + 1,
            trader: ctx.accounts.signer.key(),
            symbol: [0u8; 8],
            amount: 0,
            price: 0,
            is_buy: false,
            approvals: 1,
            voter_count: 1,
            voters,
            executed: false,
            is_sealed: true,
            revealed: false,
            commitment,
        };

        vault.order_count += 1;
        msg!("Sealed ephemeral order #{} placed", idx + 1);
        Ok(())
    }

    pub fn ephemeral_reveal_sealed_order(
        ctx: Context<EphemeralAction>,
        order_id: u8,
        symbol: String,
        amount: u64,
        price: u64,
        is_buy: bool,
        salt: [u8; 32],
    ) -> Result<()> {
        require!(
            !symbol.trim().is_empty() && symbol.as_bytes().len() <= 8,
            SquadVaultError::InvalidSymbol
        );
        require!(amount > 0, SquadVaultError::InvalidAmount);
        require!(price > 0, SquadVaultError::InvalidPrice);

        let vault = &mut ctx.accounts.vault;
        require!(
            vault.status == VaultStatus::Active || vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotTrading
        );
        let signer = ctx.accounts.signer.key();
        require!(vault.is_member(&signer), SquadVaultError::SignerNotMember);

        let expected = sealed_order_commitment(&signer, &symbol, amount, price, is_buy, &salt);
        let consensus_needed = consensus_needed(vault.member_count, vault.consensus_threshold);
        let mut found = false;

        let order_count = vault.order_count as usize;
        for order in vault.orders.iter_mut().take(order_count) {
            if order.order_id == order_id {
                found = true;
                require!(order.trader == signer, SquadVaultError::OnlyTraderCanReveal);
                require!(order.is_sealed, SquadVaultError::OrderNotSealed);
                require!(!order.revealed, SquadVaultError::OrderAlreadyRevealed);
                require!(order.commitment == expected, SquadVaultError::InvalidSealedReveal);

                order.symbol = symbol_to_bytes(&symbol);
                order.amount = amount;
                order.price = price;
                order.is_buy = is_buy;
                order.revealed = true;
                order.executed = order.approvals as u32 >= consensus_needed;
                msg!("Sealed order #{} revealed", order_id);
                break;
            }
        }

        require!(found, SquadVaultError::OrderNotFound);
        Ok(())
    }

    pub fn ephemeral_vote_order(ctx: Context<EphemeralAction>, order_id: u8) -> Result<()> {
        let vault = &mut ctx.accounts.vault;
        require!(
            vault.status == VaultStatus::Active || vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotTrading
        );
        let signer = ctx.accounts.signer.key();
        require!(vault.is_member(&signer), SquadVaultError::SignerNotMember);

        let consensus_needed = consensus_needed(vault.member_count, vault.consensus_threshold);
        let mut found = false;

        let order_count = vault.order_count as usize;
        for order in vault.orders.iter_mut().take(order_count) {
            if order.order_id == order_id {
                found = true;
                require!(!order.executed, SquadVaultError::OrderAlreadyExecuted);
                let already_voted = order
                    .voters
                    .iter()
                    .take(order.voter_count as usize)
                    .any(|key| *key == signer);
                require!(!already_voted, SquadVaultError::DuplicateVote);
                order.approvals = order.approvals.saturating_add(1);
                order.voters[order.voter_count as usize] = signer;
                order.voter_count += 1;
                if (!order.is_sealed || order.revealed) && order.approvals as u32 >= consensus_needed {
                    order.executed = true;
                    msg!("Order #{} reached consensus and executed", order_id);
                }
                break;
            }
        }

        require!(found, SquadVaultError::OrderNotFound);
        Ok(())
    }

    pub fn commit_vault(ctx: Context<CommitVault>) -> Result<()> {
        require!(
            ctx.accounts.vault.status == VaultStatus::Active
                || ctx.accounts.vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotDelegated
        );

        ctx.accounts.vault.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit(&[ctx.accounts.vault.to_account_info()])
        .build_and_invoke()?;

        msg!("SquadVault state commit scheduled to Solana L1");
        Ok(())
    }

    pub fn commit_and_undelegate_vault(ctx: Context<CommitVault>) -> Result<()> {
        require!(
            ctx.accounts.vault.status == VaultStatus::Active
                || ctx.accounts.vault.status == VaultStatus::Delegated,
            SquadVaultError::VaultNotDelegated
        );

        ctx.accounts.vault.status = VaultStatus::Settled;
        ctx.accounts.vault.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.vault.to_account_info()])
        .build_and_invoke()?;

        msg!("SquadVault state commit and undelegation scheduled");
        Ok(())
    }
}

#[account]
pub struct SquadVault {
    pub leader: Pubkey,
    pub name: String,
    pub consensus_threshold: u8,
    pub member_count: u8,
    pub members: [Pubkey; MAX_MEMBERS],
    pub total_staked: u64,
    pub status: VaultStatus,
    pub order_count: u8,
    pub orders: [Order; MAX_ORDERS],
    pub bump: u8,
}

impl SquadVault {
    pub const SPACE: usize = 8 + 32 + (4 + MAX_VAULT_NAME_LEN) + 1 + 1
        + (MAX_MEMBERS * 32)
        + 8 + 1 + 1
        + (MAX_ORDERS * Order::SPACE)
        + 1;

    pub fn is_member(&self, signer: &Pubkey) -> bool {
        self.members
            .iter()
            .take(self.member_count as usize)
            .any(|key| key == signer)
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum VaultStatus {
    Active,
    Delegated,
    Settled,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default)]
pub struct Order {
    pub order_id: u8,
    pub trader: Pubkey,
    pub symbol: [u8; 8],
    pub amount: u64,
    pub price: u64,
    pub is_buy: bool,
    pub approvals: u8,
    pub voter_count: u8,
    pub voters: [Pubkey; MAX_MEMBERS],
    pub executed: bool,
    pub is_sealed: bool,
    pub revealed: bool,
    pub commitment: [u8; 32],
}

impl Order {
    pub const SPACE: usize = 1 + 32 + 8 + 8 + 8 + 1 + 1 + 1 + (MAX_MEMBERS * 32) + 1 + 1 + 1 + 32;
}

#[derive(Accounts)]
#[instruction(vault_name: String)]
pub struct InitializeVault<'info> {
    #[account(
        init,
        payer = leader,
        space = SquadVault::SPACE,
        seeds = [b"squad_vault", leader.key().as_ref(), vault_name.as_bytes()],
        bump
    )]
    pub vault: Account<'info, SquadVault>,

    #[account(mut)]
    pub leader: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateVault<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(mut, del)]
    pub vault: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct JoinVault<'info> {
    #[account(mut)]
    pub vault: Account<'info, SquadVault>,

    pub member: Signer<'info>,
}

#[derive(Accounts)]
pub struct EphemeralAction<'info> {
    #[account(mut)]
    pub vault: Account<'info, SquadVault>,

    pub signer: Signer<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct CommitVault<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(mut, has_one = leader)]
    pub vault: Account<'info, SquadVault>,

    pub leader: Signer<'info>,

    /// CHECK: Program id used by the MagicBlock commit macro.
    pub program_id: AccountInfo<'info>,
}

#[error_code]
pub enum SquadVaultError {
    #[msg("Vault name must be 1-32 bytes")]
    InvalidVaultName,
    #[msg("Consensus threshold must be between 1 and 100")]
    InvalidConsensusThreshold,
    #[msg("Symbol must be 1-8 bytes")]
    InvalidSymbol,
    #[msg("Order amount must be greater than zero")]
    InvalidAmount,
    #[msg("Order price must be greater than zero")]
    InvalidPrice,
    #[msg("Vault is not active on L1")]
    VaultNotActive,
    #[msg("Vault does not accept new members in this state")]
    VaultNotJoinable,
    #[msg("This wallet is already a vault member")]
    MemberAlreadyJoined,
    #[msg("Vault member capacity is full")]
    MemberCapacityFull,
    #[msg("This signer is not a vault member")]
    SignerNotMember,
    #[msg("Vault is not open for trading")]
    VaultNotTrading,
    #[msg("Vault is not currently delegated to Ephemeral Rollup")]
    VaultNotDelegated,
    #[msg("Orderbook memory capacity full")]
    OrderbookFull,
    #[msg("Order ID not found in current orderbook")]
    OrderNotFound,
    #[msg("Order has already executed")]
    OrderAlreadyExecuted,
    #[msg("This wallet already voted for the order")]
    DuplicateVote,
    #[msg("Only the sealed order trader can reveal it")]
    OnlyTraderCanReveal,
    #[msg("Order is not sealed")]
    OrderNotSealed,
    #[msg("Order has already been revealed")]
    OrderAlreadyRevealed,
    #[msg("Sealed order reveal does not match commitment")]
    InvalidSealedReveal,
}

fn symbol_to_bytes(symbol: &str) -> [u8; 8] {
    let mut buf = [0u8; 8];
    let bytes = symbol.as_bytes();
    let len = bytes.len().min(8);
    buf[..len].copy_from_slice(&bytes[..len]);
    buf
}

fn consensus_needed(member_count: u8, threshold: u8) -> u32 {
    (member_count as u32 * threshold as u32 + 99) / 100
}

fn sealed_order_commitment(
    trader: &Pubkey,
    symbol: &str,
    amount: u64,
    price: u64,
    is_buy: bool,
    salt: &[u8; 32],
) -> [u8; 32] {
    let amount_bytes = amount.to_le_bytes();
    let price_bytes = price.to_le_bytes();
    let side = [is_buy as u8];
    solana_sha256_hasher::hashv(&[
        b"squad-vault-sealed-order:v1",
        trader.as_ref(),
        symbol.as_bytes(),
        &amount_bytes,
        &price_bytes,
        &side,
        salt,
    ])
    .to_bytes()
}
