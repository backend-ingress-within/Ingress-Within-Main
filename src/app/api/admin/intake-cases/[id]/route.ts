import { NextRequest, NextResponse } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireCareTeamAdmin(request);
    const { id } = await params;

    const detail = await CallAssistedIntakeService.getCaseDetail(id, {
      adminId: admin.adminId,
      email: admin.email,
    });
    if (!detail) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Intake case not found.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, ...detail });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTAKE_READ_FAILED', message: err.message || 'Unable to load intake case.' } },
      { status: err.status || 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireCareTeamAdmin(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const updated = await CallAssistedIntakeService.saveCaseProgress(
      id,
      {
        status: body.status,
        stepName: body.stepName,
        step: body.step,
        consent: body.consent,
        answers: body.answers,
        validateCurrentStep: body.validateCurrentStep || null,
      },
      { adminId: admin.adminId, email: admin.email }
    );

    return NextResponse.json({ success: true, caseRecord: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTAKE_SAVE_FAILED', message: err.message || 'Unable to save intake progress.' } },
      { status: err.status || 400 }
    );
  }
}
