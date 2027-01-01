-- ============================================================================
-- ALBASHA WORLD | عالم الباشا للتسوق
-- Complete Supabase PostgreSQL Schema, Hardened RLS Policies, Triggers,
-- Atomic RPCs & Separated Public/Private Storage Buckets
-- Run this entire script once inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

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

-- 3. Auto-Provision Owner on Confirmed Bootstrap Email Sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_bootstrap_owner boolean;
  is_email_confirmed boolean;
  user_display text;
begin
  is_email_confirmed := (
    new.email_confirmed_at is not null
    or new.confirmed_at is not null
    or coalesce(new.raw_app_meta_data->>'provider', '') = 'google'
  );
  is_bootstrap_owner := lower(coalesce(new.email, '')) = 'almohmodeaihym@gmail.com' and is_email_confirmed;
  user_display := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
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
      when lower(excluded.email) = 'almohmodeaihym@gmail.com' and is_email_confirmed then 'owner'
      else public.profiles.role
    end,
    store_ids = case
      when lower(excluded.email) = 'almohmodeaihym@gmail.com' and is_email_confirmed
      then '["shisha","vape","perfume","boutique","pets"]'::jsonb
      else public.profiles.store_ids
    end,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at, confirmed_at on auth.users
  for each row
  when (new.email_confirmed_at is not null or new.confirmed_at is not null)
  execute function public.handle_new_user();

-- Guard INSERTs on public.profiles against JWT/column spoofing
create or replace function public.prevent_profile_insert_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_email text;
  jwt_verified boolean;
begin
  -- Allow trusted DB triggers (auth.uid() is null in postgres/trigger context)
  if auth.uid() is null then
    return new;
  end if;

  if public.is_owner() then
    new.email := lower(coalesce(new.email, ''));
    return new;
  end if;

  if public.is_owner_or_admin() then
    if coalesce(new.role, '') = 'owner' then
      raise exception 'Only owner can create owner accounts';
    end if;
    new.email := lower(coalesce(new.email, ''));
    return new;
  end if;

  -- Self-insert by regular authenticated user: strictly bind email to verified JWT claim
  if new.id <> auth.uid() then
    raise exception 'Cannot create profile for another user';
  end if;

  jwt_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  jwt_verified := coalesce((auth.jwt() ->> 'email_verified')::boolean, false);
  new.email := jwt_email;

  if jwt_email = 'almohmodeaihym@gmail.com' and jwt_verified then
    new.role := 'owner';
    new.active := true;
    new.store_id := 'all';
    new.store_ids := '["shisha","vape","perfume","boutique","pets"]'::jsonb;
  else
    new.role := null;
    new.active := true;
    new.store_id := 'all';
    new.store_ids := '[]'::jsonb;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_insert_guard on public.profiles;
create trigger trg_profiles_insert_guard
  before insert on public.profiles
  for each row execute function public.prevent_profile_insert_escalation();

-- Block non-admin users from escalating their own role/active/email flags on UPDATE
create or replace function public.prevent_self_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_owner_or_admin() then
    new.email := old.email;
    new.role := old.role;
    new.active := old.active;
    new.store_id := old.store_id;
    new.store_ids := old.store_ids;
  end if;
  if auth.uid() is not null and not public.is_owner() and (new.role = 'owner' or old.role = 'owner') then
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

create table if not exists public.poll_votes (
  poll_id text not null references public.polls(id) on delete cascade,
  voter_token text not null,
  option_id text not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, voter_token)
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

-- Sanitize reviews before write so PII (customerPhone) is never leaked in public reviews
create or replace function public.sanitize_review_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.rating := greatest(1, least(5, coalesce(new.rating, 5)));
  new.data := coalesce(new.data, '{}'::jsonb) - 'customerPhone';
  new.data := jsonb_set(new.data, '{rating}', to_jsonb(new.rating), true);
  if auth.uid() is null or not public.is_owner_or_admin() then
    if tg_op = 'INSERT' and current_setting('albasha.verified_review_rpc', true) is distinct from 'true' then
      new.data := jsonb_set(new.data, '{verifiedPurchase}', 'false'::jsonb, true);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reviews_sanitize on public.reviews;
create trigger trg_reviews_sanitize
  before insert or update on public.reviews
  for each row execute function public.sanitize_review_before_write();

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
  idempotency_key text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.orders add column if not exists idempotency_key text;
create index if not exists idx_orders_number on public.orders (order_number);
create unique index if not exists idx_orders_idempotency_key
  on public.orders (idempotency_key)
  where idempotency_key is not null;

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
alter table public.poll_votes enable row level security;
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

-- 6. RLS Policies (Clean, Least-Privilege & Idempotent)

