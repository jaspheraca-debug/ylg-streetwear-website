-- YLG shared product photo storage setup
-- Run this entire script in Supabase Dashboard > SQL Editor.

-- 1) Table that connects each YLG product ID to its public image URL.
create table if not exists public.product_photos (
  product_id bigint primary key,
  image_url text not null,
  storage_path text not null,
  updated_at timestamptz not null default now()
);

alter table public.product_photos enable row level security;
grant select on public.product_photos to anon, authenticated;
grant insert, update, delete on public.product_photos to authenticated;

drop policy if exists "Anyone can view YLG product photos" on public.product_photos;
create policy "Anyone can view YLG product photos"
  on public.product_photos for select to anon, authenticated using (true);

drop policy if exists "YLG owner can manage product photos" on public.product_photos;
create policy "YLG owner can manage product photos"
  on public.product_photos for all to authenticated
  using (auth.uid() = 'd6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4'::uuid)
  with check (auth.uid() = 'd6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4'::uuid);

-- 2) Public bucket: visitors can view images; only the signed-in owner can upload/change/delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Public can view YLG product images" on storage.objects;
create policy "Public can view YLG product images"
  on storage.objects for select to public
  using (bucket_id = 'product-photos');

drop policy if exists "YLG owner can upload product images" on storage.objects;
create policy "YLG owner can upload product images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-photos' and owner_id = 'd6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4');

drop policy if exists "YLG owner can update product images" on storage.objects;
create policy "YLG owner can update product images"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-photos' and owner_id = 'd6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4')
  with check (bucket_id = 'product-photos' and owner_id = 'd6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4');

drop policy if exists "YLG owner can delete product images" on storage.objects;
create policy "YLG owner can delete product images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-photos' and owner_id = 'd6fb7ff1-e639-4a40-9fdf-f036d2d2bcf4');
