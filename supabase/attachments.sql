-- Imágenes adjuntas en el chat: bucket privado; cada usuario solo accede a su carpeta <user_id>/.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880, array['image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "attachments: subir propio" on storage.objects;
create policy "attachments: subir propio" on storage.objects
for insert to authenticated
with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "attachments: ver propio" on storage.objects;
create policy "attachments: ver propio" on storage.objects
for select to authenticated
using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "attachments: borrar propio" on storage.objects;
create policy "attachments: borrar propio" on storage.objects
for delete to authenticated
using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