-- profiles
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_owner_or_admin());

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check (
    (
      id = auth.uid()
      and (
        role is null
        or (
          lower(coalesce(auth.jwt() ->> 'email', '')) = 'almohmodeaihym@gmail.com'
          and coalesce((auth.jwt() ->> 'email_verified')::boolean, false) = true
          and lower(email) = 'almohmodeaihym@gmail.com'
          and role = 'owner'
        )
      )
    )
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
create policy "public_read_app_settings" on public.app_settings
  for select to anon, authenticated using (true);
drop policy if exists "admin_write_app_settings" on public.app_settings;
create policy "admin_write_app_settings" on public.app_settings
  for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_stores" on public.stores;
create policy "public_read_stores" on public.stores
  for select to anon, authenticated using (true);
drop policy if exists "admin_write_stores" on public.stores;
create policy "admin_write_stores" on public.stores
  for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_products" on public.products;
create policy "public_read_products" on public.products
  for select to anon, authenticated
  using (
    status = 'active'
    or public.has_staff_role(array['owner','admin','inventory_manager','cashier'])
  );
drop policy if exists "staff_write_products" on public.products;
create policy "staff_write_products" on public.products
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager','cashier']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));

drop policy if exists "public_read_offers" on public.offers;
create policy "public_read_offers" on public.offers
  for select to anon, authenticated
  using (active = true or public.is_owner_or_admin());
drop policy if exists "admin_write_offers" on public.offers;
create policy "admin_write_offers" on public.offers
  for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

-- Coupons: staff reads/manages table; customers validate a specific code via validate_coupon_public RPC
drop policy if exists "public_read_coupons" on public.coupons;
drop policy if exists "staff_read_coupons" on public.coupons;
create policy "staff_read_coupons" on public.coupons
  for select to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']));
drop policy if exists "admin_write_coupons" on public.coupons;
create policy "admin_write_coupons" on public.coupons
  for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_polls" on public.polls;
create policy "public_read_polls" on public.polls
  for select to anon, authenticated
  using (active = true or public.is_owner_or_admin());
drop policy if exists "admin_write_polls" on public.polls;
create policy "admin_write_polls" on public.polls
  for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "public_read_articles" on public.articles;
create policy "public_read_articles" on public.articles
  for select to anon, authenticated
  using (active = true or public.is_owner_or_admin());
drop policy if exists "admin_write_articles" on public.articles;
create policy "admin_write_articles" on public.articles
  for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

-- Reviews: strictly non-PII with validated bounds
drop policy if exists "public_read_reviews" on public.reviews;
create policy "public_read_reviews" on public.reviews
  for select to anon, authenticated using (true);
drop policy if exists "public_insert_reviews" on public.reviews;
create policy "public_insert_reviews" on public.reviews
  for insert to anon, authenticated
  with check (
    rating between 1 and 5
    and char_length(trim(coalesce(data->>'customerName', ''))) between 1 and 120
    and char_length(trim(coalesce(data->>'comment', ''))) between 1 and 1500
    and not (data ? 'customerPhone')
    and coalesce((data->>'verifiedPurchase')::boolean, false) = false
  );
drop policy if exists "admin_delete_reviews" on public.reviews;
create policy "admin_delete_reviews" on public.reviews
  for delete to authenticated using (public.is_owner_or_admin());

-- Order Tracking: staff-only direct table access; public lookups go through track_order_public RPC
drop policy if exists "public_read_order_tracking" on public.order_tracking;
drop policy if exists "public_insert_order_tracking" on public.order_tracking;
drop policy if exists "staff_read_order_tracking" on public.order_tracking;
drop policy if exists "staff_insert_order_tracking" on public.order_tracking;
drop policy if exists "staff_update_order_tracking" on public.order_tracking;
drop policy if exists "staff_manage_order_tracking" on public.order_tracking;
create policy "staff_manage_order_tracking" on public.order_tracking
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier','delivery']))
  with check (public.has_staff_role(array['owner','admin','cashier','delivery']));

-- Orders & Deliveries: staff manages directly; online guest checkout uses submit_online_order_atomic RPC
drop policy if exists "public_insert_orders" on public.orders;
drop policy if exists "staff_manage_orders" on public.orders;
create policy "staff_manage_orders" on public.orders
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier','delivery']))
  with check (public.has_staff_role(array['owner','admin','cashier','delivery']));

drop policy if exists "public_insert_deliveries" on public.deliveries;
drop policy if exists "staff_manage_deliveries" on public.deliveries;
create policy "staff_manage_deliveries" on public.deliveries
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier','delivery']))
  with check (public.has_staff_role(array['owner','admin','cashier','delivery']));

-- Customers CRM: staff-only direct access (guest checkout updates customer inside submit_online_order_atomic RPC)
drop policy if exists "public_insert_customers" on public.customers;
drop policy if exists "staff_manage_customers" on public.customers;
create policy "staff_manage_customers" on public.customers
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

-- POS, Shifts & Invoices
drop policy if exists "staff_manage_invoices" on public.invoices;
create policy "staff_manage_invoices" on public.invoices
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

drop policy if exists "staff_manage_shifts" on public.shifts;
create policy "staff_manage_shifts" on public.shifts
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

-- Inventory, Branches, Transfers, Stock Counts
drop policy if exists "staff_manage_branches" on public.branches;
create policy "staff_manage_branches" on public.branches
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager','cashier']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));

drop policy if exists "staff_manage_stock_transfers" on public.stock_transfers;
create policy "staff_manage_stock_transfers" on public.stock_transfers
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager']));

drop policy if exists "staff_read_inventory_movements" on public.inventory_movements;
create policy "staff_read_inventory_movements" on public.inventory_movements
  for select to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));
drop policy if exists "public_insert_inventory_movements" on public.inventory_movements;
drop policy if exists "staff_insert_inventory_movements" on public.inventory_movements;
create policy "staff_insert_inventory_movements" on public.inventory_movements
  for insert to authenticated
  with check (public.has_staff_role(array['owner','admin','inventory_manager','cashier']));

drop policy if exists "staff_manage_stock_counts" on public.stock_counts;
create policy "staff_manage_stock_counts" on public.stock_counts
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager']));

-- ERP Admin Operations
drop policy if exists "admin_manage_suppliers" on public.suppliers;
create policy "admin_manage_suppliers" on public.suppliers
  for all to authenticated
  using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists "admin_manage_purchase_orders" on public.purchase_orders;
create policy "admin_manage_purchase_orders" on public.purchase_orders
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','inventory_manager']))
  with check (public.has_staff_role(array['owner','admin','inventory_manager']));

drop policy if exists "staff_manage_returns" on public.returns;
create policy "staff_manage_returns" on public.returns
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

drop policy if exists "staff_manage_expenses" on public.expenses;
create policy "staff_manage_expenses" on public.expenses
  for all to authenticated
  using (public.has_staff_role(array['owner','admin','cashier']))
  with check (public.has_staff_role(array['owner','admin','cashier']));

drop policy if exists "staff_insert_audit_logs" on public.audit_logs;
create policy "staff_insert_audit_logs" on public.audit_logs
  for insert to authenticated
  with check (public.is_active_staff());
drop policy if exists "admin_read_audit_logs" on public.audit_logs;
create policy "admin_read_audit_logs" on public.audit_logs
  for select to authenticated
  using (public.is_owner_or_admin());

-- 7. Atomic & Authorized RPC Functions

