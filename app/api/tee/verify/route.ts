import { NextResponse } from 'next/server';
import { verifyTeeIntegrity } from '@magicblock-labs/ephemeral-rollups-sdk';

const TEE_RPC_BASE = 'https://devnet-tee.magicblock.app';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { token?: string };
    const token = body.token || process.env.MAGICBLOCK_TEE_AUTH_TOKEN;
    if (!token) {
      return NextResponse.json(
        {
          protected: false,
          error: 'Missing MagicBlock Private ER auth token',
        },
        { status: 401 }
      );
    }

    await verifyTeeIntegrity(TEE_RPC_BASE);
    return NextResponse.json({
      protected: true,
      rpcUrl: TEE_RPC_BASE,
      verifiedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        protected: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 502 }
    );
  }
}
