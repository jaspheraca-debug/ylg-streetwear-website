-- YLG checkout upgrade: customer delivery and payment fields.
-- Run once in Supabase Dashboard > SQL Editor.
-- This is additive: existing orders and policies are preserved.

alter table public.orders
  add column if not exists customer_name text,
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists province text,
  add column if not exists city text,
  add column if not exists barangay text,
  add column if not exists address text,
  add column if not exists delivery_notes text,
  add column if not exists payment_method text,
  add column if not exists payment_reference text,
  add column if not exists payment_status text;

-- The public shop can create orders; the owner dashboard reads and updates them
-- through the existing owner-authenticated policies configured for this project.
grant insert on public.orders to anon, authenticated;
grant select, update on public.orders to authenticated;