-- Staff-only Atomic Stock Adjustment
create or replace function public.adjust_product_stock_atomic(p_product_id text, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_stock integer;
begin
  if not public.has_staff_role(array['owner','admin','inventory_manager','cashier']) then
    raise exception 'Unauthorized stock adjustment';
  end if;

  if p_product_id is null or trim(p_product_id) = '' or p_delta is null then
    raise exception 'Invalid stock adjustment parameters';
  end if;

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

  if not found then
    raise exception 'Product not found: %', p_product_id;
  end if;

  return next_stock;
end;
$$;

-- Hardened Poll Voting (Option validation, active/expiry checks & server-side deduplication)
drop function if exists public.vote_in_poll(text, text);
drop function if exists public.vote_in_poll(text, text, text);
create or replace function public.vote_in_poll(
  p_poll_id text,
  p_option_id text,
  p_voter_token text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_data jsonb;
  updated_options jsonb;
  updated_data jsonb;
  effective_voter text;
  option_exists boolean;
  inserted_count integer;
begin
  effective_voter := coalesce(
    'uid:' || auth.uid()::text,
    nullif(trim(coalesce(p_voter_token, '')), '')
  );

  if effective_voter is null or char_length(effective_voter) < 8 then
    raise exception 'Valid voter token required';
  end if;

  select data into current_data
  from public.polls
  where id = p_poll_id and active = true
  for update;

  if current_data is null then
    return null;
  end if;

  if coalesce(nullif(current_data->>'endsAt', ''), '') <> '' then
    if (current_data->>'endsAt')::date < current_date then
      raise exception 'Poll has ended';
    end if;
  end if;

  select exists (
    select 1
    from jsonb_array_elements(coalesce(current_data->'options', '[]'::jsonb)) as opt
    where opt->>'id' = p_option_id
  ) into option_exists;

  if not option_exists then
    raise exception 'Invalid poll option';
  end if;

  insert into public.poll_votes (poll_id, voter_token, option_id)
  values (p_poll_id, left(effective_voter, 128), p_option_id)
  on conflict (poll_id, voter_token) do nothing;

  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then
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

-- Public Exact-Match Order Tracking RPC (prevents bulk table scraping)
create or replace function public.track_order_public(p_order_number text, p_phone_last4 text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  clean_num text;
  clean_last4 text;
  result_data jsonb;
begin
  clean_num := upper(trim(coalesce(p_order_number, '')));
  clean_last4 := right(regexp_replace(coalesce(p_phone_last4, ''), '\D', '', 'g'), 4);

  if clean_num = '' or char_length(clean_last4) < 4 then
    return null;
  end if;

  select data into result_data
  from public.order_tracking
  where upper(order_number) = clean_num
    and phone_last4 = clean_last4
  limit 1;

  return result_data;
end;
$$;

-- Public Coupon Code Validator RPC (prevents listing all coupon codes)
create or replace function public.validate_coupon_public(
  p_code text,
  p_subtotal numeric,
  p_store_id text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  clean_code text;
  coupon_row jsonb;
  v_usage_limit integer;
  v_times_used integer;
  v_min_order numeric;
  v_discount_type text;
  v_discount_val numeric;
  v_max_discount numeric;
  v_end_date text;
  v_discount numeric := 0;
begin
  clean_code := upper(trim(coalesce(p_code, '')));
  if clean_code = '' then
    return jsonb_build_object('valid', false, 'discount', 0, 'message', 'يرجى إدخال كود الكوبون');
  end if;

  select data into coupon_row
  from public.coupons
  where active = true
    and upper(coalesce(data->>'code', '')) = clean_code
  limit 1;

  if coupon_row is null or coalesce((coupon_row->>'active')::boolean, false) = false then
    return jsonb_build_object('valid', false, 'discount', 0, 'message', 'كوبون الخصم غير صحيح أو منتهي الصلاحية');
  end if;

  v_end_date := nullif(trim(coalesce(coupon_row->>'endDate', '')), '');
  if v_end_date is not null and v_end_date::date < current_date then
    return jsonb_build_object('valid', false, 'discount', 0, 'message', 'انتهت صلاحية هذا الكوبون');
  end if;

  v_usage_limit := coalesce((coupon_row->>'usageLimit')::int, 0);
  v_times_used := coalesce((coupon_row->>'timesUsed')::int, 0);
  if v_usage_limit > 0 and v_times_used >= v_usage_limit then
    return jsonb_build_object('valid', false, 'discount', 0, 'message', 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون');
  end if;

  v_min_order := coalesce((coupon_row->>'minOrder')::numeric, 0);
  if coalesce(p_subtotal, 0) < v_min_order then
    return jsonb_build_object('valid', false, 'discount', 0, 'message', 'الحد الأدنى لاستخدام هذا الكوبون هو ' || v_min_order::text);
  end if;

  if jsonb_typeof(coupon_row->'applicableStores') = 'array'
     and jsonb_array_length(coupon_row->'applicableStores') > 0
     and p_store_id is not null then
    if not exists (
      select 1 from jsonb_array_elements_text(coupon_row->'applicableStores') s where s = p_store_id
    ) then
      return jsonb_build_object('valid', false, 'discount', 0, 'message', 'هذا الكوبون غير متاح لهذا القسم');
    end if;
  end if;

  v_discount_type := coalesce(coupon_row->>'discountType', 'fixed');
  v_discount_val := coalesce((coupon_row->>'discountValue')::numeric, 0);
  v_max_discount := nullif(coalesce(coupon_row->>'maxDiscount', ''), '')::numeric;

  if v_discount_type = 'percentage' then
    v_discount := round((coalesce(p_subtotal, 0) * v_discount_val) / 100.0, 2);
    if v_max_discount is not null and v_discount > v_max_discount then
      v_discount := v_max_discount;
    end if;
  elsif v_discount_type = 'fixed' then
    v_discount := least(coalesce(p_subtotal, 0), v_discount_val);
  end if;

  return jsonb_build_object(
    'valid', true,
    'discount', v_discount,
    'message', 'تم تفعيل الكوبون بنجاح!',
    'coupon', jsonb_build_object(
      'id', coupon_row->>'id',
      'code', coupon_row->>'code',
      'discountType', v_discount_type,
      'discountValue', v_discount_val,
      'minOrder', v_min_order,
      'maxDiscount', v_max_discount,
      'active', true
    )
  );
end;
$$;

-- Public Product Review Submission RPC (verifies purchase server-side without exposing customerPhone)
create or replace function public.submit_product_review_public(
  p_product_id text,
  p_customer_name text,
  p_rating integer,
  p_comment text,
  p_customer_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text;
  clean_comment text;
  clean_phone text;
  clamped_rating integer;
  is_verified boolean := false;
  review_id text;
  now_ts text;
  review_payload jsonb;
begin
  clean_name := left(trim(coalesce(p_customer_name, '')), 120);
  clean_comment := left(trim(coalesce(p_comment, '')), 1500);
  clean_phone := regexp_replace(coalesce(p_customer_phone, ''), '\D', '', 'g');
  clamped_rating := greatest(1, least(5, coalesce(p_rating, 5)));

  if trim(coalesce(p_product_id, '')) = '' or clean_name = '' or clean_comment = '' then
    raise exception 'Review fields are required';
  end if;

  if not exists (select 1 from public.products where id = p_product_id and status = 'active') then
    raise exception 'Product not found';
  end if;

  if char_length(clean_phone) >= 7 then
    select exists (
      select 1
      from public.orders o,
           jsonb_array_elements(coalesce(o.data->'items', '[]'::jsonb)) as item
      where right(regexp_replace(o.customer_phone, '\D', '', 'g'), 7) = right(clean_phone, 7)
        and item->>'productId' = p_product_id
    ) into is_verified;
  end if;

  review_id := 'rev-' || replace(gen_random_uuid()::text, '-', '');
  now_ts := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

  review_payload := jsonb_build_object(
    'id', review_id,
    'productId', p_product_id,
    'customerName', clean_name,
    'rating', clamped_rating,
    'comment', clean_comment,
    'verifiedPurchase', is_verified,
    'createdAt', now_ts
  );

  perform set_config('albasha.verified_review_rpc', 'true', true);
  insert into public.reviews (id, product_id, rating, data, created_at)
  values (review_id, p_product_id, clamped_rating, review_payload, now());

  return review_payload;
end;
$$;

-- Atomic Server-Validated Online Checkout RPC (replaces open anon inserts on orders/deliveries/customers/movements)
create or replace function public.submit_online_order_atomic(
  p_order jsonb,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_order jsonb;
  v_clean_idem text;
  v_cust_name text;
  v_cust_phone text;
  v_phone_digits text;
  v_phone_last4 text;
  v_cust_addr text;
  v_cust_city text;
  v_cust_area text;
  v_cust_notes text;
  v_cust_loc jsonb;
  v_pay_method text;
  v_wallet_name text;
  v_transfer_ref text;
  v_transfer_receipt text;
  v_coupon_code text;
  v_requested_points integer;
  v_settings jsonb := '{}'::jsonb;
  v_items_in jsonb;
  v_item jsonb;
  v_items_out jsonb := '[]'::jsonb;
  v_prod_row public.products%rowtype;
  v_variant jsonb;
  v_variant_id text;
  v_qty integer;
  v_unit_price numeric;
  v_cost_price numeric;
  v_line_total numeric;
  v_item_name text;
  v_allow_backorder boolean;
  v_curr_stock integer;
  v_next_stock integer;
  v_updated_variants jsonb;
  v_subtotal numeric := 0;
  v_coupon_discount numeric := 0;
  v_free_ship_coupon boolean := false;
  v_coupon_row public.coupons%rowtype;
  v_coupon_res jsonb;
  v_shipping_fee numeric := 0;
  v_default_ship numeric := 1500;
  v_free_thresh numeric := 50000;
  v_zone_fee numeric;
  v_cust_row public.customers%rowtype;
  v_cust_exists boolean := false;
  v_cust_id text;
  v_loyalty_ratio numeric := 1000;
  v_redeem_ratio numeric := 10;
  v_loyalty_cfg jsonb := '{}'::jsonb;
  v_loyalty_enabled boolean := true;
  v_earn_spend numeric := 1000;
  v_earn_points_step numeric := 1;
  v_min_order_earn numeric := 0;
  v_min_order_redeem numeric := 0;
  v_min_points_redeem integer := 1;
  v_max_redeem_pct numeric := 100;
  v_welcome_bonus integer := 0;
  v_allow_with_coupons boolean := true;
  v_earn_on_shipping boolean := false;
  v_tier_multiplier numeric := 1;
  v_silver_min numeric := 40000;
  v_gold_min numeric := 100000;
  v_vip_min numeric := 250000;
  v_eligible_earn_amount numeric := 0;
  v_cust_tier text := 'bronze';
  v_actual_points_used integer := 0;
  v_loyalty_discount numeric := 0;
  v_total numeric := 0;
  v_earned_points integer := 0;
  v_new_spent numeric;
  v_new_orders_count integer;
  v_new_points integer;
  v_new_tier text;
  v_order_id text;
  v_order_number text;
  v_delivery_otp text;
  v_pay_verif text;
  v_now_iso text;
  v_today text;
  v_timeline jsonb;
  v_order_doc jsonb;
  v_tracking_doc jsonb;
  v_delivery_id text;
  v_delivery_doc jsonb;
  v_mov_id text;
  v_mov_doc jsonb;
  v_first_store text := 'perfume';
  v_idx integer := 0;
begin
  v_clean_idem := nullif(trim(coalesce(p_idempotency_key, '')), '');
  if v_clean_idem is not null then
    select data into v_existing_order
    from public.orders
    where idempotency_key = v_clean_idem
    limit 1;
    if v_existing_order is not null then
      return jsonb_build_object('order', v_existing_order, 'idempotent', true);
    end if;
  end if;

  v_cust_name := left(trim(coalesce(p_order->>'customerName', '')), 120);
  v_cust_phone := left(trim(coalesce(p_order->>'customerPhone', '')), 40);
  v_phone_digits := regexp_replace(v_cust_phone, '\D', '', 'g');
  v_phone_last4 := coalesce(nullif(right(v_phone_digits, 4), ''), '0000');
  v_cust_addr := left(trim(coalesce(p_order->>'customerAddress', '')), 300);
  v_cust_city := left(coalesce(nullif(trim(p_order->>'customerCity'), ''), 'عدن'), 80);
  v_cust_area := left(coalesce(nullif(trim(p_order->>'customerArea'), ''), v_cust_city), 120);
  v_cust_notes := nullif(left(trim(coalesce(p_order->>'customerNotes', '')), 500), '');
  v_cust_loc := case when jsonb_typeof(p_order->'customerLocation') = 'object' then p_order->'customerLocation' else null end;

  if v_cust_name = '' or char_length(v_phone_digits) < 6 or v_cust_addr = '' then
    raise exception 'بيانات العميل والعنوان والهاتف غير مكتملة';
  end if;

  v_items_in := p_order->'items';
  if v_items_in is null or jsonb_typeof(v_items_in) <> 'array' or jsonb_array_length(v_items_in) = 0 then
    raise exception 'سلة المشتريات فارغة';
  end if;

  select coalesce(data, '{}'::jsonb) into v_settings
  from public.app_settings where id = 'global';
  v_default_ship := coalesce((v_settings->>'defaultShippingFee')::numeric, 1500);
  v_free_thresh := coalesce((v_settings->>'freeShippingThreshold')::numeric, 50000);
  v_loyalty_ratio := greatest(1, coalesce((v_settings->>'loyaltyPointsRatio')::numeric, 1000));
  v_redeem_ratio := greatest(0.1, coalesce((v_settings->>'loyaltyRedeemRatio')::numeric, 10));
  v_loyalty_cfg := coalesce(v_settings->'loyaltyConfig', '{}'::jsonb);
  v_loyalty_enabled := coalesce((v_loyalty_cfg->>'enabled')::boolean, true);
  v_earn_spend := greatest(1, coalesce((v_loyalty_cfg->>'earnSpendAmount')::numeric, v_loyalty_ratio));
  v_earn_points_step := greatest(1, coalesce((v_loyalty_cfg->>'earnPointsPerStep')::numeric, 1));
  v_redeem_ratio := greatest(0.1, coalesce((v_loyalty_cfg->>'redeemPointValue')::numeric, v_redeem_ratio));
  v_min_order_earn := greatest(0, coalesce((v_loyalty_cfg->>'minOrderToEarn')::numeric, 0));
  v_min_order_redeem := greatest(0, coalesce((v_loyalty_cfg->>'minOrderToRedeem')::numeric, 0));
  v_min_points_redeem := greatest(1, coalesce((v_loyalty_cfg->>'minPointsToRedeem')::int, 1));
  v_max_redeem_pct := greatest(1, least(100, coalesce((v_loyalty_cfg->>'maxRedeemPercentOfOrder')::numeric, 100)));
  v_welcome_bonus := greatest(0, coalesce((v_loyalty_cfg->>'welcomeBonusPoints')::int, 0));
  v_allow_with_coupons := coalesce((v_loyalty_cfg->>'allowWithCoupons')::boolean, true);
  v_earn_on_shipping := coalesce((v_loyalty_cfg->>'earnOnShipping')::boolean, false);
  if jsonb_typeof(v_loyalty_cfg->'tiers') = 'array' then
    select coalesce((t->>'minTotalSpent')::numeric, 40000) into v_silver_min
    from jsonb_array_elements(v_loyalty_cfg->'tiers') t where t->>'id' = 'silver' limit 1;
    select coalesce((t->>'minTotalSpent')::numeric, 100000) into v_gold_min
    from jsonb_array_elements(v_loyalty_cfg->'tiers') t where t->>'id' = 'gold' limit 1;
    select coalesce((t->>'minTotalSpent')::numeric, 250000) into v_vip_min
    from jsonb_array_elements(v_loyalty_cfg->'tiers') t where t->>'id' = 'vip' limit 1;
  end if;

  v_now_iso := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_today := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_order_id := 'order-' || replace(gen_random_uuid()::text, '-', '');
  v_order_number := 'ORD-' || to_char(clock_timestamp(), 'YYMMDDHH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
  v_delivery_otp := lpad((floor(1000 + random() * 9000))::int::text, 4, '0');

  -- Lock and price every cart item authoritatively from public.products
  for v_item in select * from jsonb_array_elements(v_items_in) loop
    v_idx := v_idx + 1;
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    if v_qty <= 0 or v_qty > 500 then
      raise exception 'كمية المنتج غير صالحة';
    end if;

    select * into v_prod_row
    from public.products
    where id = v_item->>'productId'
    for update;

    if not found or v_prod_row.status <> 'active' then
      raise exception 'المنتج غير متوفر حالياً (%)', coalesce(v_item->>'nameAr', v_item->>'productId');
    end if;

    if v_idx = 1 and nullif(v_prod_row.store_id, '') is not null then
      v_first_store := v_prod_row.store_id;
    end if;

    v_allow_backorder := coalesce((v_prod_row.data->>'allowBackorder')::boolean, false);
    v_variant_id := nullif(trim(coalesce(v_item->>'variantId', '')), '');
    v_variant := null;

    if v_variant_id is not null and jsonb_typeof(v_prod_row.data->'variants') = 'array' then
      select v into v_variant
      from jsonb_array_elements(v_prod_row.data->'variants') v
      where v->>'id' = v_variant_id
      limit 1;
    end if;

    if v_variant is not null then
      v_curr_stock := coalesce((v_variant->>'stock')::int, v_prod_row.stock);
      v_unit_price := coalesce((v_variant->>'price')::numeric, (v_prod_row.data->>'sellingPrice')::numeric, 0);
      v_cost_price := coalesce((v_variant->>'costPrice')::numeric, (v_prod_row.data->>'costPrice')::numeric, 0);
      v_item_name := coalesce(v_prod_row.data->>'nameAr', 'منتج') || ' (' || coalesce(v_variant->>'title', '') || ')';
    else
      v_curr_stock := coalesce(v_prod_row.stock, 0);
      v_unit_price := coalesce((v_prod_row.data->>'sellingPrice')::numeric, 0);
      v_cost_price := coalesce((v_prod_row.data->>'costPrice')::numeric, 0);
      v_item_name := coalesce(v_prod_row.data->>'nameAr', 'منتج');
    end if;

    if not v_allow_backorder and v_prod_row.stock < v_qty then
      raise exception 'الكمية المطلوبة من "%" غير متوفرة حالياً (المتوفر: %)', v_item_name, v_prod_row.stock;
    end if;
    if v_variant is not null and not v_allow_backorder and v_curr_stock < v_qty then
      raise exception 'الكمية المطلوبة من "%" غير متوفرة حالياً (المتوفر: %)', v_item_name, v_curr_stock;
    end if;

    v_next_stock := greatest(0, v_prod_row.stock - v_qty);
    if v_variant is not null and jsonb_typeof(v_prod_row.data->'variants') = 'array' then
      select jsonb_agg(
        case
          when v->>'id' = v_variant_id
          then jsonb_set(v, '{stock}', to_jsonb(greatest(0, coalesce((v->>'stock')::int, 0) - v_qty)))
          else v
        end
      ) into v_updated_variants
      from jsonb_array_elements(v_prod_row.data->'variants') v;

      update public.products
      set
        stock = v_next_stock,
        data = jsonb_set(
          jsonb_set(
            jsonb_set(data, '{variants}', coalesce(v_updated_variants, '[]'::jsonb)),
            '{stock}', to_jsonb(v_next_stock)
          ),
          '{updatedAt}', to_jsonb(v_now_iso)
        ),
        updated_at = now()
      where id = v_prod_row.id;
    else
      update public.products
      set
        stock = v_next_stock,
        data = jsonb_set(
          jsonb_set(data, '{stock}', to_jsonb(v_next_stock)),
          '{updatedAt}', to_jsonb(v_now_iso)
        ),
        updated_at = now()
      where id = v_prod_row.id;
    end if;

    v_mov_id := 'mov-' || replace(gen_random_uuid()::text, '-', '');
    v_mov_doc := jsonb_build_object(
      'id', v_mov_id,
      'productId', v_prod_row.id,
      'productName', v_prod_row.data->>'nameAr',
      'type', 'online_order',
      'quantity', -v_qty,
      'beforeStock', v_prod_row.stock,
      'afterStock', v_next_stock,
      'reason', 'طلب إلكتروني ' || v_order_number,
      'userName', 'متجر عالم الباشا',
      'referenceId', v_order_id,
      'date', v_now_iso
    );
    insert into public.inventory_movements (id, product_id, data, created_at)
    values (v_mov_id, v_prod_row.id, v_mov_doc, now());

    v_line_total := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    v_items_out := v_items_out || jsonb_build_array(
      jsonb_strip_nulls(jsonb_build_object(
        'productId', v_prod_row.id,
        'variantId', v_variant_id,
        'nameAr', v_item_name,
        'storeId', v_prod_row.store_id,
        'quantity', v_qty,
        'unitPrice', v_unit_price,
        'costPrice', v_cost_price,
        'totalPrice', v_line_total,
        'image', v_prod_row.data->>'mainImage'
      ))
    );
  end loop;

  -- Authoritative coupon validation & usage increment
  v_coupon_code := upper(nullif(trim(coalesce(p_order->>'couponCode', '')), ''));
  if v_coupon_code is not null then
    select * into v_coupon_row
    from public.coupons
    where active = true and upper(coalesce(data->>'code', '')) = v_coupon_code
    for update;

    if found then
      v_coupon_res := public.validate_coupon_public(v_coupon_code, v_subtotal, null);
      if coalesce((v_coupon_res->>'valid')::boolean, false) then
        v_coupon_discount := coalesce((v_coupon_res->>'discount')::numeric, 0);
        if (v_coupon_row.data->>'discountType') = 'free_shipping' then
          v_free_ship_coupon := true;
        end if;
        update public.coupons
        set
          data = jsonb_set(data, '{timesUsed}', to_jsonb(coalesce((data->>'timesUsed')::int, 0) + 1)),
          updated_at = now()
        where id = v_coupon_row.id;
      else
        v_coupon_code := null;
      end if;
    else
      v_coupon_code := null;
    end if;
  end if;

  -- Authoritative shipping fee from app_settings zones
  select (z->>'deliveryFee')::numeric into v_zone_fee
  from jsonb_array_elements(coalesce(v_settings->'shippingZones', '[]'::jsonb)) z
  where coalesce((z->>'isActive')::boolean, true) = true
    and z->>'zoneName' = v_cust_area
  limit 1;

  if v_free_ship_coupon or (v_subtotal >= v_free_thresh and v_subtotal > 0) or coalesce(v_zone_fee, v_default_ship) = 0 then
    v_shipping_fee := 0;
  else
    v_shipping_fee := coalesce(v_zone_fee, v_default_ship);
  end if;

  -- Match or safely provision Customer CRM record
  select * into v_cust_row
  from public.customers
  where char_length(regexp_replace(phone, '\D', '', 'g')) >= 6
    and right(regexp_replace(phone, '\D', '', 'g'), 7) = right(v_phone_digits, 7)
  limit 1
  for update;

  v_cust_exists := found;
  v_requested_points := greatest(0, coalesce((p_order->>'loyaltyPointsUsed')::int, 0));
  if v_cust_exists then
    v_cust_id := v_cust_row.id;
    v_cust_tier := coalesce(nullif(v_cust_row.data->>'tier', ''), 'bronze');
    if v_loyalty_enabled
      and v_requested_points > 0
      and coalesce((v_cust_row.data->>'loyaltyPoints')::int, 0) >= v_min_points_redeem
      and v_subtotal >= v_min_order_redeem
      and (v_allow_with_coupons or v_coupon_code is null)
    then
      v_actual_points_used := least(v_requested_points, greatest(0, coalesce((v_cust_row.data->>'loyaltyPoints')::int, 0)));
      v_loyalty_discount := least(
        greatest(0, v_subtotal - v_coupon_discount),
        floor(greatest(0, v_subtotal - v_coupon_discount) * v_max_redeem_pct / 100),
        floor(v_actual_points_used * v_redeem_ratio)
      );
      if v_loyalty_discount > 0 then
        v_actual_points_used := least(
          greatest(0, coalesce((v_cust_row.data->>'loyaltyPoints')::int, 0)),
          ceil(v_loyalty_discount / greatest(0.1, v_redeem_ratio))::int
        );
      else
        v_actual_points_used := 0;
      end if;
    end if;
  else
    v_cust_id := 'cust-' || replace(gen_random_uuid()::text, '-', '');
    v_cust_tier := 'bronze';
  end if;

  if jsonb_typeof(v_loyalty_cfg->'tiers') = 'array' then
    select coalesce((t->>'earnMultiplier')::numeric, 1) into v_tier_multiplier
    from jsonb_array_elements(v_loyalty_cfg->'tiers') t
    where t->>'id' = v_cust_tier
    limit 1;
    v_tier_multiplier := greatest(0.5, coalesce(v_tier_multiplier, 1));
  end if;

  v_total := greatest(0, v_subtotal - v_coupon_discount - v_loyalty_discount + v_shipping_fee);
  if v_loyalty_enabled and v_subtotal >= v_min_order_earn then
    v_eligible_earn_amount := case when v_earn_on_shipping then v_total else greatest(0, v_total - v_shipping_fee) end;
    v_earned_points := floor(floor(v_eligible_earn_amount / v_earn_spend) * v_earn_points_step * v_tier_multiplier)::int;
    if not v_cust_exists or coalesce((v_cust_row.data->>'ordersCount')::int, 0) = 0 then
      v_earned_points := v_earned_points + v_welcome_bonus;
    end if;
  else
    v_earned_points := 0;
  end if;

  if v_cust_exists then
    v_new_orders_count := coalesce((v_cust_row.data->>'ordersCount')::int, 0) + 1;
    v_new_spent := coalesce((v_cust_row.data->>'totalSpent')::numeric, 0) + v_total;
    v_new_points := greatest(0, coalesce((v_cust_row.data->>'loyaltyPoints')::int, 0) - v_actual_points_used + v_earned_points);
    v_new_tier := case
      when v_new_spent >= v_vip_min then 'vip'
      when v_new_spent >= v_gold_min then 'gold'
      when v_new_spent >= v_silver_min then 'silver'
      else 'bronze'
    end;
    update public.customers
    set
      data = jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(
                jsonb_set(v_cust_row.data, '{ordersCount}', to_jsonb(v_new_orders_count)),
                '{totalSpent}', to_jsonb(v_new_spent)
              ),
              '{averageOrderValue}', to_jsonb(round(v_new_spent / greatest(1, v_new_orders_count)))
            ),
            '{loyaltyPoints}', to_jsonb(v_new_points)
          ),
          '{tier}', to_jsonb(v_new_tier)
        ),
        '{lastOrderDate}', to_jsonb(v_today)
      ),
      updated_at = now()
    where id = v_cust_id;
  else
    v_new_tier := case
      when v_total >= v_vip_min then 'vip'
      when v_total >= v_gold_min then 'gold'
      when v_total >= v_silver_min then 'silver'
      else 'bronze'
    end;
    insert into public.customers (id, phone, data, updated_at)
    values (
      v_cust_id,
      v_cust_phone,
      jsonb_build_object(
        'id', v_cust_id,
        'name', v_cust_name,
        'phone', v_cust_phone,
        'address', v_cust_addr,
        'city', v_cust_city,
        'area', v_cust_area,
        'ordersCount', 1,
        'totalSpent', v_total,
        'averageOrderValue', v_total,
        'loyaltyPoints', v_earned_points,
        'tier', v_new_tier,
        'walletBalance', 0,
        'preferredStoreId', v_first_store,
        'tags', jsonb_build_array('طلب جديد'),
        'lastOrderDate', v_today,
        'createdAt', v_today
      ),
      now()
    );
  end if;

  v_pay_method := case
    when (p_order->>'paymentMethod') in ('cash_on_delivery', 'wallet', 'bank_transfer')
    then p_order->>'paymentMethod'
    else 'cash_on_delivery'
  end;
  v_wallet_name := nullif(left(trim(coalesce(p_order->>'walletName', '')), 100), '');
  v_transfer_ref := nullif(left(trim(coalesce(p_order->>'transferReference', '')), 120), '');
  v_transfer_receipt := nullif(trim(coalesce(p_order->>'transferReceiptUrl', '')), '');
  if v_transfer_receipt is not null then
    if v_transfer_receipt ~* '^(receipt-ref://|https?://)' then
      v_transfer_receipt := left(v_transfer_receipt, 500);
    elsif v_transfer_receipt ~* '^data:image/(webp|jpeg|jpg|png);base64,' then
      v_transfer_receipt := left(v_transfer_receipt, 160000);
    else
      v_transfer_receipt := null;
    end if;
  end if;

  v_pay_verif := case
    when v_pay_method in ('wallet', 'bank_transfer') and (v_transfer_ref is not null or v_transfer_receipt is not null)
    then 'pending_review'
    else 'not_required'
  end;

  v_timeline := jsonb_build_array(
    jsonb_build_object(
      'status', 'pending',
      'timestamp', v_now_iso,
      'userName', 'العميل',
      'note', 'تم إنشاء الطلب بنجاح وهو قيد التأكيد والمراجعة'
    )
  );

  v_order_doc := jsonb_strip_nulls(jsonb_build_object(
    'id', v_order_id,
    'orderNumber', v_order_number,
    'customerId', v_cust_id,
    'customerName', v_cust_name,
    'customerPhone', v_cust_phone,
    'customerAddress', v_cust_addr,
    'customerCity', v_cust_city,
    'customerArea', v_cust_area,
    'customerNotes', v_cust_notes,
    'customerLocation', v_cust_loc,
    'items', v_items_out,
    'subtotal', v_subtotal,
    'discount', v_coupon_discount + v_loyalty_discount,
    'loyaltyPointsUsed', v_actual_points_used,
    'loyaltyDiscount', v_loyalty_discount,
    'couponCode', v_coupon_code,
    'shippingFee', v_shipping_fee,
    'total', v_total,
    'status', 'pending',
    'paymentMethod', v_pay_method,
    'paymentStatus', 'unpaid',
    'walletName', v_wallet_name,
    'transferReference', v_transfer_ref,
    'transferReceiptUrl', v_transfer_receipt,
    'paymentVerificationStatus', v_pay_verif,
    'deliveryOtp', v_delivery_otp,
    'timeline', v_timeline,
    'createdAt', v_now_iso,
    'updatedAt', v_now_iso
  ));

  insert into public.orders (id, order_number, status, customer_phone, idempotency_key, data, created_at, updated_at)
  values (v_order_id, v_order_number, 'pending', v_cust_phone, v_clean_idem, v_order_doc, now(), now());

  -- Non-PII tracking snapshot
  v_tracking_doc := jsonb_build_object(
    'orderNumber', v_order_number,
    'phoneLast4', v_phone_last4,
    'status', 'pending',
    'customerArea', v_cust_area,
    'total', v_total,
    'paymentMethod', v_pay_method,
    'paymentStatus', 'unpaid',
    'paymentVerificationStatus', v_pay_verif,
    'timeline', v_timeline,
    'itemsSummary', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'nameAr', it->>'nameAr',
        'quantity', (it->>'quantity')::int,
        'totalPrice', (it->>'totalPrice')::numeric
      )), '[]'::jsonb)
      from jsonb_array_elements(v_items_out) it
    ),
    'createdAt', v_now_iso,
    'updatedAt', v_now_iso
  );

  insert into public.order_tracking (order_number, phone_last4, data, updated_at)
  values (v_order_number, v_phone_last4, v_tracking_doc, now())
  on conflict (order_number) do update set
    phone_last4 = excluded.phone_last4,
    data = excluded.data,
    updated_at = now();

  -- Delivery dispatch record
  v_delivery_id := 'del-' || replace(gen_random_uuid()::text, '-', '');
  v_delivery_doc := jsonb_build_object(
    'id', v_delivery_id,
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'driverName', 'في انتظار التعيين',
    'driverPhone', '',
    'status', 'waiting',
    'address', trim(v_cust_city || ' - ' || v_cust_area || ' ' || v_cust_addr),
    'customerName', v_cust_name,
    'customerPhone', v_cust_phone,
    'deliveryFee', v_shipping_fee,
    'updatedAt', v_now_iso
  );

  insert into public.deliveries (id, order_id, status, data, updated_at)
  values (v_delivery_id, v_order_id, 'waiting', v_delivery_doc, now());

  return jsonb_build_object('order', v_order_doc, 'tracking', v_tracking_doc, 'idempotent', false);
