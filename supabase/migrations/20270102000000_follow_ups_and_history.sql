-- Follow-up dates and status history for applications.
-- Only adds columns: existing data is unchanged. Safe to run more than once.
alter table public.jobs
    add column if not exists next_follow_up date,
    add column if not exists status_history jsonb not null default '[]';
