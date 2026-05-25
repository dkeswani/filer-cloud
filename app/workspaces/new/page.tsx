'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireSession } from '@/lib/auth/session';
import { createServiceClient } from '@/lib/supabase/server';

const CreateWorkspaceSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens only'),
  github_org: z.string().max(100).optional(),
});

async function createWorkspace(formData: FormData) {
  'use server';

  const session = await requireSession();
  const service = createServiceClient();

  const raw = {
    name: formData.get('name') as string,
    slug: formData.get('slug') as string,
    github_org: (formData.get('github_org') as string) || undefined,
  };

  const parsed = CreateWorkspaceSchema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(', ');
    redirect(`/workspaces/new?error=${encodeURIComponent(message)}`);
  }

  const { name, slug, github_org } = parsed.data;

  const { data: existing } = await service
    .from('workspaces')
    .select('id')
    .eq('slug', slug)
    .single();

  if (existing) {
    redirect(`/workspaces/new?error=${encodeURIComponent('That slug is already taken')}`);
  }

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  const { data: workspace, error: wsError } = await service
    .from('workspaces')
    .insert({
      slug,
      name,
      github_org: github_org ?? null,
      plan: 'trial',
      trial_ends_at: trialEndsAt.toISOString(),
      created_by: session.user.id,
    })
    .select('id')
    .single();

  if (wsError || !workspace) {
    redirect(`/workspaces/new?error=${encodeURIComponent('Failed to create workspace')}`);
  }

  const { error: memberError } = await service.from('workspace_members').insert({
    workspace_id: workspace.id,
    user_id: session.user.id,
    role: 'owner',
  });

  if (memberError) {
    // Workspace was created but membership failed — clean up and report
    await service.from('workspaces').delete().eq('id', workspace.id);
    redirect(`/workspaces/new?error=${encodeURIComponent('Failed to initialise workspace')}`);
  }

  redirect(`/workspaces/${slug}`);
}

export default async function NewWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main>
      <h1>New workspace</h1>
      {error && <p role="alert">{decodeURIComponent(error)}</p>}
      <form action={createWorkspace}>
        <div>
          <label htmlFor="name">Name</label>
          <input id="name" name="name" type="text" required minLength={2} maxLength={80} />
        </div>
        <div>
          <label htmlFor="slug">Slug</label>
          <input
            id="slug"
            name="slug"
            type="text"
            required
            minLength={3}
            maxLength={50}
            pattern="[a-z0-9-]+"
            placeholder="my-workspace"
          />
        </div>
        <div>
          <label htmlFor="github_org">GitHub org (optional)</label>
          <input id="github_org" name="github_org" type="text" maxLength={100} />
        </div>
        <button type="submit">Create workspace</button>
      </form>
    </main>
  );
}
