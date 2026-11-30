import { NextRequest, NextResponse } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireCareTeamAdmin(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const tier = searchParams.get('tier') || 'all';
    const clearance = searchParams.get('clearance') || 'all';

    const cases = await CallAssistedIntakeService.listCases({ status, tier, clearance });
    return NextResponse.json({ success: true, cases });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTAKE_LIST_FAILED', message: err.message || 'Unable to load intake cases.' } },
      { status: err.status || 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireCareTeamAdmin(request);
    const body = await request.json().catch(() => ({}));

    const created = await CallAssistedIntakeService.createCase(
      {
        clientUserId: body.clientUserId || null,
        prospectiveName: body.prospectiveName || null,
        prospectiveEmail: body.prospectiveEmail || null,
        prospectivePhone: body.prospectivePhone || null,
      },
      { adminId: admin.adminId, email: admin.email }
    );

    return NextResponse.json({ success: true, caseRecord: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTAKE_CREATE_FAILED', message: err.message || 'Unable to create intake case.' } },
      { status: err.status || 400 }
    );
  }
}
