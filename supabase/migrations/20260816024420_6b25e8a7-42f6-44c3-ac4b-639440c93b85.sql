ALTER TABLE public.projects RENAME COLUMN summary TO description;
ALTER TABLE public.projects RENAME COLUMN stack TO tech_stack;
ALTER TABLE public.projects RENAME COLUMN repo_url TO github_url;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS live_url text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS figma_url text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS notes text;