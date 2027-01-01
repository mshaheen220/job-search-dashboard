-- Job Search Dashboard: database setup.
-- Paste into the Supabase SQL Editor and run. Safe to run more than once.
--
-- Every table is keyed by user_id, and row level security limits each signed-in
-- user to their own rows. The browser key is public, so these rules are what
-- keep the data private.

create table if not exists public.jobs (
    user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
    id               text not null,
    company          text not null,
    role             text not null,
    status           text not null,
    priority         text not null,
    progression      text,
    close_reason     text,
    date_applied     date,
    follow_up        date,
    url              text,
    resume_url       text,
    cover_letter_url text,
    salary           text,
    location         text,
    contact          text,
    notes            text,
    fit_level        smallint check (fit_level between 1 and 3),
    categories       text[] not null default '{}',
    interviews       jsonb not null default '[]',
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now(),
    primary key (user_id, id)
);

create table if not exists public.companies (
    user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
    name       text not null,
    url        text,
    categories text[] not null default '{}',
    fit_level  smallint check (fit_level between 1 and 3),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (user_id, name)
);

-- One row per user.
create table if not exists public.user_settings (
    user_id            uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    custom_categories  jsonb not null default '{}',
    deleted_categories jsonb not null default '[]',
    category_colors    jsonb not null default '{}',
    blocked_companies  jsonb not null default '[]',
    last_backup        timestamptz,
    created_at         timestamptz not null default now(),
    updated_at         timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

do $$
declare t text;
begin
    foreach t in array array['jobs', 'companies', 'user_settings'] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from anon, authenticated', t);
        execute format('grant select, insert, update, delete on public.%I to authenticated', t);

        execute format('drop policy if exists "Users manage their own rows" on public.%I', t);
        execute format(
            'create policy "Users manage their own rows" on public.%I for all to authenticated '
            'using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);

        execute format('drop trigger if exists set_updated_at on public.%I', t);
        execute format(
            'create trigger set_updated_at before update on public.%I '
            'for each row execute function public.set_updated_at()', t);
    end loop;
end;
$$;
