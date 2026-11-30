import { NextRequest, NextResponse } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../../../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireCareTeamAdmin(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    if (body.decision !== 'cleared' && body.decision !== 'escalated') {
      return NextResponse.json(
        { error: { code: 'INVALID_DECISION', message: 'Decision must be cleared or escalated.' } },
        { status: 400 }
      );
    }

    const updated = await CallAssistedIntakeService.recordSafetyClearance(
      id,
      { decision: body.decision, note: body.note || '' },
      { adminId: admin.adminId, email: admin.email }
    );

    return NextResponse.json({ success: true, caseRecord: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'CLEARANCE_FAILED', message: err.message || 'Unable to record safety clearance.' } },
      { status: err.status || 400 }
    );
  }
}
