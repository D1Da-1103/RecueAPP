-- Phân quyền. Nguyên tắc: thu hồi hết rồi cấp lại đúng phần cần dùng.
--   anon           khách không đăng nhập
--   authenticated  đối tác (và admin khi dùng trang đối tác)
--   service_role   server, bỏ qua RLS; phải tự kiểm tra quyền trước khi dùng

alter table public.profiles enable row level security;
alter table public.provinces enable row level security;
alter table public.wards enable row level security;
alter table public.legacy_area_aliases enable row level security;
alter table public.service_types enable row level security;
alter table public.service_cards enable row level security;
alter table public.card_wards enable row level security;
alter table public.card_services enable row level security;
alter table public.card_images enable row level security;
alter table public.card_secrets enable row level security;
alter table public.card_daily_stats enable row level security;
alter table public.reviews enable row level security;
alter table public.card_reports enable row level security;
alter table public.payment_orders enable row level security;
alter table public.bank_transactions enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Thẻ công khai -----------------------------------------------------------

-- Nơi DUY NHẤT định nghĩa điều kiện hiển thị công khai. View chạy bằng quyền của
-- chủ sở hữu (không đặt security_invoker) là có chủ đích: khách không có quyền nào
-- trên service_cards, chỉ đọc được đúng các cột an toàn liệt kê ở đây.
create view public.public_cards
with (security_barrier = true)
as
select
  c.id,
  c.name,
  c.description,
  c.hotline,
  c.province_code,
  c.base_ward_code,
  c.base_address,
  c.is_24h,
  c.opens_at,
  c.closes_at,
  c.rating_avg,
  c.rating_count
from public.service_cards c
join public.profiles p on p.id = c.owner_id
where c.status = 'ACTIVE'
  and c.expired_at > now()
  and c.suspended_at is null
  and c.deleted_at is null
  and p.suspended_at is null;

revoke all on public.public_cards from anon, authenticated;
grant select on public.public_cards to anon, authenticated, service_role;

-- Hàm hỗ trợ cho policy, đặt ở schema private nên không gọi được qua API --------

create function private.is_card_public(p_card_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.public_cards where id = p_card_id);
$$;

create function private.is_account_active()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and suspended_at is null
  );
$$;

create function private.owns_card(p_card_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.service_cards
    where id = p_card_id
      and owner_id = (select auth.uid())
      and deleted_at is null
  );
$$;

revoke execute on all functions in schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_card_public(uuid) to anon, authenticated;
grant execute on function private.is_account_active() to authenticated;
grant execute on function private.owns_card(uuid) to authenticated;
-- Cột search_text được tính bằng hàm này khi server ghi danh mục.
grant execute on function private.normalize_search(text) to service_role;

-- Danh mục: ai cũng đọc được, chỉ server ghi --------------------------------

grant select on public.provinces, public.wards, public.legacy_area_aliases,
  public.service_types to anon, authenticated;

create policy "read provinces" on public.provinces
  for select to anon, authenticated using (true);
create policy "read wards" on public.wards
  for select to anon, authenticated using (true);
create policy "read legacy areas" on public.legacy_area_aliases
  for select to anon, authenticated using (true);
create policy "read service types" on public.service_types
  for select to anon, authenticated using (true);

-- Hồ sơ --------------------------------------------------------------------

grant select on public.profiles to authenticated;
grant update (display_name, phone) on public.profiles to authenticated;

create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and suspended_at is null)
  with check (id = (select auth.uid()));

-- Thẻ: quyền ghi cấp theo từng cột, nên status, expired_at, suspended_at,
-- điểm đánh giá và lượt xem bị từ chối ngay ở tầng quyền --------------------

grant select on public.service_cards to authenticated;
grant insert (
  owner_id, name, description, hotline, province_code, base_ward_code,
  base_address, is_24h, opens_at, closes_at
) on public.service_cards to authenticated;
grant update (
  name, description, hotline, province_code, base_ward_code,
  base_address, is_24h, opens_at, closes_at
) on public.service_cards to authenticated;

