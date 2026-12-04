begin;
create table if not exists public.game_rooms(pin text primary key, rev integer not null default 0, body jsonb not null, created_at timestamptz default now());
alter table public.game_rooms enable row level security;
revoke all on public.game_rooms from public, anon, authenticated;
grant all on public.game_rooms to service_role;
create table if not exists public.game_ticks(pin text primary key references public.game_rooms on delete cascade, rev integer not null);
alter table public.game_ticks enable row level security;
revoke all on public.game_ticks from public, anon, authenticated;
grant select on public.game_ticks to anon, authenticated;
drop policy if exists read_ticks on public.game_ticks;
create policy read_ticks on public.game_ticks for select using (true);
create or replace function public.game_tick() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.game_ticks values(new.pin,new.rev) on conflict(pin) do update set rev=excluded.rev; return new; end $$;
drop trigger if exists room_changed on public.game_rooms;
create trigger room_changed after insert or update on public.game_rooms for each row execute function public.game_tick();
do $$ begin if not exists(select from pg_publication_tables where pubname='supabase_realtime' and tablename='game_ticks') then alter publication supabase_realtime add table public.game_ticks; end if; end $$;
commit;