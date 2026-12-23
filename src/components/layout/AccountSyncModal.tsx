import { useState } from 'react';
import { Check, Database, KeyRound, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import { useAppState } from '@/src/contexts/AppStateContext';
import { getSupabaseClient, isSupabaseConfigured } from '@/src/lib/supabase';

export function AccountSyncModal() {
  const {
    isAccountModalOpen,
    setAccountModalOpen,
    supabaseUser,
    signOutSupabase,
    watchlistSlugs,
  } = useAppState();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !email.trim()) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success('Sign-in link sent to your email.');
        setEmail('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isAccountModalOpen} onOpenChange={setAccountModalOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4 text-muted-foreground" />
            Supabase Account &amp; Cloud Sync
          </DialogTitle>
          <DialogDescription>
            {isSupabaseConfigured
              ? 'Sign in with your Supabase account to sync watchlists across devices.'
              : 'Currently running on local storage and illustrative demo data.'}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {isSupabaseConfigured ? (
            supabaseUser ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-secondary/40 p-4 text-sm">
                  <div className="text-xs text-muted-foreground">Signed in as</div>
                  <div className="mt-0.5 font-medium text-foreground">{supabaseUser.email}</div>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    Synced {watchlistSlugs.length} watchlisted IPOs
                  </div>
                </div>
                <Button variant="outline" className="w-full" onClick={() => void signOutSupabase()}>
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </div>
            ) : (
              <form onSubmit={handleMagicLink} className="space-y-3">
                <div>
                  <label htmlFor="supabase-email" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Email address
                  </label>
                  <input
                    id="supabase-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <Button type="submit" disabled={isSubmitting} className="w-full">
                  <KeyRound className="h-4 w-4" />
                  {isSubmitting ? 'Sending link…' : 'Send sign-in link'}
                </Button>
              </form>
            )
          ) : (
            <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
              <div className="rounded-lg border border-border bg-secondary/40 p-3.5">
                <p className="font-medium text-foreground">Phase 1 runs locally with zero login</p>
                <p className="mt-1">
                  Your watchlist ({watchlistSlugs.length} saved) is stored safely in this browser via <code className="font-mono text-[11px] text-foreground">localStorage</code>.
                </p>
              </div>
              <div className="space-y-1.5 rounded-lg border border-border p-3.5">
                <p className="font-medium text-foreground">Connect your Supabase project later</p>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>Run the included <code className="font-mono text-[11px] text-foreground">supabase/schema.sql</code> blueprint in your Supabase SQL Editor.</li>
                  <li>Set <code className="font-mono text-[11px] text-foreground">VITE_SUPABASE_URL</code> and <code className="font-mono text-[11px] text-foreground">VITE_SUPABASE_ANON_KEY</code> in your environment.</li>
                  <li>Reload to activate live PostgreSQL feeds and magic-link account sync.</li>
                </ol>
              </div>
              <Button variant="secondary" className="w-full" onClick={() => setAccountModalOpen(false)}>
                Continue in local mode
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
