-- Danh mục loại sự cố. Chạy lại được: không ghi đè chỉnh sửa của admin.
insert into public.service_types (slug, name, sort_order) values
  ('va-lop', 'Vá lốp', 10),
  ('kich-binh', 'Kích bình', 20),
  ('xe-cau-keo', 'Xe cẩu kéo', 30),
  ('sua-khoa', 'Sửa khóa', 40),
  ('xe-ngap-nuoc', 'Xe ngập nước', 50),
  ('tiep-nhien-lieu', 'Tiếp nhiên liệu', 60)
on conflict (slug) do nothing;
