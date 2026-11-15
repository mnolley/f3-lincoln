-- Private Storage bucket for Reading Group cover images.
-- The site serves covers through /api/2nd-f/covers/[filename] using the
-- service role, so the bucket stays private and needs no storage policies.
-- Equivalent dashboard step: Storage > New bucket > name "reading-group-covers",
-- Public OFF, file size limit 5 MB, allowed types image/jpeg, image/png,
-- image/webp, image/gif.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reading-group-covers',
  'reading-group-covers',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
