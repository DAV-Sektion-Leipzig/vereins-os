-- Materialausleihe (spec.md MA v0.2, T4; Abschnitt 2.4; R15, A10): privater Bucket ma-photos für ein Foto je Material.
-- Pfad <material_id>/<uuid>.<ext>; lesen mit MA lesen, schreiben mit MA bearbeiten; keine Policy für anon.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ma-photos', 'ma-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy ma_photos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'ma-photos' and public.ad_has_level('MA', 'read'));

create policy ma_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ma-photos' and public.ad_has_level('MA', 'edit'));

create policy ma_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'ma-photos' and public.ad_has_level('MA', 'edit'))
  with check (bucket_id = 'ma-photos' and public.ad_has_level('MA', 'edit'));

create policy ma_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'ma-photos' and public.ad_has_level('MA', 'edit'));
