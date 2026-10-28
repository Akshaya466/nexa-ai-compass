CREATE TABLE public.chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New chat',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_conversations_id_user_id_unique UNIQUE (id, user_id)
);
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_conversations TO authenticated;
--> statement-breakpoint
GRANT ALL ON public.chat_conversations TO service_role;
--> statement-breakpoint

ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY "Users manage own chat conversations select" ON public.chat_conversations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
--> statement-breakpoint
CREATE POLICY "Users manage own chat conversations insert" ON public.chat_conversations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
--> statement-breakpoint
CREATE POLICY "Users manage own chat conversations update" ON public.chat_conversations
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
--> statement-breakpoint
CREATE POLICY "Users manage own chat conversations delete" ON public.chat_conversations
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
--> statement-breakpoint

ALTER TABLE public.chat_messages
  ADD COLUMN conversation_id uuid;
--> statement-breakpoint

WITH migrated_conversations AS (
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
        ORDER BY first_message.created_at, first_message.id
        LIMIT 1
      ),
      'Previous chat'
    ),
    min(messages.created_at),
    max(messages.created_at)
  FROM public.chat_messages AS messages
  GROUP BY messages.user_id
  RETURNING id, user_id
)
UPDATE public.chat_messages AS messages
SET conversation_id = migrated_conversations.id
FROM migrated_conversations
WHERE messages.user_id = migrated_conversations.user_id;
--> statement-breakpoint

ALTER TABLE public.chat_messages
  ALTER COLUMN conversation_id SET NOT NULL,
  ADD CONSTRAINT chat_messages_conversation_owner_fkey
    FOREIGN KEY (conversation_id, user_id)
    REFERENCES public.chat_conversations (id, user_id)
    ON DELETE CASCADE;
--> statement-breakpoint

CREATE INDEX chat_conversations_user_updated_idx
  ON public.chat_conversations (user_id, updated_at DESC);
--> statement-breakpoint

CREATE INDEX chat_messages_conversation_created_idx
  ON public.chat_messages (conversation_id, created_at, id);
