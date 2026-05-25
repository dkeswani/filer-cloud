import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error || !code) {
    return NextResponse.redirect(`${origin}/signin?error=oauth_error`);
  }

  const supabase = await createClient();
  const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError || !data.session) {
    return NextResponse.redirect(`${origin}/signin?error=session_error`);
  }

  const { user } = data.session;
  const meta = user.user_metadata;
  const githubUsername = (meta.user_name || meta.preferred_username) as string | undefined;

  if (!githubUsername) {
    return NextResponse.redirect(`${origin}/signin?error=no_github_username`);
  }

  const service = createServiceClient();

  const { data: existing } = await service.from('users').select('id').eq('id', user.id).single();

  if (!existing) {
    const { error: insertError } = await service.from('users').insert({
      id: user.id,
      github_username: githubUsername,
      github_id: Number(meta.provider_id ?? meta.sub ?? 0),
      email: user.email ?? '',
      display_name: (meta.full_name || meta.name) ?? null,
      avatar_url: meta.avatar_url ?? null,
    });

    if (insertError) {
      console.error('[auth/callback] insert failed:', insertError.message);
      return NextResponse.redirect(`${origin}/signin?error=db_error`);
    }
  } else {
    const { error: updateError } = await service
      .from('users')
      .update({
        display_name: (meta.full_name || meta.name) ?? null,
        avatar_url: meta.avatar_url ?? null,
      })
      .eq('id', user.id);

    if (updateError) {
      // Non-fatal: profile update failure does not block sign-in
      console.error('[auth/callback] profile update failed:', updateError.message);
    }
  }

  return NextResponse.redirect(`${origin}/workspaces`);
}
