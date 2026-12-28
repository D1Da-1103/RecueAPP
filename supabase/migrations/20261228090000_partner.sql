-- Trang đối tác: lưu thẻ và kho ảnh.

-- Lưu nội dung thẻ, phường phục vụ và dịch vụ trong một transaction.
-- Chạy bằng quyền người gọi (không security definer) nên RLS và quyền theo cột vẫn áp dụng.
-- p_card_id null là tạo mới. p_services: [{"slug", "price_from", "price_to", "note"}].
create function public.save_card(
  p_card_id uuid, p_card jsonb, p_ward_codes text[], p_services jsonb
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_new record;
  v_saved integer;
begin
  select * into v_new from jsonb_to_record(p_card) as t (
    name text, description text, hotline text, province_code text, base_ward_code text,
    base_address text, is_24h boolean, opens_at time, closes_at time
  );

  if p_card_id is null then
    insert into public.service_cards (
      owner_id, name, description, hotline, province_code, base_ward_code,
      base_address, is_24h, opens_at, closes_at
    ) values (
      (select auth.uid()), v_new.name, v_new.description, v_new.hotline, v_new.province_code,
      v_new.base_ward_code, v_new.base_address, v_new.is_24h, v_new.opens_at, v_new.closes_at
    ) returning id into v_id;
  else
    -- Khóa ngoại buộc phường phục vụ cùng tỉnh với thẻ, nên phải bỏ phường cũ trước khi đổi tỉnh.
    delete from public.card_wards where card_id = p_card_id;
    update public.service_cards set
      name = v_new.name,
      description = v_new.description,
      hotline = v_new.hotline,
      province_code = v_new.province_code,
      base_ward_code = v_new.base_ward_code,
      base_address = v_new.base_address,
      is_24h = v_new.is_24h,
      opens_at = v_new.opens_at,
      closes_at = v_new.closes_at
    where id = p_card_id
    returning id into v_id;
    if v_id is null then
      raise exception 'CARD_NOT_FOUND';
    end if;
    delete from public.card_services where card_id = v_id;
  end if;

  -- Phường đặt điểm trực luôn là phường phục vụ.
  insert into public.card_wards (card_id, province_code, ward_code)
  select distinct v_id, v_new.province_code, code
  from unnest(p_ward_codes || v_new.base_ward_code) as code;

  insert into public.card_services (card_id, service_type_id, price_from, price_to, note)
  select v_id, st.id, s.price_from, s.price_to, coalesce(s.note, '')
  from jsonb_to_recordset(p_services) as s (
    slug text, price_from integer, price_to integer, note text
  )
  join public.service_types st on st.slug = s.slug and st.is_active;
  get diagnostics v_saved = row_count;
  if v_saved = 0 or v_saved <> jsonb_array_length(p_services) then
    raise exception 'INVALID_SERVICES';
  end if;

  return v_id;
end;
$$;

revoke execute on function public.save_card(uuid, jsonb, text[], jsonb)
  from public, anon, authenticated;
grant execute on function public.save_card(uuid, jsonb, text[], jsonb) to authenticated;

-- Tối đa 8 ảnh mỗi thẻ ---------------------------------------------------------

create function private.limit_card_images()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Khóa thẻ để hai lần thêm cùng lúc không vượt giới hạn.
  perform 1 from public.service_cards where id = new.card_id for update;
  if (select count(*) from public.card_images where card_id = new.card_id) >= 8 then
    raise exception 'IMAGE_LIMIT';
  end if;
  return new;
end;
$$;

revoke execute on function private.limit_card_images() from public;

create trigger limit_card_images
  before insert on public.card_images
  for each row execute function private.limit_card_images();

-- Kho ảnh ----------------------------------------------------------------------
-- Bucket công khai: ai có đường dẫn cũng xem được, không cần policy đọc cho khách.
-- Trình duyệt nén ảnh thành JPEG trước khi tải lên nên chỉ nhận đúng loại này.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-images', 'card-images', true, 2097152, array['image/jpeg']);

-- Đường dẫn: {card_id}/{32 ký tự hex}.jpg
create function private.owns_card_image(p_path text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_path ~ '^[0-9a-f-]{36}/[0-9a-f]{32}\.jpg$'
    and private.owns_card(split_part(p_path, '/', 1)::uuid);
$$;

revoke execute on function private.owns_card_image(text) from public;
grant execute on function private.owns_card_image(text) to authenticated;

create policy "add images of own cards" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'card-images'
    and private.owns_card_image(name)
    and (select private.is_account_active())
  );
-- Storage cần quyền đọc thì mới xóa được.
create policy "read images of own cards" on storage.objects
  for select to authenticated
  using (bucket_id = 'card-images' and private.owns_card_image(name));
create policy "remove images of own cards" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'card-images'
    and private.owns_card_image(name)
    and (select private.is_account_active())
  );
