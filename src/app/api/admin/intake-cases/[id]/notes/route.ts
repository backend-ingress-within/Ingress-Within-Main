import { NextRequest, NextResponse } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../../../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireCareTeamAdmin(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const notes = await CallAssistedIntakeService.saveCallNotes(
      id,
      {
        callDate: body.callDate || null,
        finalLevel: body.finalLevel || null,
        levelNote: body.levelNote || null,
        remarks: body.remarks || null,
      },
      { adminId: admin.adminId, email: admin.email }
    );

    return NextResponse.json({ success: true, notes });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'NOTES_SAVE_FAILED', message: err.message || 'Unable to save call notes.' } },
      { status: err.status || 400 }
    );
  }
}
