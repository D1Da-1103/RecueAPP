-- Hàm cho trang khách: danh sách thẻ, chi tiết thẻ và báo cáo thẻ.

-- Giờ đóng cửa nhỏ hơn giờ mở cửa nghĩa là phục vụ qua đêm, ví dụ 20:00-06:00.
create function private.is_open_at(
  p_is_24h boolean, p_opens_at time, p_closes_at time, p_time time
)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_is_24h then true
    when p_opens_at < p_closes_at then p_time >= p_opens_at and p_time < p_closes_at
    else p_time >= p_opens_at or p_time < p_closes_at
  end;
$$;

-- Danh sách thẻ công khai trong một tỉnh. match_level:
--   0 trực tại phường đã chọn, 1 có nhận phục vụ phường đó, 2 nơi khác trong tỉnh.
-- Trong mỗi nhóm: thẻ đang trong giờ phục vụ trước, rồi tới điểm đánh giá.
create function public.search_cards(
  p_province_code text,
  p_ward_code text default null,
  p_service_slug text default null,
  p_limit integer default 20
)
returns table (
  id uuid,
  name text,
  hotline text,
  province_name text,
  base_ward_name text,
  base_address text,
  is_24h boolean,
  opens_at text,
  closes_at text,
  is_open boolean,
  rating_avg numeric,
  rating_count integer,
  services text[],
  match_level integer,
  total_count bigint
)
language sql
stable
set search_path = ''
as $$
  with matches as (
    select
      c.*,
      private.is_open_at(
        c.is_24h, c.opens_at, c.closes_at, (now() at time zone 'Asia/Ho_Chi_Minh')::time
      ) as open_now,
      case
        when p_ward_code is null then 2
        when c.base_ward_code = p_ward_code then 0
        when exists (
          select 1 from public.card_wards cw
          where cw.card_id = c.id and cw.ward_code = p_ward_code
        ) then 1
        else 2
      end as level
    from public.public_cards c
    where c.province_code = p_province_code
      and (
        p_service_slug is null
        or exists (
          select 1
          from public.card_services cs
          join public.service_types t on t.id = cs.service_type_id
          where cs.card_id = c.id and t.slug = p_service_slug and t.is_active
        )
      )
  )
  select
    m.id, m.name, m.hotline, p.name, w.name, m.base_address,
    m.is_24h, to_char(m.opens_at, 'HH24:MI'), to_char(m.closes_at, 'HH24:MI'), m.open_now,
    m.rating_avg, m.rating_count,
    array(
      select t.name
      from public.card_services cs
      join public.service_types t on t.id = cs.service_type_id
      where cs.card_id = m.id and t.is_active
      order by t.sort_order, t.id
    ),
    m.level,
    count(*) over ()
  from matches m
  join public.provinces p on p.code = m.province_code
  join public.wards w on w.code = m.base_ward_code
  order by m.level, m.open_now desc, m.rating_avg desc, m.rating_count desc, m.id
  limit least(greatest(coalesce(p_limit, 20), 1), 200);
$$;

-- Toàn bộ dữ liệu của trang chi tiết trong một lần gọi. Trả về null nếu thẻ không công khai.
create function public.get_public_card(p_card_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'description', c.description,
    'hotline', c.hotline,
    'province_name', p.name,
    'base_ward_name', w.name,
    'base_address', c.base_address,
    'is_24h', c.is_24h,
    'opens_at', to_char(c.opens_at, 'HH24:MI'),
    'closes_at', to_char(c.closes_at, 'HH24:MI'),
    'is_open', private.is_open_at(
      c.is_24h, c.opens_at, c.closes_at, (now() at time zone 'Asia/Ho_Chi_Minh')::time
    ),
    'rating_avg', c.rating_avg,
    'rating_count', c.rating_count,
    'service_wards', (
      select coalesce(jsonb_agg(sw.name order by sw.name), '[]')
      from public.card_wards cw
      join public.wards sw on sw.code = cw.ward_code
      where cw.card_id = c.id
    ),
    'services', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'name', t.name, 'price_from', cs.price_from, 'price_to', cs.price_to, 'note', cs.note
        ) order by t.sort_order, t.id
      ), '[]')
      from public.card_services cs
      join public.service_types t on t.id = cs.service_type_id
      where cs.card_id = c.id and t.is_active
    ),
    'images', (
      select coalesce(jsonb_agg(i.storage_path order by i.sort_order, i.created_at), '[]')
      from public.card_images i
      where i.card_id = c.id
    ),
    'reviews', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', r.id, 'rating', r.rating, 'comment', r.comment, 'created_at', r.created_at
        ) order by r.created_at desc
      ), '[]')
      from (
        select id, rating, comment, created_at
        from public.reviews
        where card_id = c.id
        order by created_at desc
        limit 20
      ) r
    )
  )
  from public.public_cards c
  join public.provinces p on p.code = c.province_code
  join public.wards w on w.code = c.base_ward_code
  where c.id = p_card_id;
$$;

-- Khách báo cáo thẻ. Trả về: OK | CARD_NOT_FOUND | IP_LIMIT.
create function public.submit_card_report(
  p_card_id uuid,
  p_reason public.report_reason,
  p_detail text,
  p_ip_hmac text
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  c_max_per_ip constant integer := 3;
begin
  perform 1 from public.service_cards where id = p_card_id for update;
  if not private.is_card_public(p_card_id) then
    return 'CARD_NOT_FOUND';
  end if;

  if (
    select count(*) from public.card_reports
    where card_id = p_card_id
      and ip_hmac = p_ip_hmac
      and created_at > now() - interval '24 hours'
  ) >= c_max_per_ip then
    return 'IP_LIMIT';
  end if;

  insert into public.card_reports (card_id, reason, detail, ip_hmac)
  values (p_card_id, p_reason, nullif(btrim(p_detail), ''), p_ip_hmac);
  return 'OK';
end;
$$;

revoke execute on function private.is_open_at(boolean, time, time, time) from public;
revoke execute on function public.search_cards(text, text, text, integer)
  from public, anon, authenticated;
revoke execute on function public.get_public_card(uuid) from public, anon, authenticated;
revoke execute on function public.submit_card_report(uuid, public.report_reason, text, text)
  from public, anon, authenticated;

-- Hai hàm đọc chạy bằng quyền người gọi nên vẫn chịu RLS và view public_cards.
grant execute on function private.is_open_at(boolean, time, time, time)
  to anon, authenticated, service_role;
grant execute on function public.search_cards(text, text, text, integer)
  to anon, authenticated, service_role;
grant execute on function public.get_public_card(uuid) to anon, authenticated, service_role;
grant execute on function public.submit_card_report(uuid, public.report_reason, text, text)
  to service_role;
