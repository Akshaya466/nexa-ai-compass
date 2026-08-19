CREATE TYPE public.task_priority AS ENUM ('Low','Medium','High');

ALTER TABLE public.routine_tasks RENAME COLUMN title TO task_name;
ALTER TABLE public.routine_tasks
  ADD COLUMN task_date date NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN start_time time,
  ADD COLUMN end_time time,
  ADD COLUMN category text,
  ADD COLUMN priority public.task_priority NOT NULL DEFAULT 'Medium',
  ADD COLUMN actual_start_time timestamptz,
  ADD COLUMN actual_end_time timestamptz;

CREATE INDEX IF NOT EXISTS routine_tasks_user_date_idx ON public.routine_tasks (user_id, task_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.routine_tasks TO authenticated;
GRANT ALL ON public.routine_tasks TO service_role;