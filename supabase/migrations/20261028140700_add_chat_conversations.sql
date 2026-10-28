CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New chat',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_conversations_id_user_id_unique UNIQUE (id, user_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.chat_conversations'::regclass
      AND conname = 'chat_conversations_id_user_id_unique'
  ) THEN
    ALTER TABLE public.chat_conversations
      ADD CONSTRAINT chat_conversations_id_user_id_unique UNIQUE (id, user_id);
  END IF;
END;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_conversations TO authenticated;
GRANT ALL ON public.chat_conversations TO service_role;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own chat conversations select" ON public.chat_conversations;
DROP POLICY IF EXISTS "Users manage own chat conversations insert" ON public.chat_conversations;
DROP POLICY IF EXISTS "Users manage own chat conversations update" ON public.chat_conversations;
DROP POLICY IF EXISTS "Users manage own chat conversations delete" ON public.chat_conversations;

CREATE POLICY "Users manage own chat conversations select" ON public.chat_conversations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users manage own chat conversations insert" ON public.chat_conversations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own chat conversations update" ON public.chat_conversations
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own chat conversations delete" ON public.chat_conversations
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS conversation_id uuid;

WITH legacy_conversations AS (
  INSERT INTO public.chat_conversations (user_id, title, created_at, updated_at)
  SELECT
    messages.user_id,
    COALESCE(
      (
        SELECT NULLIF(
          left(regexp_replace(btrim(first_message.content), '\s+', ' ', 'g'), 72),
          ''
        )
        FROM public.chat_messages AS first_message
        WHERE first_message.user_id = messages.user_id
          AND first_message.role = 'user'
          AND first_message.conversation_id IS NULL
        ORDER BY first_message.created_at, first_message.id
        LIMIT 1
      ),
      'Previous chat'
    ),
    min(messages.created_at),
    max(messages.created_at)
  FROM public.chat_messages AS messages
  WHERE messages.conversation_id IS NULL
  GROUP BY messages.user_id
  RETURNING id, user_id
)
UPDATE public.chat_messages AS messages
SET conversation_id = legacy_conversations.id
FROM legacy_conversations
WHERE messages.user_id = legacy_conversations.user_id
  AND messages.conversation_id IS NULL;

ALTER TABLE public.chat_messages
  ALTER COLUMN conversation_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.chat_messages'::regclass
      AND conname = 'chat_messages_conversation_owner_fkey'
  ) THEN
    ALTER TABLE public.chat_messages
      ADD CONSTRAINT chat_messages_conversation_owner_fkey
      FOREIGN KEY (conversation_id, user_id)
      REFERENCES public.chat_conversations (id, user_id)
      ON DELETE CASCADE;
  END IF;
END;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own chat messages select" ON public.chat_messages;
DROP POLICY IF EXISTS "Users manage own chat messages insert" ON public.chat_messages;
DROP POLICY IF EXISTS "Users manage own chat messages update" ON public.chat_messages;
DROP POLICY IF EXISTS "Users manage own chat messages delete" ON public.chat_messages;

CREATE POLICY "Users manage own chat messages select" ON public.chat_messages
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users manage own chat messages insert" ON public.chat_messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own chat messages update" ON public.chat_messages
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own chat messages delete" ON public.chat_messages
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS chat_conversations_user_updated_idx
  ON public.chat_conversations (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS chat_messages_user_created_idx
  ON public.chat_messages (user_id, created_at);
CREATE INDEX IF NOT EXISTS chat_messages_conversation_created_idx
  ON public.chat_messages (conversation_id, created_at, id);

NOTIFY pgrst, 'reload schema';
