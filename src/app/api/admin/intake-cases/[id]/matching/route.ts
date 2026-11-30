import { NextRequest, NextResponse } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../../../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireCareTeamAdmin(request);
    const { id } = await params;
    const result = await CallAssistedIntakeService.getMatchingSuggestions(id);
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'MATCH_SUGGESTIONS_FAILED', message: err.message || 'Unable to generate matching suggestions.' } },
      { status: err.status || 400 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireCareTeamAdmin(request);
    const { id } = await params;
    const handoff = await CallAssistedIntakeService.forwardToManualMatching(id, {
      adminId: admin.adminId,
      email: admin.email,
    });
    return NextResponse.json({ success: true, ...handoff });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'MATCH_FORWARD_FAILED', message: err.message || 'Unable to proceed to manual matching.' } },
      { status: err.status || 400 }
    );
  }
}
