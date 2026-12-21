import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../lib/auth/adminAuthHelper';
import {
  V3WebsiteContentService,
  V3_WEBSITE_MODULES,
} from '../../../../../lib/v3/v3WebsiteContentService';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);
    const items = await V3WebsiteContentService.listAllContent();
    return NextResponse.json({
      success: true,
      modules: V3_WEBSITE_MODULES,
      items,
    });
  } catch (error: any) {
    const status =
      error?.status === 401 || error?.status === 403 || error?.code === 'ADMIN_UNAUTHORIZED'
        ? error.status || 403
        : 500;
    return NextResponse.json(
      { success: false, error: { code: status === 500 ? 'ERROR' : 'UNAUTHORIZED', message: error?.message || 'Failed to load content.' } },
      { status }
    );
  }
}
