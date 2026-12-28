-- Đối tác bấm "Đăng tin" hoặc "Gia hạn": lấy đơn đang chờ của thẻ, chưa có thì tạo mới.
-- security definer vì đối tác không có quyền ghi payment_orders; hàm tự kiểm tra chủ thẻ
-- và không nhận số tiền từ bên ngoài. Đơn chỉ thành PAID qua process_sepay_transaction.
create function public.create_payment_order(p_card_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
begin
  -- Khóa thẻ để bấm hai lần liên tiếp không tạo hai đơn.
  perform 1
  from public.service_cards c
  join public.profiles p on p.id = c.owner_id
  where c.id = p_card_id
    and c.owner_id = (select auth.uid())
    and c.deleted_at is null
    and p.suspended_at is null
  for update of c;
  if not found then
    raise exception 'CARD_NOT_FOUND';
  end if;

  select id into v_order_id
  from public.payment_orders
  where card_id = p_card_id and status = 'PENDING';

  if v_order_id is null then
    insert into public.payment_orders (card_id) values (p_card_id) returning id into v_order_id;
  end if;
  return v_order_id;
end;
$$;

revoke execute on function public.create_payment_order(uuid) from public, anon, authenticated;
grant execute on function public.create_payment_order(uuid) to authenticated;
