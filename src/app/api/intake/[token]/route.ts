import { NextRequest, NextResponse } from 'next/server';
import { CallAssistedIntakeService } from '../../../../lib/intake/callAssistedIntakeService';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const clientCase = await CallAssistedIntakeService.getCaseForClientToken(token);
    if (!clientCase) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'This intake link is invalid or has expired.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, caseRecord: clientCase });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: 'INTAKE_LOAD_FAILED', message: err.message || 'Unable to load intake form.' } },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const body = await request.json().catch(() => ({}));
    const updated = await CallAssistedIntakeService.saveClientTokenProgress(token, {
      status: body.status,
      stepName: body.stepName,
      step: body.step,
      consent: body.consent,
      answers: body.answers,
    });
    return NextResponse.json({ success: true, caseRecord: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTAKE_SAVE_FAILED', message: err.message || 'Unable to save progress.' } },
      { status: err.status || 400 }
    );
  }
}
