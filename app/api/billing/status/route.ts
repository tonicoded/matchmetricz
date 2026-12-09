import { billingConnected } from '@/lib/billing/plans';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  // No accounts in v1, so everything is unlocked. The shape matches what a
  // real implementation returns, so the client never has to change.
  return NextResponse.json(
    { enabled: billingConnected(), authenticated: false, access: true, plan: 'free' },
    { headers: { 'cache-control': 'no-store' } },
  );
}
