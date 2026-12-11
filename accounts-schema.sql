-- ============ حسابات الزبائن + سجل النشاط + إدارة الحسابات (شغّله بعد athar-schema.sql و support-schema.sql) ============
alter table profiles add column if not exists blocked boolean not null default false;

-- الزبون يعدّل اسمه وهاتفه فقط؛ الدور والحظر لا يتغيران إلا عبر دوال المدير (حماية من رفع الصلاحيات)
revoke update on profiles from anon, authenticated;
grant update (full_name, phone) on profiles to authenticated;

create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  actor uuid, actor_email text,
  action text not null, entity text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ix_audit_date on audit_logs(created_at desc);
alter table audit_logs enable row level security;
drop policy if exists "admin read audit" on audit_logs;
create policy "admin read audit" on audit_logs for select using (is_admin());   -- لا توجد سياسة إدخال: الكتابة عبر الدوال فقط

create or replace function log_signup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs(actor, actor_email, action, entity, details)
    values (new.id, new.email, 'signup', 'user', jsonb_build_object('name', new.raw_user_meta_data->>'full_name'));
  return new;
end $$;
drop trigger if exists on_signup_log on auth.users;
create trigger on_signup_log after insert on auth.users for each row execute function log_signup();

create or replace function admin_list_users()
returns table (id uuid, email text, full_name text, phone text, role text, blocked boolean, created_at timestamptz, last_sign_in_at timestamptz)
language sql security definer set search_path = public as $$
  select p.id, u.email::text, p.full_name, p.phone, p.role, p.blocked, p.created_at, u.last_sign_in_at
  from profiles p join auth.users u on u.id = p.id
  where is_admin() order by p.created_at desc
$$;

create or replace function admin_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare em text;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_role not in ('customer','admin') then raise exception 'bad role'; end if;
  if p_user = auth.uid() then raise exception 'cannot change own role'; end if;
  update profiles set role = p_role where id = p_user;
  if not found then raise exception 'user not found'; end if;
  select email into em from auth.users where id = auth.uid();
  insert into audit_logs(actor, actor_email, action, entity, details)
    values (auth.uid(), em, 'set_role', 'user', jsonb_build_object('user', p_user, 'role', p_role));
end $$;

create or replace function admin_set_blocked(p_user uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = public as $$
declare em text;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot block yourself'; end if;
  update profiles set blocked = p_blocked where id = p_user;
  if not found then raise exception 'user not found'; end if;
  select email into em from auth.users where id = auth.uid();
  insert into audit_logs(actor, actor_email, action, entity, details)
    values (auth.uid(), em, case when p_blocked then 'block' else 'unblock' end, 'user', jsonb_build_object('user', p_user));
end $$;

revoke all on function admin_list_users(), admin_set_role(uuid,text), admin_set_blocked(uuid,boolean) from public, anon;
grant execute on function admin_list_users(), admin_set_role(uuid,text), admin_set_blocked(uuid,boolean) to authenticated;

-- الحساب المحظور لا يستطيع فتح محادثات دعم
create or replace function support_create(p_name text, p_contact text, p_subject text, p_body text)
returns json language plpgsql security definer set search_path = public as $$
declare t support_tickets;
begin
  if exists (select 1 from profiles where id = auth.uid() and blocked) then raise exception 'blocked'; end if;
  if length(trim(coalesce(p_body,''))) = 0 or length(p_body) > 2000 then raise exception 'invalid message'; end if;
  if (select count(*) from support_tickets where created_at > now() - interval '10 minutes') > 30 then raise exception 'busy'; end if;
  insert into support_tickets(customer_name, contact, subject, user_id)
    values (left(trim(p_name),80), left(trim(p_contact),120), left(trim(coalesce(p_subject,'')),120), auth.uid()) returning * into t;
  insert into support_messages(ticket_id, sender, body) values (t.id, 'customer', trim(p_body));
  return json_build_object('ticket_id', t.id, 'code', t.access_code);
end $$;
grant execute on function support_create(text,text,text,text) to anon, authenticated;
