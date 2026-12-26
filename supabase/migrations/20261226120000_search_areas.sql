-- Tìm khu vực: tỉnh/thành, phường/xã hiện hành và quận/huyện cũ.

-- Chuẩn hóa câu người dùng gõ: bỏ dấu, bỏ ký tự lạ, mở rộng vài cách viết tắt.
-- Kết quả chỉ còn a-z, 0-9 và khoảng trắng nên an toàn khi ghép vào biểu thức chính quy.
create function private.normalize_area_query(value text)
returns text
language plpgsql
immutable
strict
parallel safe
set search_path = ''
as $$
declare
  v text := regexp_replace(private.normalize_search(left(value, 100)), '[^a-z0-9]+', ' ', 'g');
begin
  v := regexp_replace(v, '\mq ?(\d+)\M', 'quan \1', 'g');       -- q1, q.1
  v := regexp_replace(v, '\m(tphcm|tp hcm|hcm)\M', 'ho chi minh', 'g');
  v := regexp_replace(v, '\mtp\M', 'thanh pho', 'g');
  v := regexp_replace(v, '\mtx\M', 'thi xa', 'g');
  return btrim(v);
end;
$$;

-- Bỏ từ chỉ loại đứng trước tên, vì người dùng hay nhớ nhầm loại: "quận Thủ Đức" thay
-- vì "thành phố Thủ Đức". Giữ lại khi theo sau là số: "quận 1" không được thành "1".
create function private.strip_area_type(value text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select regexp_replace(
    value, '\m(thanh pho|thi xa|dac khu|quan|huyen|phuong|xa|tinh) (?=[a-z])', '', 'g'
  );
$$;

-- kind: PROVINCE     chỉ có tỉnh/thành
--       WARD         tên phường/xã hiện hành khớp
--       OLD_DISTRICT tên quận/huyện cũ khớp; mỗi dòng là một phường/xã hiện hành thuộc
--                    quận/huyện đó, giao diện gom nhóm theo old_district_name
create function public.search_areas(p_query text, p_limit integer default 30)
returns table (
  kind text,
  province_code text,
  province_name text,
  ward_code text,
  ward_name text,
  old_district_name text,
  old_province_name text
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_full text := private.normalize_area_query(p_query);
  v_core text := private.strip_area_type(v_full);
  -- Mỗi từ phải khớp với đầu của một từ trong tên, để gõ dở vẫn ra kết quả.
  v_words text[];
begin
  if v_full is null or v_full !~ '[a-z0-9]{2}|\d' then
    return;
  end if;
  select array_agg('\m' || word) into v_words
  from unnest(string_to_array(v_core, ' ')) as word;

  return query
  with candidates as (
    select
      'PROVINCE' as kind, 1 as kind_order,
      p.code as province_code, p.name as province_name,
      null::text as ward_code, null::text as ward_name,
      null::text as old_district_name, null::text as old_province_name,
      p.search_text as matched
    from public.provinces p
    where p.search_text ~ all (v_words)

    union all

    -- Khớp tên phường/xã, hoặc khớp cả tên phường/xã lẫn tỉnh ("tân phú đồng nai").
    -- Chỉ khớp tên tỉnh thì không tính, nếu không gõ "đồng nai" sẽ ra mọi phường.
    select
      'WARD', 2, p.code, p.name, w.code, w.name, null, null, w.search_text
    from public.wards w
    join public.provinces p on p.code = w.province_code
    where w.search_text ~ all (v_words)
      or (
        (w.search_text || ' ' || p.search_text) ~ all (v_words)
        and not p.search_text ~ all (v_words)
      )

    union all

    -- Khớp tên quận/huyện cũ, có thể kèm tên phường hoặc tỉnh ("bến thành quận 1").
    select
      'OLD_DISTRICT', 3, p.code, p.name, w.code, w.name,
      a.old_district_name, a.old_province_name, a.search_text
    from public.legacy_area_aliases a
    join public.wards w on w.code = a.ward_code
    join public.provinces p on p.code = w.province_code
    where a.search_text ~ all (v_words)
      or (
        (a.search_text || ' ' || w.search_text || ' ' || p.search_text) ~ all (v_words)
        and not (w.search_text || ' ' || p.search_text) ~ all (v_words)
      )
  )
  select
    c.kind, c.province_code, c.province_name, c.ward_code, c.ward_name,
    c.old_district_name, c.old_province_name
  from candidates c
  -- Tên đã bỏ đúng một từ chỉ loại ở đầu: "xa quan son" -> "quan son".
  cross join lateral (
    select regexp_replace(
      c.matched, '^(thanh pho|thi xa|dac khu|quan|huyen|phuong|xa|tinh) (?=[a-z])', ''
    ) as bare
  ) n
  order by
    case
      when v_full in (c.matched, n.bare) then 0
      when n.bare = v_core then 1
      -- Gõ tên rồi tới tỉnh: "tân phú đồng nai" ưu tiên nơi tên đúng là Tân Phú.
      when starts_with(v_core, n.bare || ' ') then 2
      when c.matched ~ ('\m' || v_full) then 3
      when c.matched ~ ('\m' || v_core) then 4
      else 5
    end,
    c.kind_order, c.matched, c.old_province_name, c.province_name, c.ward_name
  limit least(greatest(coalesce(p_limit, 30), 1), 50);
end;
$$;

revoke execute on function private.normalize_area_query(text) from public;
revoke execute on function private.strip_area_type(text) from public;
revoke execute on function public.search_areas(text, integer) from public, anon, authenticated;

-- Hàm chạy bằng quyền người gọi và chỉ đọc danh mục công khai, nên khách gọi được.
grant execute on function private.normalize_search(text) to anon, authenticated;
grant execute on function private.normalize_area_query(text) to anon, authenticated, service_role;
grant execute on function private.strip_area_type(text) to anon, authenticated, service_role;
grant execute on function public.search_areas(text, integer) to anon, authenticated, service_role;