end;
$$;

-- RPC Execute Grants (Strict Least Privilege)
revoke all on function public.adjust_product_stock_atomic(text, integer) from public, anon;
grant execute on function public.adjust_product_stock_atomic(text, integer) to authenticated;

revoke all on function public.vote_in_poll(text, text, text) from public;
grant execute on function public.vote_in_poll(text, text, text) to anon, authenticated;

revoke all on function public.track_order_public(text, text) from public;
grant execute on function public.track_order_public(text, text) to anon, authenticated;

revoke all on function public.validate_coupon_public(text, numeric, text) from public;
grant execute on function public.validate_coupon_public(text, numeric, text) to anon, authenticated;

revoke all on function public.submit_product_review_public(text, text, integer, text, text) from public;
grant execute on function public.submit_product_review_public(text, text, integer, text, text) to anon, authenticated;

revoke all on function public.submit_online_order_atomic(jsonb, text) from public;
grant execute on function public.submit_online_order_atomic(jsonb, text) to anon, authenticated;

-- 8. Separated Storage Buckets: Public Catalog Media & Private Transfer Receipts

-- 8A. Public Storefront Media Bucket (Products & Banners)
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
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "public_read_albasha_media" on storage.objects;
create policy "public_read_albasha_media" on storage.objects
  for select to public
  using (bucket_id = 'albasha-media' and name not like 'receipts/%');

