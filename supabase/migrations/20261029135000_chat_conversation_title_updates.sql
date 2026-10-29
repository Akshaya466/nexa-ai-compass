ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

GRANT UPDATE (title) ON public.chat_conversations TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'chat_conversations'
      AND policyname = 'Users update own chat conversation titles'
  ) THEN
    CREATE POLICY "Users update own chat conversation titles"
      ON public.chat_conversations
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END;
$$;
