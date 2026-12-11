-- ATHAR STORE | Phase 1 | Supabase schema
-- شغّله في Supabase > SQL Editor

create extension if not exists "pgcrypto";

-- ========== Profiles & roles ==========
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz default now()
);

create or replace function is_admin() returns boolean
language sql security definer stable as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function handle_new_user() returns trigger
language plpgsql security definer as $$
begin
  insert into profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ========== Catalog ==========
create table categories (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text,
  slug text unique not null,
  icon text,
  sort_order int default 0,
  is_active boolean default true
);

create table products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references categories on delete set null,
  slug text unique not null,
  name_ar text not null,
  name_en text,
  short_desc text,
  description text,
  features jsonb default '[]',
  price numeric(10,2) not null check (price >= 0),
  old_price numeric(10,2),
  images text[] default '{}',
  stock_status text default 'available' check (stock_status in ('available','out_of_stock')),
  delivery_type text default 'manual' check (delivery_type in ('manual','auto')),
  is_featured boolean default false,
  is_bestseller boolean default false,
  is_active boolean default true,
  created_at timestamptz default now()
);
create index on products (category_id);
create index on products using gin (to_tsvector('simple', coalesce(name_ar,'') || ' ' || coalesce(name_en,'')));

-- أكواد/مفاتيح للتسليم التلقائي
create table product_codes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  code text not null,
  is_used boolean default false,
  order_item_id uuid,
  created_at timestamptz default now()
);

-- ملفات رقمية (bucket خاص: deliverables)
create table product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  file_path text not null,
  label text
);

create table favorites (
  user_id uuid references auth.users on delete cascade,
  product_id uuid references products on delete cascade,
  primary key (user_id, product_id)
);

-- ========== Payments, coupons ==========
create table payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  instructions text,
  account_info text,
  is_enabled boolean default false,
  sort_order int default 0
);

create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(10,2) not null,
  min_order numeric(10,2) default 0,
  max_uses int,
  used_count int default 0,
  expires_at timestamptz,
  is_active boolean default true
);

-- ========== Orders ==========
create sequence order_seq start 1001;

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null default ('ATH-' || nextval('order_seq')),
  user_id uuid references auth.users,
  customer_name text not null,
  customer_email text,
  customer_phone text not null,
  payment_method_id uuid references payment_methods,
  coupon_code text,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) default 0,
  total numeric(10,2) not null,
  status text not null default 'new'
    check (status in ('new','review','paid','processing','completed','cancelled')),
  paid_at timestamptz,
  admin_notes text,
  created_at timestamptz default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  product_id uuid references products on delete set null,
  product_name text not null,
  unit_price numeric(10,2) not null,
  quantity int not null default 1,
  delivered_content text,
  delivered_at timestamptz
);

-- ========== Site content (Visual Editor) ==========
create table site_sections (
  id uuid primary key default gen_random_uuid(),
  page text not null default 'home',
  type text not null,              -- hero, bestsellers, latest, categories, offers, why_us, testimonials, faq
  sort_order int not null default 0,
  is_visible boolean default true,
  content jsonb not null default '{}',       -- النسخة المنشورة
  draft_content jsonb,                       -- المسودة للمعاينة
  draft_sort_order int,
  draft_is_visible boolean,
  updated_at timestamptz default now()
);

create table site_settings (
  key text primary key,            -- contact, seo, social, footer
  value jsonb not null default '{}'
);

create table faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null, answer text not null,
  sort_order int default 0, is_active boolean default true
);

create table testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null, content text not null,
  rating int default 5 check (rating between 1 and 5),
  is_active boolean default true, sort_order int default 0
);

-- ========== RLS ==========
alter table profiles enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table product_codes enable row level security;
alter table product_files enable row level security;
alter table favorites enable row level security;
alter table payment_methods enable row level security;
alter table coupons enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table site_sections enable row level security;
alter table site_settings enable row level security;
alter table faqs enable row level security;
alter table testimonials enable row level security;

-- قراءة عامة للمحتوى النشط
create policy "public read categories" on categories for select using (is_active);
create policy "public read products" on products for select using (is_active);
create policy "public read payment methods" on payment_methods for select using (is_enabled);
create policy "public read sections" on site_sections for select using (true);
create policy "public read settings" on site_settings for select using (true);
create policy "public read faqs" on faqs for select using (is_active);
create policy "public read testimonials" on testimonials for select using (is_active);

-- المستخدم
create policy "own profile" on profiles for select using (id = auth.uid() or is_admin());
create policy "update own profile" on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = 'customer');
create policy "own favorites" on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own orders" on orders for select using (user_id = auth.uid() or is_admin());
create policy "own order items" on order_items for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));

-- المدير: كل شيء
create policy "admin all categories" on categories for all using (is_admin()) with check (is_admin());
create policy "admin all products" on products for all using (is_admin()) with check (is_admin());
create policy "admin all codes" on product_codes for all using (is_admin()) with check (is_admin());
create policy "admin all files" on product_files for all using (is_admin()) with check (is_admin());
create policy "admin all payment" on payment_methods for all using (is_admin()) with check (is_admin());
create policy "admin all coupons" on coupons for all using (is_admin()) with check (is_admin());
create policy "admin all orders" on orders for all using (is_admin()) with check (is_admin());
create policy "admin all items" on order_items for all using (is_admin()) with check (is_admin());
create policy "admin all sections" on site_sections for all using (is_admin()) with check (is_admin());
create policy "admin all settings" on site_settings for all using (is_admin()) with check (is_admin());
create policy "admin all faqs" on faqs for all using (is_admin()) with check (is_admin());
create policy "admin all testimonials" on testimonials for all using (is_admin()) with check (is_admin());

-- إنشاء الطلب والتحقق من الكوبون والتسليم التلقائي يتم عبر دوال/Edge Functions (المرحلة 4)
-- حتى لا يتلاعب العميل بالسعر أو يشوف الأكواد.

-- ========== Storage ==========
insert into storage.buckets (id, name, public) values
  ('product-images','product-images', true),
  ('site-media','site-media', true),
  ('deliverables','deliverables', false)
on conflict do nothing;

create policy "public read images" on storage.objects for select
  using (bucket_id in ('product-images','site-media'));
create policy "admin manage storage" on storage.objects for all
  using (is_admin()) with check (is_admin());

-- بعد التسجيل بحسابك، حوّله لمدير:
-- update profiles set role = 'admin' where id = '<USER_UUID>';
