-- Hàm hệ thống. Mỗi lần gọi là một transaction, chỉ service_role được gọi.

-- Xử lý một giao dịch SePay ĐÃ được xác thực chữ ký.
-- Trả về: MATCHED | UNMATCHED | DUPLICATE | IGNORED.
create function public.process_sepay_transaction(p_payload jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_sepay_id bigint := (p_payload ->> 'id')::bigint;
  v_amount bigint := (p_payload ->> 'transferAmount')::bigint;
  v_code text := upper(nullif(btrim(p_payload ->> 'code'), ''));
  v_order public.payment_orders;
  v_card public.service_cards;
  v_reason public.unmatched_reason;
  v_new_expired_at timestamptz;
begin
  if v_sepay_id is null or v_amount is null then
    raise exception 'Payload thiếu id hoặc transferAmount' using errcode = '22023';
  end if;

  -- Nút "Gửi thử" của SePay gửi id = 0; tiền ra không liên quan tới đơn hàng.
  if v_sepay_id <= 0 or p_payload ->> 'transferType' is distinct from 'in' then
    return 'IGNORED';
  end if;

  -- Khóa đơn rồi tới thẻ, để các webhook cùng lúc phải xếp hàng.
  if v_code is not null then
    select * into v_order from public.payment_orders where code = v_code for update;
  end if;
  if v_order.id is not null then
    select * into v_card from public.service_cards where id = v_order.card_id for update;
  end if;

  v_reason := case
    when v_code is null then 'NO_CODE'
    when v_order.id is null then 'ORDER_NOT_FOUND'
    when v_order.status = 'PAID' then 'ORDER_ALREADY_PAID'
    when v_card.deleted_at is not null then 'CARD_DELETED'
    when v_amount <> v_order.amount then 'AMOUNT_MISMATCH'
  end;

  insert into public.bank_transactions (
    sepay_id, order_id, match_status, unmatched_reason, amount, code, content,
    gateway, account_number, reference_code, transaction_date, raw_payload
  )
  values (
    v_sepay_id,
    v_order.id,
    case when v_reason is null then 'MATCHED' else 'UNMATCHED' end::public.match_status,
    v_reason,
    v_amount,
    v_code,
    coalesce(p_payload ->> 'content', ''),
    coalesce(p_payload ->> 'gateway', ''),
    coalesce(p_payload ->> 'accountNumber', ''),
    coalesce(p_payload ->> 'referenceCode', ''),
    -- SePay gửi giờ Việt Nam, không kèm múi giờ.
    coalesce(
      (p_payload ->> 'transactionDate')::timestamp at time zone 'Asia/Ho_Chi_Minh',
      now()
    ),
    p_payload
  )
  on conflict (sepay_id) do nothing;

  if not found then
    return 'DUPLICATE';
  end if;
  if v_reason is not null then
    return 'UNMATCHED';
  end if;

  -- Gia hạn sớm được cộng dồn, gia hạn muộn tính từ hiện tại.
  v_new_expired_at := greatest(coalesce(v_card.expired_at, now()), now()) + interval '30 days';

  update public.payment_orders
  set status = 'PAID',
      paid_at = now(),
      previous_expired_at = v_card.expired_at,
      new_expired_at = v_new_expired_at
  where id = v_order.id;

  -- Không đụng tới suspended_at: thẻ đang bị khóa vẫn ẩn sau khi trả tiền.
  update public.service_cards
  set status = 'ACTIVE', expired_at = v_new_expired_at
  where id = v_card.id;

  return 'MATCHED';
end;
$$;

-- Ghi một đánh giá. Token QR phải được server kiểm tra trước khi gọi.
-- Trả về: OK | CARD_NOT_FOUND | DEVICE_LIMIT | IP_LIMIT.
create function public.submit_review(
  p_card_id uuid,
  p_rating integer,
  p_comment text,
  p_device_hash text,
  p_ip_hmac text
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  c_max_per_ip constant integer := 5;
  v_since timestamptz := now() - interval '24 hours';
begin
  -- Khóa thẻ để hai yêu cầu cùng lúc không cùng vượt qua phần đếm bên dưới.
  perform 1 from public.service_cards where id = p_card_id for update;
  if not private.is_card_public(p_card_id) then
    return 'CARD_NOT_FOUND';
  end if;

  -- Đếm cả đánh giá đã bị ẩn, để bị ẩn không thành cách đánh giá lại.
  if exists (
    select 1 from public.reviews
    where card_id = p_card_id and device_hash = p_device_hash and created_at > v_since
  ) then
    return 'DEVICE_LIMIT';
  end if;

  if (
    select count(*) from public.reviews
    where card_id = p_card_id and ip_hmac = p_ip_hmac and created_at > v_since
  ) >= c_max_per_ip then
    return 'IP_LIMIT';
  end if;

  insert into public.reviews (card_id, rating, comment, device_hash, ip_hmac)
  values (p_card_id, p_rating, nullif(btrim(p_comment), ''), p_device_hash, p_ip_hmac);
  return 'OK';
end;
$$;

-- Tăng lượt xem hoặc lượt gọi của thẻ đang công khai. Trả về false nếu thẻ không công khai.
create function public.record_card_event(p_card_id uuid, p_event text)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_views integer := (p_event = 'VIEW')::integer;
  v_calls integer := (p_event = 'CALL')::integer;
begin
  if p_event is null or p_event not in ('VIEW', 'CALL') then
    raise exception 'Sự kiện không hợp lệ: %', p_event using errcode = '22023';
  end if;
  if not private.is_card_public(p_card_id) then
    return false;
  end if;

  update public.service_cards
  set view_count = view_count + v_views, call_count = call_count + v_calls
  where id = p_card_id;

  insert into public.card_daily_stats as s (card_id, stat_date, views, calls)
  values (p_card_id, (now() at time zone 'Asia/Ho_Chi_Minh')::date, v_views, v_calls)
  on conflict (card_id, stat_date) do update
  set views = s.views + excluded.views, calls = s.calls + excluded.calls;
  return true;
end;
$$;

-- Cron mỗi ngày. Chỉ để dọn trạng thái: public_cards luôn tự kiểm tra expired_at.
create function public.expire_overdue_cards()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.service_cards
  set status = 'EXPIRED'
  where status = 'ACTIVE' and expired_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.process_sepay_transaction(jsonb) to service_role;
grant execute on function public.submit_review(uuid, integer, text, text, text) to service_role;
grant execute on function public.record_card_event(uuid, text) to service_role;
grant execute on function public.expire_overdue_cards() to service_role;
grant execute on function private.is_card_public(uuid) to service_role;
