import { redirect } from 'next/navigation';
import SignInButton from '@/components/auth/SignInButton';
import { getSession } from '@/lib/auth/session';

const ERROR_MESSAGES: Record<string, string> = {
  oauth_error: 'GitHub sign-in was cancelled or failed. Please try again.',
  session_error: 'Could not establish a session. Please try again.',
  no_github_username: 'Your GitHub account did not return a username. Please contact support.',
  db_error: 'A server error occurred. Please try again in a moment.',
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (session) redirect('/workspaces');

  const { error } = await searchParams;
  const errorMessage = error ? (ERROR_MESSAGES[error] ?? 'An unexpected error occurred.') : null;

  return (
    <main>
      <h1>Sign in to Filer Cloud</h1>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      <SignInButton />
    </main>
  );
}
