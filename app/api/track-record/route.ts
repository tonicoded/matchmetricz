/** Model accuracy, recomputed by walk-forward replay. Never hand-written. */

import { trackRecord } from '@/lib/model/track-record';
import { intParam, ok } from '@/lib/api';

export const revalidate = 21_600;
export const maxDuration = 60;

export async function GET(request: Request) {
  const windowDays = intParam(new URL(request.url).searchParams, 'window', 180, 30, 540);
  return ok(await trackRecord(windowDays), 21_600);
}
