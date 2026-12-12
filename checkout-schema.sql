-- ============ إتمام الطلب من الموقع (شغّله بعد الملفات السابقة) ============
-- الأسعار والخصومات تُحسب دائماً في قاعدة البيانات من أسعار المنتجات الحقيقية، ولا يُوثق بأي رقم يرسله المتصفح.
-- إنشاء الطلب يتطلب حساباً مسجلاً، وينفَّذ عبر دالة واحدة فقط (لا توجد سياسة إدخال مباشرة على الجداول).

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

create or replace function create_order(p_name text, p_phone text, p_email text, p_payment uuid, p_coupon text, p_items jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare q json; pm payment_methods; o orders; ln jsonb;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if exists (select 1 from profiles where id = auth.uid() and blocked) then raise exception 'blocked'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(trim(coalesce(p_phone, ''))) < 6 then raise exception 'bad_contact'; end if;
  if (select count(*) from orders where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then raise exception 'too_many_orders'; end if;
  select * into pm from payment_methods where id = p_payment and is_enabled;
  if not found then raise exception 'bad_payment'; end if;
  q := quote_order(p_items, p_coupon);
  if nullif(trim(coalesce(p_coupon, '')), '') is not null and (q->>'coupon') is null then raise exception '%', q->>'coupon_error'; end if;
  insert into orders(user_id, customer_name, customer_email, customer_phone, payment_method_id, coupon_code, subtotal, discount, total)
    values (auth.uid(), left(trim(p_name), 80), left(trim(coalesce(p_email, '')), 120), left(trim(p_phone), 30), pm.id,
            q->>'coupon', (q->>'subtotal')::numeric, (q->>'discount')::numeric, (q->>'total')::numeric)
    returning * into o;
  for ln in select * from jsonb_array_elements((q->'lines')::jsonb) loop
    insert into order_items(order_id, product_id, product_name, unit_price, quantity)
      values (o.id, (ln->>'product_id')::uuid, ln->>'name', (ln->>'price')::numeric, (ln->>'qty')::int);
  end loop;
  if (q->>'coupon') is not null then update coupons set used_count = coalesce(used_count, 0) + 1 where upper(code) = q->>'coupon'; end if;
  return json_build_object('order_id', o.id, 'order_number', o.order_number, 'total', o.total,
    'payment', json_build_object('name', pm.name, 'instructions', pm.instructions, 'account_info', pm.account_info));
end $$;

revoke all on function quote_order(jsonb, text), create_order(text, text, text, uuid, text, jsonb) from public, anon;
grant execute on function quote_order(jsonb, text) to anon, authenticated;
grant execute on function create_order(text, text, text, uuid, text, jsonb) to authenticated;
