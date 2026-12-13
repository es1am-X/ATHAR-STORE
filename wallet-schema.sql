-- ============ المحفظة + توثيق الهاتف + التسليم التلقائي بالأكواد (شغّله بعد الملفات السابقة) ============
-- كل تغيير في الرصيد يمر عبر دوال آمنة فقط وبسجل حركات لا يُعدَّل من المتصفح. الزبون يقرأ رصيده وحركاته فقط.

-- ---------- أدوات ----------
create or replace function norm_phone(p text) returns text language sql immutable as $$
  select case when d like '00%' then substr(d, 3)
              when d like '0%' and length(d) between 9 and 11 then '218' || substr(d, 2)
              else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) t
$$;

create or replace function _audit(p_action text, p_entity text, p_details jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare em text;
begin
  if to_regclass('public.audit_logs') is null then return; end if;
  select email into em from auth.users where id = auth.uid();
  insert into audit_logs(actor, actor_email, action, entity, details) values (auth.uid(), em, p_action, p_entity, coalesce(p_details, '{}'::jsonb));
end $$;

-- ---------- توثيق الهاتف ----------
alter table profiles add column if not exists phone_verified boolean not null default false;
alter table profiles add column if not exists phone_verified_at timestamptz;
alter table profiles add column if not exists phone_code text;
alter table profiles add column if not exists phone_code_expires timestamptz;
create unique index if not exists ux_phone_verified on profiles (norm_phone(phone)) where phone_verified;

create or replace function profiles_phone_guard() returns trigger language plpgsql as $$
begin
  if norm_phone(new.phone) is distinct from norm_phone(old.phone) then
    new.phone_verified := false; new.phone_verified_at := null; new.phone_code := null; new.phone_code_expires := null;
  end if;
  return new;
end $$;
drop trigger if exists trg_profiles_phone on profiles;
create trigger trg_profiles_phone before update on profiles for each row execute function profiles_phone_guard();

create or replace function request_phone_verification(p_phone text) returns json
language plpgsql security definer set search_path = public as $$
declare n text := norm_phone(p_phone); cur profiles; v_code text;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if length(n) < 10 or length(n) > 15 then raise exception 'bad_phone'; end if;
  select * into cur from profiles where id = auth.uid();
  if cur.phone_verified and norm_phone(cur.phone) = n then return json_build_object('verified', true); end if;
  if exists (select 1 from profiles where phone_verified and norm_phone(phone) = n and id <> auth.uid()) then raise exception 'phone_taken'; end if;
  update profiles set phone = left(trim(p_phone), 30) where id = auth.uid();
  v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
  update profiles set phone_code = v_code, phone_code_expires = now() + interval '30 minutes' where id = auth.uid();
  return json_build_object('verified', false, 'code', v_code, 'minutes', 30);
end $$;

create or replace function admin_verify_phone(p_user uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare pr profiles;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into pr from profiles where id = p_user;
  if not found then raise exception 'user_not_found'; end if;
  if pr.phone_code is null or pr.phone_code_expires is null or pr.phone_code_expires < now() then raise exception 'no_request'; end if;
  if trim(coalesce(p_code, '')) <> pr.phone_code then raise exception 'bad_code'; end if;
  if exists (select 1 from profiles where phone_verified and norm_phone(phone) = norm_phone(pr.phone) and id <> p_user) then raise exception 'phone_taken'; end if;
  update profiles set phone_verified = true, phone_verified_at = now(), phone_code = null, phone_code_expires = null where id = p_user;
  perform _audit('verify_phone', 'user', jsonb_build_object('user', p_user, 'phone', pr.phone));
end $$;

create or replace function admin_find_user(p_phone text) returns json
language plpgsql security definer set search_path = public as $$
declare r record; n text := norm_phone(p_phone);
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if length(n) < 8 then raise exception 'bad_phone'; end if;
  select p.id, p.full_name, p.phone, p.phone_verified, (p.phone_code is not null and p.phone_code_expires > now()) as pending,
         u.email::text as email, coalesce(w.balance, 0) as balance into r
    from profiles p join auth.users u on u.id = p.id left join wallets w on w.user_id = p.id
    where norm_phone(p.phone) = n order by p.phone_verified desc, p.created_at desc limit 1;
  if not found then return null; end if;
  return json_build_object('id', r.id, 'name', r.full_name, 'phone', r.phone, 'verified', r.phone_verified, 'pending', r.pending, 'email', r.email, 'balance', r.balance);
end $$;

-- ---------- المحفظة ----------
create table if not exists wallets (
  user_id uuid primary key references auth.users on delete cascade,
  balance numeric(12,2) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('topup','purchase','adjust')),
  amount numeric(12,2) not null,
  balance_after numeric(12,2) not null,
  note text not null default '',
  order_id uuid references orders on delete set null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ix_wtx_user on wallet_transactions(user_id, created_at desc);
alter table wallets enable row level security;
alter table wallet_transactions enable row level security;
drop policy if exists "own wallet" on wallets;
drop policy if exists "own wallet tx" on wallet_transactions;
create policy "own wallet" on wallets for select using (user_id = auth.uid() or is_admin());
create policy "own wallet tx" on wallet_transactions for select using (user_id = auth.uid() or is_admin());
revoke insert, update, delete on wallets, wallet_transactions from anon, authenticated;   -- الكتابة عبر الدوال فقط

create or replace function _wallet_apply(p_user uuid, p_amount numeric, p_kind text, p_note text, p_order uuid, p_by uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare v numeric;
begin
  insert into wallets(user_id, balance) values (p_user, 0) on conflict (user_id) do nothing;
  update wallets set balance = balance + p_amount, updated_at = now() where user_id = p_user returning balance into v;
  insert into wallet_transactions(user_id, kind, amount, balance_after, note, order_id, created_by)
    values (p_user, p_kind, p_amount, v, coalesce(p_note, ''), p_order, p_by);
  return v;
end $$;

create or replace function admin_wallet_change(p_user uuid, p_amount numeric, p_note text) returns json
language plpgsql security definer set search_path = public as $$
declare v numeric;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 then raise exception 'bad_amount'; end if;
  if p_amount > 0 and not exists (select 1 from profiles where id = p_user and phone_verified) then raise exception 'phone_not_verified'; end if;
  if p_amount < 0 and coalesce((select balance from wallets where user_id = p_user), 0) + p_amount < 0 then raise exception 'insufficient_balance'; end if;
  v := _wallet_apply(p_user, p_amount, case when p_amount > 0 then 'topup' else 'adjust' end, p_note, null, auth.uid());
  perform _audit('wallet_change', 'user', jsonb_build_object('user', p_user, 'amount', p_amount, 'note', p_note));
  return json_build_object('balance', v);
end $$;

-- ---------- الأكواد والتسليم التلقائي ----------
create or replace function refresh_code_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  update products set stock_status = case when exists (select 1 from product_codes where product_id = pid and not is_used) then 'available' else 'out_of_stock' end
    where id = pid and delivery_type = 'auto';
  return null;
end $$;
drop trigger if exists trg_codes_stock on product_codes;
create trigger trg_codes_stock after insert or update or delete on product_codes for each row execute function refresh_code_stock();

create or replace function _deliver_auto(p_order uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare it record; codes text[]; ids uuid[]; all_done boolean := true;
begin
  for it in select oi.id, oi.product_id, oi.quantity, oi.product_name, p.delivery_type
            from order_items oi left join products p on p.id = oi.product_id
            where oi.order_id = p_order and oi.delivered_content is null loop
    if it.delivery_type = 'auto' then
      select array_agg(c.code), array_agg(c.id) into codes, ids
        from (select id, code from product_codes where product_id = it.product_id and not is_used order by created_at limit it.quantity for update skip locked) c;
      if codes is null or array_length(codes, 1) < it.quantity then raise exception 'out_of_codes:%', it.product_name; end if;
      update product_codes set is_used = true, order_item_id = it.id where id = any(ids);
      update order_items set delivered_content = array_to_string(codes, E'\n'), delivered_at = now() where id = it.id;
    else
      all_done := false;
    end if;
  end loop;
  return all_done;
end $$;

create or replace function admin_confirm_payment(p_order uuid) returns json
language plpgsql security definer set search_path = public as $$
declare done boolean; st text;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  update orders set status = 'paid', paid_at = coalesce(paid_at, now()) where id = p_order and status in ('new','review','paid','processing');
  if not found then raise exception 'order_state'; end if;
  done := _deliver_auto(p_order);
  if done and exists (select 1 from order_items where order_id = p_order) then update orders set status = 'completed' where id = p_order; end if;
  select status into st from orders where id = p_order;
  perform _audit('confirm_payment', 'order', jsonb_build_object('order', p_order, 'status', st));
  return json_build_object('status', st);
end $$;

-- ---------- التسعير وإنشاء الطلب (تحديث: الأكواد + الدفع من المحفظة) ----------
create or replace function quote_order(p_items jsonb, p_coupon text default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  r record; pr products; c coupons;
  v_sub numeric(10,2) := 0; v_disc numeric(10,2) := 0; v_lines jsonb := '[]'::jsonb;
  v_code text := nullif(upper(trim(coalesce(p_coupon, ''))), '');
  v_err text := null; v_applied text := null;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'too_many_items'; end if;
  for r in select (x->>'id')::uuid as id, sum((x->>'qty')::int) as qty from jsonb_array_elements(p_items) x group by 1 loop
    if r.qty < 1 or r.qty > 20 then raise exception 'bad_qty'; end if;
    select * into pr from products where id = r.id and is_active;
    if not found or pr.stock_status <> 'available' then raise exception 'unavailable:%', coalesce(pr.name_ar, '?'); end if;
    if pr.delivery_type = 'auto' and (select count(*) from product_codes where product_id = pr.id and not is_used) < r.qty then
      raise exception 'unavailable:%', pr.name_ar;
    end if;
    v_sub := v_sub + pr.price * r.qty;
    v_lines := v_lines || jsonb_build_object('product_id', pr.id, 'name', pr.name_ar, 'qty', r.qty, 'price', pr.price);
  end loop;
  if v_code is not null then
    select * into c from coupons
      where upper(code) = v_code and is_active and (expires_at is null or expires_at > now()) and (max_uses is null or used_count < max_uses);
    if not found then v_err := 'coupon_invalid';
    elsif v_sub < coalesce(c.min_order, 0) then v_err := 'coupon_min_order';
    else
      v_disc := case when c.discount_type = 'percent' then round(v_sub * least(c.discount_value, 100) / 100, 2) else least(c.discount_value, v_sub) end;
      v_applied := upper(c.code);
    end if;
  end if;
  return json_build_object('lines', v_lines, 'subtotal', v_sub, 'discount', v_disc, 'total', v_sub - v_disc, 'coupon', v_applied, 'coupon_error', v_err);
end $$;

drop function if exists create_order(text, text, text, uuid, text, jsonb);
create or replace function create_order(p_name text, p_phone text, p_email text, p_payment uuid, p_coupon text, p_items jsonb, p_use_wallet boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare q json; pm payment_methods; o orders; ln jsonb; v_total numeric; v_bal numeric; v_status text := 'new'; v_done boolean;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if exists (select 1 from profiles where id = auth.uid() and blocked) then raise exception 'blocked'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(trim(coalesce(p_phone, ''))) < 6 then raise exception 'bad_contact'; end if;
  if (select count(*) from orders where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then raise exception 'too_many_orders'; end if;
  q := quote_order(p_items, p_coupon);
  if nullif(trim(coalesce(p_coupon, '')), '') is not null and (q->>'coupon') is null then raise exception '%', q->>'coupon_error'; end if;
  v_total := (q->>'total')::numeric;
  if p_use_wallet then
    if not exists (select 1 from profiles where id = auth.uid() and phone_verified) then raise exception 'phone_not_verified'; end if;
    select balance into v_bal from wallets where user_id = auth.uid() for update;
    if coalesce(v_bal, 0) < v_total then raise exception 'insufficient_balance'; end if;
    v_status := 'paid';
  else
    select * into pm from payment_methods where id = p_payment and is_enabled;
    if not found then raise exception 'bad_payment'; end if;
  end if;
  insert into orders(user_id, customer_name, customer_email, customer_phone, payment_method_id, coupon_code, subtotal, discount, total, status, paid_at)
    values (auth.uid(), left(trim(p_name), 80), left(trim(coalesce(p_email, '')), 120), left(trim(p_phone), 30),
            case when p_use_wallet then null else pm.id end, q->>'coupon', (q->>'subtotal')::numeric, (q->>'discount')::numeric, v_total,
            v_status, case when p_use_wallet then now() else null end)
    returning * into o;
  for ln in select * from jsonb_array_elements((q->'lines')::jsonb) loop
    insert into order_items(order_id, product_id, product_name, unit_price, quantity)
      values (o.id, (ln->>'product_id')::uuid, ln->>'name', (ln->>'price')::numeric, (ln->>'qty')::int);
  end loop;
  if (q->>'coupon') is not null then update coupons set used_count = coalesce(used_count, 0) + 1 where upper(code) = q->>'coupon'; end if;
  if p_use_wallet then
    perform _wallet_apply(auth.uid(), -v_total, 'purchase', 'طلب ' || o.order_number, o.id, auth.uid());
    v_done := _deliver_auto(o.id);
    if v_done then update orders set status = 'completed' where id = o.id; v_status := 'completed'; end if;
  end if;
  return json_build_object('order_id', o.id, 'order_number', o.order_number, 'total', o.total, 'status', v_status, 'wallet', p_use_wallet,
    'payment', case when p_use_wallet then null else json_build_object('name', pm.name, 'instructions', pm.instructions, 'account_info', pm.account_info) end);
end $$;

-- ---------- الصلاحيات ----------
revoke all on function _audit(text,text,jsonb), _wallet_apply(uuid,numeric,text,text,uuid,uuid), _deliver_auto(uuid), refresh_code_stock() from public, anon, authenticated;
revoke all on function request_phone_verification(text), admin_verify_phone(uuid,text), admin_find_user(text), admin_wallet_change(uuid,numeric,text),
  admin_confirm_payment(uuid), quote_order(jsonb,text), create_order(text,text,text,uuid,text,jsonb,boolean) from public, anon;
grant execute on function quote_order(jsonb,text) to anon, authenticated;
grant execute on function request_phone_verification(text), create_order(text,text,text,uuid,text,jsonb,boolean),
  admin_verify_phone(uuid,text), admin_find_user(text), admin_wallet_change(uuid,numeric,text), admin_confirm_payment(uuid) to authenticated;
