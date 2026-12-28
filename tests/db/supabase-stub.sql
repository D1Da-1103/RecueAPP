-- Giả lập phần Supabase có sẵn mà migration cần tới. Chỉ dùng cho test.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
-- Migration chạy bằng role thường (không phải superuser), giống role postgres của Supabase.
create role migrator nologin;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'
);
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;

grant usage on schema auth to migrator, anon, authenticated, service_role;
grant references, trigger on auth.users to migrator;
grant usage, create on schema public to migrator;
grant usage on schema public to anon, authenticated, service_role;
-- PGlite không hỗ trợ "grant create on database", nên tạo sẵn schema private ở đây và
-- helpers.ts bỏ đúng câu "create schema private;" khi chạy migration.
create schema private authorization migrator;

-- Mặc định RỘNG như các project Supabase cũ, để test chứng minh migration có thu hồi quyền.
alter default privileges for role migrator in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role migrator in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role migrator in schema public
  grant execute on functions to anon, authenticated, service_role;

-- Supabase Storage. Trên Supabase thật, role postgres được phép tạo policy cho
-- storage.objects dù không sở hữu bảng; ở đây cho migrator sở hữu để có quyền tương đương.
create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id), name text, unique (bucket_id, name)
);
alter table storage.objects enable row level security;
alter table storage.buckets owner to migrator;
alter table storage.objects owner to migrator;
grant usage on schema storage to migrator, anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;
