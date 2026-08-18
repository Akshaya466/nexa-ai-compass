CREATE TYPE public.course_status AS ENUM ('Not Started', 'In Progress', 'Completed');

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS url text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS status public.course_status NOT NULL DEFAULT 'Not Started',
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS notes text;

UPDATE public.courses SET status = CASE WHEN progress >= 100 THEN 'Completed'::public.course_status WHEN progress > 0 THEN 'In Progress'::public.course_status ELSE 'Not Started'::public.course_status END;