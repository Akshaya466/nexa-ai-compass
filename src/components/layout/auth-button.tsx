import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function AuthButton({ showEmail = true }: { showEmail?: boolean }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setEmail(data.session?.user.email ?? null);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setEmail(session?.user.email ?? null);
      setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!ready) return <span className="ml-auto" />;

  if (!email) {
    return (
      <Button asChild size="sm" className="ml-auto shrink-0">
        <Link to="/auth">Sign in</Link>
      </Button>
    );
  }

  return (
    <div className="ml-auto flex shrink-0 items-center gap-3">
      {showEmail && (
        <span className="hidden max-w-[200px] truncate text-xs text-muted-foreground sm:block">
          {email}
        </span>
      )}
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          await supabase.auth.signOut();
          queryClient.clear();
        }}
      >
        Sign out
      </Button>
    </div>
  );
}
