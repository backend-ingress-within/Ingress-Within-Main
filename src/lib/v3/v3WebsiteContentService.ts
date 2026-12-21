import { supabase } from '../db';
import { AdminAuditService } from '../admin/adminAuditService';

export interface V3WebsiteModuleDescriptor {
  key: string;
  title: string;
  description: string;
  status: 'active' | 'coming_soon';
}

export const V3_WEBSITE_MODULES: readonly V3WebsiteModuleDescriptor[] = [
  {
    key: 'therapist_profiles',
    title: 'Therapist Profiles',
    description: 'Manage V3 public therapist profiles, photos, specialisations, languages, pricing visibility, featured ordering, and publication.',
    status: 'active',
  },
  {
    key: 'homepage_content',
    title: 'Homepage Content',
    description: 'Manage V3 hero copy, primary & secondary CTAs, and section highlights.',
    status: 'coming_soon',
  },
  {
    key: 'website_sections',
    title: 'Website Sections',
    description: 'Manage Therapy, Self-Help, About Us, and Public FAQ copy blocks.',
    status: 'coming_soon',
  },
  {
    key: 'featured_content',
    title: 'Featured Content',
    description: 'Curate featured therapists, banners, and approved client testimonials.',
    status: 'coming_soon',
  },
  {
    key: 'website_settings',
    title: 'Website Settings',
    description: 'Manage V3 footer copy, SEO metadata, and public announcements.',
    status: 'coming_soon',
  },
];

export interface V3WebsiteContentRecord {
  id: string;
  content_key: string;
  section_group: string;
  title: string;
  draft_payload: Record<string, any>;
  published_payload: Record<string, any> | null;
  version: number;
  status: 'draft' | 'published' | 'unpublished' | 'archived';
  updated_by: string | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Reusable future-ready CMS service for V3 public website sections.
 * Supports draft/publish separation, versioning, and audit logging.
 */
export class V3WebsiteContentService {
  static async listAllContent(): Promise<V3WebsiteContentRecord[]> {
    const { data, error } = await supabase
      .from('v3_website_content')
      .select('*')
      .order('section_group', { ascending: true })
      .order('content_key', { ascending: true });

    if (error) {
      if (error.code === 'PGRST205' || error.code === '42P01') {
        return [];
      }
      throw new Error(`Failed to load V3 website content: ${error.message}`);
    }
    return (data || []) as V3WebsiteContentRecord[];
  }

  static async getPublishedContent<T = Record<string, any>>(contentKey: string): Promise<T | null> {
    const { data, error } = await supabase
      .from('v3_website_content')
      .select('published_payload, status')
      .eq('content_key', contentKey)
      .eq('status', 'published')
      .maybeSingle();

    if (error || !data) return null;
    return (data.published_payload as T) || null;
  }

  static async saveDraft(params: {
    contentKey: string;
    sectionGroup: string;
    title: string;
    payload: Record<string, any>;
    adminId: string;
    actorType?: string;
  }): Promise<V3WebsiteContentRecord> {
    const { contentKey, sectionGroup, title, payload, adminId, actorType = 'admin_user' } = params;
    const now = new Date().toISOString();

    const { data: existing } = await supabase
      .from('v3_website_content')
      .select('id, version, status')
      .eq('content_key', contentKey)
      .maybeSingle();

    const nextVersion = existing ? (existing.version || 1) + 1 : 1;

    const { data, error } = await supabase
      .from('v3_website_content')
      .upsert(
        {
          content_key: contentKey,
          section_group: sectionGroup,
          title,
          draft_payload: payload,
          version: nextVersion,
          status: existing?.status || 'draft',
          updated_by: adminId,
          updated_at: now,
        },
        { onConflict: 'content_key' }
      )
      .select('*')
      .single();

    if (error) {
      throw new Error(`Failed to save website content draft: ${error.message}`);
    }

    await AdminAuditService.logAction({
      actorId: adminId,
      actorType,
      action: 'v3_website_content_draft_saved',
      entityType: 'v3_website_content',
      entityId: contentKey,
      metadata: { sectionGroup, version: nextVersion },
    });

    return data as V3WebsiteContentRecord;
  }

  static async publishContent(params: {
    contentKey: string;
    adminId: string;
    actorType?: string;
  }): Promise<V3WebsiteContentRecord> {
    const { contentKey, adminId, actorType = 'admin_user' } = params;
    const { data: existing, error: fetchErr } = await supabase
      .from('v3_website_content')
      .select('*')
      .eq('content_key', contentKey)
      .maybeSingle();

    if (fetchErr || !existing) {
      throw new Error(`Website content "${contentKey}" not found.`);
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('v3_website_content')
      .update({
        published_payload: existing.draft_payload,
        status: 'published',
        published_by: adminId,
        published_at: now,
        updated_by: adminId,
        updated_at: now,
      })
      .eq('content_key', contentKey)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Failed to publish website content: ${error.message}`);
    }

    await AdminAuditService.logAction({
      actorId: adminId,
      actorType,
      action: 'v3_website_content_published',
      entityType: 'v3_website_content',
      entityId: contentKey,
      metadata: { version: existing.version },
    });

    return data as V3WebsiteContentRecord;
  }
}