drop policy if exists "upload_albasha_media" on storage.objects;
drop policy if exists "staff_upload_albasha_media" on storage.objects;
create policy "staff_upload_albasha_media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'albasha-media'
    and (name like 'products/%' or name like 'banners/%')
    and name not like '%..%'
    and public.has_staff_role(array['owner','admin','inventory_manager','cashier'])
  );

drop policy if exists "staff_delete_albasha_media" on storage.objects;
create policy "staff_delete_albasha_media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'albasha-media' and public.is_owner_or_admin());

-- 8B. Private Transfer Receipts Bucket (Write-only for checkout customers; Read-only for Finance/Order Staff)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'albasha-receipts',
  'albasha-receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "customer_upload_albasha_receipts" on storage.objects;
create policy "customer_upload_albasha_receipts" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'albasha-receipts'
    and name like 'receipts/%'
    and name not like '%..%'
  );

drop policy if exists "staff_read_albasha_receipts" on storage.objects;
create policy "staff_read_albasha_receipts" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'albasha-receipts'
    and public.has_staff_role(array['owner','admin','cashier'])
  );

drop policy if exists "staff_delete_albasha_receipts" on storage.objects;
create policy "staff_delete_albasha_receipts" on storage.objects
  for delete to authenticated
  using (bucket_id = 'albasha-receipts' and public.is_owner_or_admin());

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

