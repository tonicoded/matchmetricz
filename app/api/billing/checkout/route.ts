import { billingConnected, isPlanId } from '@/lib/billing/plans';
import { fail } from '@/lib/api';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request body');
  }
  const plan = (body as { plan?: unknown })?.plan;
  if (!isPlanId(plan)) return fail('Select a valid plan');

  if (!billingConnected()) {
    // Honest 503 rather than a fake success: nothing is charged, nothing is
    // promised. Wire STRIPE_SECRET_KEY and the price ids to turn this on.
    return NextResponse.json(
      {
        error: 'Checkout is not connected yet.',
        code: 'BILLING_NOT_CONNECTED',
        plan,
      },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }

  // Intentionally unreachable until a Stripe client is added here.
  return fail('Checkout is not implemented.', 501);
}
