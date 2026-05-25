import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session;
}

export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) return null;
  return user;
}

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect('/signin');
  return session;
}
