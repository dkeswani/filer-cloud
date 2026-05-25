'use client';

import { createClient } from '@/lib/supabase/client';

export default function SignInButton() {
  const handleSignIn = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback`,
      },
    });
  };

  return <button onClick={handleSignIn}>Sign in with GitHub</button>;
}
