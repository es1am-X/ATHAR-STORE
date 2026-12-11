-- ============ نظام الدعم الفني (شغّله في Supabase > SQL Editor بعد athar-schema.sql) ============
-- الزائر لا يصل للجداول مباشرة: يتعامل فقط عبر 3 دوال آمنة، ولا يرى إلا محادثته (برمز سري لا يُخمَّن).
-- المدير (is_admin) يقرأ ويرد على كل المحادثات من لوحة التحكم (برنامج ATHAR BUSINESS).
create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  access_code text not null default replace(gen_random_uuid()::text, '-', ''),
  customer_name text not null check (char_length(customer_name) between 1 and 80),
  contact text not null check (char_length(contact) between 3 and 120),
  subject text not null default '' check (char_length(subject) <= 120),
  status text not null default 'open' check (status in ('open','answered','closed')),
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  sender text not null check (sender in ('customer','admin')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists ix_support_msg on support_messages(ticket_id, created_at);
create index if not exists ix_support_tk on support_tickets(status, updated_at desc);
alter table support_tickets enable row level security;
alter table support_messages enable row level security;
drop policy if exists "admin all tickets" on support_tickets;
drop policy if exists "admin all messages" on support_messages;
create policy "admin all tickets" on support_tickets for all using (is_admin()) with check (is_admin());
create policy "admin all messages" on support_messages for all using (is_admin()) with check (is_admin());

create or replace function support_create(p_name text, p_contact text, p_subject text, p_body text)
returns json language plpgsql security definer set search_path = public as $$
declare t support_tickets;
begin
  if length(trim(coalesce(p_body,''))) = 0 or length(p_body) > 2000 then raise exception 'invalid message'; end if;
  if (select count(*) from support_tickets where created_at > now() - interval '10 minutes') > 30 then raise exception 'busy'; end if;
  insert into support_tickets(customer_name, contact, subject, user_id)
    values (left(trim(p_name),80), left(trim(p_contact),120), left(trim(coalesce(p_subject,'')),120), auth.uid()) returning * into t;
  insert into support_messages(ticket_id, sender, body) values (t.id, 'customer', trim(p_body));
  return json_build_object('ticket_id', t.id, 'code', t.access_code);
end $$;

create or replace function support_thread(p_ticket uuid, p_code text)
returns json language sql security definer set search_path = public as $$
  select json_build_object('status', t.status, 'messages',
    (select coalesce(json_agg(json_build_object('sender', m.sender, 'body', m.body, 'created_at', m.created_at) order by m.created_at), '[]'::json)
     from support_messages m where m.ticket_id = t.id))
  from support_tickets t where t.id = p_ticket and t.access_code = p_code
$$;

create or replace function support_reply(p_ticket uuid, p_code text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(trim(coalesce(p_body,''))) = 0 or length(p_body) > 2000 then raise exception 'invalid message'; end if;
  update support_tickets set status = 'open', updated_at = now()
    where id = p_ticket and access_code = p_code and status <> 'closed';
  if not found then raise exception 'ticket not found or closed'; end if;
  insert into support_messages(ticket_id, sender, body) values (p_ticket, 'customer', trim(p_body));
end $$;

revoke all on function support_create(text,text,text,text), support_thread(uuid,text), support_reply(uuid,text,text) from public;
grant execute on function support_create(text,text,text,text), support_thread(uuid,text), support_reply(uuid,text,text) to anon, authenticated;
