-- PHATDATAGENCY WEBSITE BUILDER
-- Migration bổ sung độc lập. Không thay đổi bảng orders, projects, profiles hay luồng thanh toán cũ.
-- Chạy một lần trong Supabase SQL Editor của project npsylbxggliczhtnzzgl.

begin;

create table if not exists public.builder_sites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Website chưa đặt tên',
  project_data jsonb not null default '{"pages":[]}'::jsonb,
  page_count integer not null default 1 check (page_count >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists builder_sites_owner_updated_idx
  on public.builder_sites(owner_id, updated_at desc);
alter table public.builder_sites enable row level security;
drop policy if exists "Builder owners read own sites" on public.builder_sites;
create policy "Builder owners read own sites" on public.builder_sites
  for select to authenticated using (owner_id = auth.uid());
drop policy if exists "Builder owners create own sites" on public.builder_sites;
create policy "Builder owners create own sites" on public.builder_sites
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "Builder owners update own sites" on public.builder_sites;
create policy "Builder owners update own sites" on public.builder_sites
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "Builder owners delete own sites" on public.builder_sites;
create policy "Builder owners delete own sites" on public.builder_sites
  for delete to authenticated using (owner_id = auth.uid());

create table if not exists public.builder_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  site_id uuid not null references public.builder_sites(id) on delete cascade,
  order_code text not null unique,
  order_type text not null check (order_type in ('design','export')),
  amount bigint not null check (amount > 0),
  page_count integer not null check (page_count >= 1),
  project_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','paid','cancelled','refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists builder_orders_owner_site_idx
  on public.builder_orders(owner_id, site_id, created_at desc);
alter table public.builder_orders enable row level security;
drop policy if exists "Builder owners read own orders" on public.builder_orders;
create policy "Builder owners read own orders" on public.builder_orders
  for select to authenticated using (owner_id = auth.uid());
drop policy if exists "Builder owners create own orders" on public.builder_orders;
create policy "Builder owners create own orders" on public.builder_orders
  for insert to authenticated with check (
    owner_id = auth.uid() and exists (
      select 1 from public.builder_sites s
      where s.id = site_id and s.owner_id = auth.uid()
    )
  );
-- Không cấp quyền update/delete cho client. Chỉ webhook chạy bằng service_role cập nhật paid_at/status.
drop policy if exists "Builder admins read all orders" on public.builder_orders;
create policy "Builder admins read all orders" on public.builder_orders
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  );

create table if not exists public.builder_domains (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  site_id uuid not null references public.builder_sites(id) on delete cascade,
  domain text not null,
  note text,
  status text not null default 'pending' check (status in ('pending','reviewing','connected','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists builder_domains_owner_created_idx
  on public.builder_domains(owner_id, created_at desc);
alter table public.builder_domains enable row level security;
drop policy if exists "Builder owners read own domain requests" on public.builder_domains;
create policy "Builder owners read own domain requests" on public.builder_domains
  for select to authenticated using (owner_id = auth.uid());
drop policy if exists "Builder owners submit own domain requests" on public.builder_domains;
create policy "Builder owners submit own domain requests" on public.builder_domains
  for insert to authenticated with check (
    owner_id = auth.uid() and exists (
      select 1 from public.builder_sites s
      where s.id = site_id and s.owner_id = auth.uid()
    )
  );
drop policy if exists "Builder admins read all domain requests" on public.builder_domains;
create policy "Builder admins read all domain requests" on public.builder_domains
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  );
drop policy if exists "Builder admins update domain requests" on public.builder_domains;
create policy "Builder admins update domain requests" on public.builder_domains
  for update to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  ) with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  );

-- Cấp quyền Data API rõ ràng; RLS phía trên vẫn giới hạn từng dòng theo owner_id.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.builder_sites to authenticated;
grant select, insert on public.builder_orders to authenticated;
grant select, insert, update on public.builder_domains to authenticated;

commit;
