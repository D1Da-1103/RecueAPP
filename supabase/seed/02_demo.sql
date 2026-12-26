-- DỮ LIỆU MẪU, chỉ dùng khi phát triển. Không chạy trên trang thật.
--
-- * Chạy sau 01_service_types.sql và cần sẵn ít nhất một tài khoản đối tác
--   (Supabase Dashboard > Authentication > Users > Add user).
-- * Khu vực ở đây là khu vực GIẢ, mã bắt đầu bằng DEMO. Dữ liệu thật ở 03_areas.sql.
-- * Hotline bắt đầu bằng 00 nên không gọi trúng ai.
-- * Thẻ được đặt ACTIVE thẳng bằng SQL chỉ vì là dữ liệu mẫu. Trong ứng dụng,
--   chỉ webhook thanh toán được kích hoạt thẻ.
-- * Chạy lại được: xóa thẻ mẫu cũ rồi tạo lại.

do $$
declare
  v_owner uuid;
  c_24h_ward1 constant uuid := '00000000-0000-4000-8000-000000000001';
  c_serves_ward1 constant uuid := '00000000-0000-4000-8000-000000000002';
  c_province_only constant uuid := '00000000-0000-4000-8000-000000000003';
  c_draft constant uuid := '00000000-0000-4000-8000-000000000004';
  c_overdue constant uuid := '00000000-0000-4000-8000-000000000005';
  c_suspended constant uuid := '00000000-0000-4000-8000-000000000006';
  c_all constant uuid[] := array[
    c_24h_ward1, c_serves_ward1, c_province_only, c_draft, c_overdue, c_suspended
  ];
begin
  select id into v_owner from public.profiles
  where role = 'PARTNER' order by created_at, id limit 1;
  if v_owner is null then
    raise exception 'Chưa có tài khoản đối tác. Hãy tạo một user trong Supabase Dashboard rồi chạy lại.';
  end if;

  insert into public.provinces (code, name, type)
  values ('DEMO', 'Tỉnh Mẫu', 'PROVINCE')
  on conflict (code) do nothing;
  insert into public.wards (code, province_code, name, type) values
    ('DEMO-1', 'DEMO', 'Phường Mẫu Một', 'WARD'),
    ('DEMO-2', 'DEMO', 'Phường Mẫu Hai', 'WARD'),
    ('DEMO-3', 'DEMO', 'Xã Mẫu Ba', 'COMMUNE')
  on conflict (code) do nothing;
  insert into public.legacy_area_aliases (ward_code, old_province_name, old_district_name) values
    ('DEMO-1', 'Tỉnh Mẫu', 'Quận Mẫu Cũ'),
    ('DEMO-2', 'Tỉnh Mẫu', 'Quận Mẫu Cũ')
  on conflict do nothing;

  delete from public.service_cards where id = any (c_all);

  insert into public.service_cards (
    id, owner_id, name, description, hotline, province_code, base_ward_code,
    base_address, is_24h, opens_at, closes_at, status, expired_at, suspended_at, suspended_reason
  ) values
    (c_24h_ward1, v_owner, 'Cứu hộ Mẫu 24h', 'Trực tại Phường Mẫu Một, có mặt nhanh.',
      '0000000001', 'DEMO', 'DEMO-1', '1 Đường Mẫu', true, null, null,
      'ACTIVE', now() + interval '30 days', null, null),
    (c_serves_ward1, v_owner, 'Vá lốp lưu động Mẫu', 'Trực tại Phường Mẫu Hai, nhận cả Phường Mẫu Một.',
      '0000000002', 'DEMO', 'DEMO-2', '2 Đường Mẫu', false, '06:00', '22:00',
      'ACTIVE', now() + interval '10 days', null, null),
    (c_province_only, v_owner, 'Cẩu kéo đêm Mẫu', 'Chỉ nhận ca đêm.',
      '0000000003', 'DEMO', 'DEMO-3', '3 Đường Mẫu', false, '20:00', '06:00',
      'ACTIVE', now() + interval '2 days', null, null),
    (c_draft, v_owner, 'Thẻ nháp Mẫu', 'Chưa thanh toán.',
      '0000000004', 'DEMO', 'DEMO-1', '', true, null, null,
      'DRAFT', null, null, null),
    -- Quá hạn nhưng cron chưa chạy: vẫn không được hiển thị công khai.
    (c_overdue, v_owner, 'Thẻ quá hạn Mẫu', 'Đã hết hạn hôm qua.',
      '0000000005', 'DEMO', 'DEMO-1', '', true, null, null,
      'ACTIVE', now() - interval '1 day', null, null),
    (c_suspended, v_owner, 'Thẻ bị khóa Mẫu', 'Bị admin khóa.',
      '0000000006', 'DEMO', 'DEMO-1', '', true, null, null,
      'ACTIVE', now() + interval '20 days', now(), 'Khóa thử nghiệm');

  insert into public.card_wards (card_id, province_code, ward_code) values
    (c_24h_ward1, 'DEMO', 'DEMO-1'),
    (c_24h_ward1, 'DEMO', 'DEMO-2'),
    (c_serves_ward1, 'DEMO', 'DEMO-1'),
    (c_serves_ward1, 'DEMO', 'DEMO-2'),
    (c_province_only, 'DEMO', 'DEMO-3');

  insert into public.card_services (card_id, service_type_id, price_from, price_to, note)
  select v.card_id, t.id, v.price_from, v.price_to, v.note
  from (values
    (c_24h_ward1, 'va-lop', 50000, 150000, 'Xe máy và ô tô con'),
    (c_24h_ward1, 'kich-binh', 150000, 300000, ''),
    (c_24h_ward1, 'xe-cau-keo', 500000, null, 'Tùy quãng đường'),
    (c_serves_ward1, 'va-lop', 40000, 120000, ''),
    (c_serves_ward1, 'tiep-nhien-lieu', 50000, null, 'Chưa gồm tiền xăng'),
    (c_province_only, 'xe-cau-keo', 600000, 1500000, ''),
    (c_province_only, 'xe-ngap-nuoc', null, null, 'Báo giá sau khi xem xe'),
    (c_draft, 'sua-khoa', 100000, 200000, ''),
    (c_overdue, 'va-lop', 50000, 100000, ''),
    (c_suspended, 'va-lop', 50000, 100000, '')
  ) as v (card_id, slug, price_from, price_to, note)
  join public.service_types t on t.slug = v.slug;

  insert into public.reviews (card_id, rating, comment, device_hash, ip_hmac, created_at) values
    (c_24h_ward1, 5, 'Đến nhanh, làm cẩn thận.', 'demo-device-1', 'demo-ip-1', now() - interval '5 days'),
    (c_24h_ward1, 4, 'Giá đúng như bảng giá.', 'demo-device-2', 'demo-ip-2', now() - interval '3 days'),
    (c_serves_ward1, 3, null, 'demo-device-3', 'demo-ip-3', now() - interval '2 days');
end;
$$;
