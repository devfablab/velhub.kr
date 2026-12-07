import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { getPolicySlug } from '@/lib/service/policy';

type RouteContext = { params: Promise<{ policyName: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { policyName } = await context.params;
    const slug = getPolicySlug(policyName);

    if (!slug) {
      return NextResponse.json({ error: '찾을 수 없는 글입니다.' }, { status: 404 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const postResult = await supabaseAdmin
      .from('posts')
      .select('subject, content_html, content_markdown, board_id')
      .eq('slug', slug)
      .eq('published_status', 'published')
      .eq('is_closed', false)
      .maybeSingle();

    if (postResult.error || !postResult.data) {
      return NextResponse.json({ error: '글을 불러오지 못했습니다.' }, { status: 404 });
    }

    const boardResult = await supabaseAdmin
      .from('boards')
      .select('markdown_status, board_type')
      .eq('id', postResult.data.board_id)
      .maybeSingle();

    return NextResponse.json({
      subject: postResult.data.subject,
      contentHtml: postResult.data.content_html,
      contentMarkdown: postResult.data.content_markdown,
      markdownStatus: boardResult.data?.markdown_status ?? null,
      isBlogBoard: boardResult.data?.board_type === 'blog',
    });
  } catch {
    return NextResponse.json({ error: '글을 불러오지 못했습니다.' }, { status: 500 });
  }
}