create policy "read own cards" on public.service_cards
  for select to authenticated
  using (owner_id = (select auth.uid()) and deleted_at is null);
create policy "create own cards" on public.service_cards
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.is_account_active()));
create policy "update own cards" on public.service_cards
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    and deleted_at is null
    and (select private.is_account_active())
  )
  with check (owner_id = (select auth.uid()));

-- Phường phục vụ, dịch vụ, ảnh: khách xem của thẻ công khai, chủ thẻ sửa của mình

grant select on public.card_wards, public.card_services, public.card_images
  to anon, authenticated;
grant insert, update, delete on public.card_wards, public.card_services, public.card_images
  to authenticated;

create policy "read wards of public cards" on public.card_wards
  for select to anon, authenticated using (private.is_card_public(card_id));
create policy "read wards of own cards" on public.card_wards
  for select to authenticated using (private.owns_card(card_id));
create policy "add wards to own cards" on public.card_wards
  for insert to authenticated
  with check (private.owns_card(card_id) and (select private.is_account_active()));
create policy "change wards of own cards" on public.card_wards
  for update to authenticated
  using (private.owns_card(card_id) and (select private.is_account_active()))
  with check (private.owns_card(card_id));
create policy "remove wards of own cards" on public.card_wards
  for delete to authenticated
  using (private.owns_card(card_id) and (select private.is_account_active()));

create policy "read services of public cards" on public.card_services
  for select to anon, authenticated using (private.is_card_public(card_id));
create policy "read services of own cards" on public.card_services
  for select to authenticated using (private.owns_card(card_id));
create policy "add services to own cards" on public.card_services
  for insert to authenticated
  with check (private.owns_card(card_id) and (select private.is_account_active()));
create policy "change services of own cards" on public.card_services
  for update to authenticated
  using (private.owns_card(card_id) and (select private.is_account_active()))
  with check (private.owns_card(card_id));
create policy "remove services of own cards" on public.card_services
  for delete to authenticated
  using (private.owns_card(card_id) and (select private.is_account_active()));

create policy "read images of public cards" on public.card_images
  for select to anon, authenticated using (private.is_card_public(card_id));
create policy "read images of own cards" on public.card_images
  for select to authenticated using (private.owns_card(card_id));
create policy "add images to own cards" on public.card_images
  for insert to authenticated
  with check (private.owns_card(card_id) and (select private.is_account_active()));
create policy "change images of own cards" on public.card_images
  for update to authenticated
  using (private.owns_card(card_id) and (select private.is_account_active()))
  with check (private.owns_card(card_id));
create policy "remove images of own cards" on public.card_images
  for delete to authenticated
  using (private.owns_card(card_id) and (select private.is_account_active()));

-- Đánh giá: không cấp quyền đọc device_hash, ip_hmac và thông tin ẩn ---------

grant select (id, card_id, rating, comment, created_at) on public.reviews
  to anon, authenticated;

create policy "read visible reviews of public cards" on public.reviews
  for select to anon, authenticated
  using (hidden_at is null and private.is_card_public(card_id));
create policy "read visible reviews of own cards" on public.reviews
  for select to authenticated
  using (hidden_at is null and private.owns_card(card_id));

-- Thống kê và đơn thanh toán: chủ thẻ chỉ đọc --------------------------------

grant select on public.card_daily_stats, public.payment_orders to authenticated;

create policy "read stats of own cards" on public.card_daily_stats
  for select to authenticated using (private.owns_card(card_id));
create policy "read orders of own cards" on public.payment_orders
  for select to authenticated using (private.owns_card(card_id));

-- card_secrets, card_reports, bank_transactions: cố ý không cấp quyền và không có
-- policy nào. Chỉ server truy cập.