-- 10. Safe Idempotent Backfill for Existing Auth Users Created Prior to Schema Setup
insert into public.profiles (
  id, email, display_name, role, active, phone, avatar, store_id, store_ids
)
select
  u.id,
  lower(coalesce(u.email, '')),
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(u.email, 'user'), '@', 1)
  ),
  case
    when lower(coalesce(u.email, '')) = 'almohmodeaihym@gmail.com'
      and (u.email_confirmed_at is not null or u.confirmed_at is not null or coalesce(u.raw_app_meta_data->>'provider', '') = 'google')
    then 'owner'
    else null
  end,
  true,
  coalesce(u.phone, ''),
  coalesce(u.raw_user_meta_data->>'avatar_url', ''),
  'all',
  case
    when lower(coalesce(u.email, '')) = 'almohmodeaihym@gmail.com'
      and (u.email_confirmed_at is not null or u.confirmed_at is not null or coalesce(u.raw_app_meta_data->>'provider', '') = 'google')
    then '["shisha","vape","perfume","boutique","pets"]'::jsonb
    else '[]'::jsonb
  end
from auth.users u
on conflict (id) do update set
  email = excluded.email,
  role = case
    when lower(excluded.email) = 'almohmodeaihym@gmail.com' and excluded.role = 'owner' then 'owner'
    else public.profiles.role
  end,
  store_ids = case
    when lower(excluded.email) = 'almohmodeaihym@gmail.com' and excluded.role = 'owner'
    then '["shisha","vape","perfume","boutique","pets"]'::jsonb
    else public.profiles.store_ids
  end,
  updated_at = now();

-- Revoke previous bootstrap owner role cleanly once ownership is transferred
update public.profiles
set role = null, store_ids = '[]'::jsonb, updated_at = now()
where lower(email) in ('skandermahyoub@gmail.com', 'almohmodeihym@gmail.com')
  and role = 'owner'
  and exists (
    select 1 from public.profiles where lower(email) = 'almohmodeaihym@gmail.com' and role = 'owner'
  );
