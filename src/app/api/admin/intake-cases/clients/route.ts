import { NextRequest, NextResponse } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireCareTeamAdmin(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || '';
    const clients = await CallAssistedIntakeService.searchExistingClients(q);
    return NextResponse.json({ success: true, clients });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'CLIENT_SEARCH_FAILED', message: err.message || 'Unable to search clients.' } },
      { status: err.status || 500 }
    );
  }
}
