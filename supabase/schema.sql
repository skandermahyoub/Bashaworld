-- ============================================================================
-- ALBASHA WORLD | عالم الباشا للتسوق
-- Complete Supabase PostgreSQL Schema, RLS Policies, Triggers, RPCs & Storage
-- Run this entire script once inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Staff Profiles & RBAC Table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  role text check (role is null or role in ('owner', 'admin', 'cashier', 'inventory_manager', 'delivery')),
  active boolean not null default true,
  phone text not null default '',
  avatar text not null default '',
  store_id text not null default 'all',
  store_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Role Helper Functions (SECURITY DEFINER avoids RLS infinite recursion)
create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
      and role in ('owner', 'admin', 'cashier', 'inventory_manager', 'delivery')
  );
$$;

create or replace function public.is_owner_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
      and role = 'owner'
  );
$$;

create or replace function public.has_staff_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
      and role = any(allowed_roles)
  );
$$;

-- 3. Auto-Provision Owner on Bootstrap Email Sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_bootstrap_owner boolean;
  user_display text;
begin
  is_bootstrap_owner := lower(coalesce(new.email, '')) = 'skandermahyoub@gmail.com';
  user_display := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (
    id, email, display_name, role, active, phone, avatar, store_id, store_ids
  ) values (
    new.id,
    lower(coalesce(new.email, '')),
    case when is_bootstrap_owner and user_display = '' then 'مالك عالم الباشا' else user_display end,
    case when is_bootstrap_owner then 'owner' else null end,
    true,
    coalesce(new.phone, ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', ''),
    'all',
    case when is_bootstrap_owner then '["shisha","vape","perfume","boutique","pets"]'::jsonb else '[]'::jsonb end
  )
  on conflict (id) do update set
    email = excluded.email,
    role = case
      when lower(excluded.email) = 'skandermahyoub@gmail.com' then 'owner'
      else public.profiles.role
    end,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block non-admin users from escalating their own role/active flags
create or replace function public.prevent_self_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_owner_or_admin() then
    new.role := old.role;
    new.active := old.active;
    new.store_id := old.store_id;
    new.store_ids := old.store_ids;
  end if;
  if not public.is_owner() and (new.role = 'owner' or old.role = 'owner') and old.id <> auth.uid() then
    raise exception 'Only owner can manage owner accounts';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard
  before update on public.profiles
  for each row execute function public.prevent_self_role_escalation();

-- 4. Storefront & ERP Tables
create table if not exists public.app_settings (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.stores (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  store_id text not null default '',
  status text not null default 'active',
  stock integer not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_products_store_status on public.products (store_id, status);

create table if not exists public.offers (
  id text primary key,
  active boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id text primary key,
  active boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.polls (
  id text primary key,
  active boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.articles (
  id text primary key,
  active boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id text primary key,
  product_id text not null,
  rating integer not null default 5,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_reviews_product on public.reviews (product_id);

create table if not exists public.branches (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_transfers (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id text primary key,
  product_id text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id text primary key,
  phone text not null default '',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  order_number text not null default '',
  status text not null default 'pending',
  customer_phone text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_orders_number on public.orders (order_number);

create table if not exists public.order_tracking (
  order_number text primary key,
  phone_last4 text not null default '',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id text primary key,
  store_id text not null default '',
  status text not null default 'completed',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.shifts (
  id text primary key,
  store_id text not null default '',
  status text not null default 'open',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_counts (
  id text primary key,
  store_id text not null default '',
  status text not null default 'in_progress',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.purchase_orders (
  id text primary key,
  store_id text not null default '',
  status text not null default 'draft',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.returns (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.deliveries (
  id text primary key,
  order_id text not null default '',
  status text not null default 'waiting',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id text primary key,
  store_id text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id text primary key,
  actor_uid uuid,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. Enable Row Level Security (RLS) on All Tables
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.coupons enable row level security;
alter table public.polls enable row level security;
alter table public.articles enable row level security;
alter table public.reviews enable row level security;
alter table public.branches enable row level security;
alter table public.stock_transfers enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_tracking enable row level security;
alter table public.invoices enable row level security;
alter table public.shifts enable row level security;
alter table public.stock_counts enable row level security;
alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.returns enable row level security;
alter table public.deliveries enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_logs enable row level security;

-- 6. RLS Policies (Clean & Idempotent)

-- profiles
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_owner_or_admin());

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check (
    (id = auth.uid() and (role is null or (lower(email) = 'skandermahyoub@gmail.com' and role = 'owner')))
    or public.is_owner()
    or (public.is_owner_or_admin() and coalesce(role, '') <> 'owner')
  );

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_owner() or (public.is_owner_or_admin() and coalesce(role, '') <> 'owner'))
  with check (id = auth.uid() or public.is_owner() or (public.is_owner_or_admin() and coalesce(role, '') <> 'owner'));

drop policy if exists "profiles_delete_owner" on public.profiles;
create policy "profiles_delete_owner" on public.profiles
  for delete to authenticated
  using (public.is_owner() and id <> auth.uid());

-- Public Storefront Read Tables
drop policy if exists "public_read_app_settings" on public.app_settings;
create policy "public_read_app_settings" on public.app_settings for select to anon, authenticated using (true);
drop policy if exists "admin_write_app_settings" on public.app_settings;
create policy "admin_write_app_settings" on public.app_settings for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_stores" on public.stores;
create policy "public_read_stores" on public.stores for select to anon, authenticated using (true);
drop policy if exists "admin_write_stores" on public.stores;
create policy "admin_write_stores" on public.stores for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_products" on public.products;
create policy "public_read_products" on public.products for select to anon, authenticated using (true);
drop policy if exists "staff_write_products" on public.products;
create policy "staff_write_products" on public.products for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager','cashier']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));

drop policy if exists "public_read_offers" on public.offers;
create policy "public_read_offers" on public.offers for select to anon, authenticated using (true);
drop policy if exists "admin_write_offers" on public.offers;
create policy "admin_write_offers" on public.offers for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_coupons" on public.coupons;
create policy "public_read_coupons" on public.coupons for select to anon, authenticated using (true);
drop policy if exists "admin_write_coupons" on public.coupons;
create policy "admin_write_coupons" on public.coupons for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_polls" on public.polls;
create policy "public_read_polls" on public.polls for select to anon, authenticated using (true);
drop policy if exists "admin_write_polls" on public.polls;
create policy "admin_write_polls" on public.polls for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_articles" on public.articles;
create policy "public_read_articles" on public.articles for select to anon, authenticated using (true);
drop policy if exists "admin_write_articles" on public.articles;
create policy "admin_write_articles" on public.articles for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_reviews" on public.reviews;
create policy "public_read_reviews" on public.reviews for select to anon, authenticated using (true);
drop policy if exists "public_insert_reviews" on public.reviews;
create policy "public_insert_reviews" on public.reviews for insert to anon, authenticated with check (rating between 1 and 5);
drop policy if exists "admin_delete_reviews" on public.reviews;
create policy "admin_delete_reviews" on public.reviews for delete to authenticated using (public.is_owner_or_admin());

-- Non-PII Public Order Tracking
drop policy if exists "public_read_order_tracking" on public.order_tracking;
create policy "public_read_order_tracking" on public.order_tracking for select to anon, authenticated using (true);
drop policy if exists "public_insert_order_tracking" on public.order_tracking;
create policy "public_insert_order_tracking" on public.order_tracking for insert to anon, authenticated with check (true);
drop policy if exists "staff_update_order_tracking" on public.order_tracking;
create policy "staff_update_order_tracking" on public.order_tracking for update to authenticated
  using (public.has_staff_role(array['owner','admin','cashier','delivery']))
  with check (public.has_staff_role(array['owner','admin','cashier','delivery']));

-- Orders & Deliveries (Customers can place; Staff reads/manages)
drop policy if exists "public_insert_orders" on public.orders;
create policy "public_insert_orders" on public.orders for insert to anon, authenticated with check (true);
drop policy if exists "staff_manage_orders" on public.orders;
create policy "staff_manage_orders" on public.orders for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier','delivery']))
  with check (public.has_staff_role(array['owner','admin','cashier','delivery']));

drop policy if exists "public_insert_deliveries" on public.deliveries;
create policy "public_insert_deliveries" on public.deliveries for insert to anon, authenticated with check (true);
drop policy if exists "staff_manage_deliveries" on public.deliveries;
create policy "staff_manage_deliveries" on public.deliveries for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier','delivery']))
  with check (public.has_staff_role(array['owner','admin','cashier','delivery']));

-- Customers CRM
drop policy if exists "public_insert_customers" on public.customers;
create policy "public_insert_customers" on public.customers for insert to anon, authenticated with check (true);
drop policy if exists "staff_manage_customers" on public.customers;
create policy "staff_manage_customers" on public.customers for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

-- POS, Shifts & Invoices
drop policy if exists "staff_manage_invoices" on public.invoices;
create policy "staff_manage_invoices" on public.invoices for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

drop policy if exists "staff_manage_shifts" on public.shifts;
create policy "staff_manage_shifts" on public.shifts for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

-- Inventory, Branches, Transfers, Stock Counts
drop policy if exists "staff_manage_branches" on public.branches;
create policy "staff_manage_branches" on public.branches for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager','cashier']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));

drop policy if exists "staff_manage_stock_transfers" on public.stock_transfers;
create policy "staff_manage_stock_transfers" on public.stock_transfers for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager']));

drop policy if exists "staff_read_inventory_movements" on public.inventory_movements;
create policy "staff_read_inventory_movements" on public.inventory_movements for select to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));
drop policy if exists "public_insert_inventory_movements" on public.inventory_movements;
create policy "public_insert_inventory_movements" on public.inventory_movements for insert to anon, authenticated with check (true);

drop policy if exists "staff_manage_stock_counts" on public.stock_counts;
create policy "staff_manage_stock_counts" on public.stock_counts for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager']));

-- ERP Admin Operations
drop policy if exists "admin_manage_suppliers" on public.suppliers;
create policy "admin_manage_suppliers" on public.suppliers for all to authenticated
  using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "admin_manage_purchase_orders" on public.purchase_orders;
create policy "admin_manage_purchase_orders" on public.purchase_orders for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager']));

drop policy if exists "staff_manage_returns" on public.returns;
create policy "staff_manage_returns" on public.returns for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

drop policy if exists "staff_manage_expenses" on public.expenses;
create policy "staff_manage_expenses" on public.expenses for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

drop policy if exists "staff_insert_audit_logs" on public.audit_logs;
create policy "staff_insert_audit_logs" on public.audit_logs for insert to authenticated
  with check (public.is_active_staff());
drop policy if exists "admin_read_audit_logs" on public.audit_logs;
create policy "admin_read_audit_logs" on public.audit_logs for select to authenticated
  using (public.is_owner_or_admin());

-- 7. Atomic RPC Functions (Stock & Polls)
create or replace function public.adjust_product_stock_atomic(p_product_id text, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_stock integer;
begin
  update public.products
  set
    stock = greatest(0, stock + p_delta),
    data = jsonb_set(
      jsonb_set(data, '{stock}', to_jsonb(greatest(0, stock + p_delta))),
      '{updatedAt}',
      to_jsonb(now()::text)
    ),
    updated_at = now()
  where id = p_product_id
  returning stock into next_stock;

  return coalesce(next_stock, 0);
end;
$$;

create or replace function public.vote_in_poll(p_poll_id text, p_option_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_data jsonb;
  updated_options jsonb;
  updated_data jsonb;
begin
  select data into current_data from public.polls where id = p_poll_id and active = true for update;
  if current_data is null then
    return null;
  end if;

  select jsonb_agg(
    case
      when opt->>'id' = p_option_id
      then jsonb_set(opt, '{votes}', to_jsonb(coalesce((opt->>'votes')::int, 0) + 1))
      else opt
    end
  )
  into updated_options
  from jsonb_array_elements(coalesce(current_data->'options', '[]'::jsonb)) as opt;

  updated_data := jsonb_set(current_data, '{options}', coalesce(updated_options, '[]'::jsonb));

  update public.polls
  set data = updated_data, updated_at = now()
  where id = p_poll_id;

  return updated_data;
end;
$$;

grant execute on function public.adjust_product_stock_atomic(text, integer) to anon, authenticated;
grant execute on function public.vote_in_poll(text, text) to anon, authenticated;

-- 8. Storage Bucket for Product Images, Banners & Transfer Receipts
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'albasha-media',
  'albasha-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880;

drop policy if exists "public_read_albasha_media" on storage.objects;
create policy "public_read_albasha_media" on storage.objects
  for select to public
  using (bucket_id = 'albasha-media');

drop policy if exists "upload_albasha_media" on storage.objects;
create policy "upload_albasha_media" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'albasha-media'
    and (
      name like 'receipts/%'
      or public.has_staff_role(array['owner','admin','inventory_manager','cashier'])
    )
  );

drop policy if exists "staff_delete_albasha_media" on storage.objects;
create policy "staff_delete_albasha_media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'albasha-media' and public.is_owner_or_admin());

-- 9. Enable Realtime Subscriptions
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_settings'
  ) then
    alter publication supabase_realtime add table public.app_settings;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stores'
  ) then
    alter publication supabase_realtime add table public.stores;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'offers'
  ) then
    alter publication supabase_realtime add table public.offers;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'polls'
  ) then
    alter publication supabase_realtime add table public.polls;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'articles'
  ) then
    alter publication supabase_realtime add table public.articles;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'deliveries'
  ) then
    alter publication supabase_realtime add table public.deliveries;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'invoices'
  ) then
    alter publication supabase_realtime add table public.invoices;
  end if;
end $$;
