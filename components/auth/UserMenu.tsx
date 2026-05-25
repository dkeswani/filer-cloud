import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function UserMenu() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const meta = user.user_metadata;

  async function signOut() {
    'use server';
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect('/');
  }

  return (
    <div>
      {meta.avatar_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={meta.avatar_url as string}
          alt={meta.user_name as string}
          width={32}
          height={32}
        />
      )}
      <span>{meta.user_name as string}</span>
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </div>
  );
}
