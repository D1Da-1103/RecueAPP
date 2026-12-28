"use client";

import { type ReactNode, useState } from "react";
import { saveCard } from "@/app/doi-tac/actions";
import { AreaSheet } from "@/components/areas/area-sheet";
import {
  FieldError,
  FormMessage,
  INPUT,
  SECONDARY_BUTTON,
  SubmitButton,
  TextField,
} from "@/components/ui/form";
import { useFormAction } from "@/components/ui/use-form-action";
import { areaLabel, type Province, type SelectedArea } from "@/lib/areas/types";
import type { EditableCard } from "@/lib/data/partner";
import { MAX_ADDRESS, MAX_DESCRIPTION, MAX_NAME, MAX_NOTE } from "@/lib/partner/card-form";
import { WardPicker } from "./ward-picker";

type Service = { slug: string; name: string };
type Price = EditableCard["services"][number];

export function CardForm({
  cardId,
  card,
  area = null,
  provinces,
  serviceTypes,
  defaultHotline,
}: {
  cardId: string | null;
  card?: EditableCard;
  area?: SelectedArea | null;
  provinces: Province[];
  serviceTypes: Service[];
  defaultHotline?: string;
}) {
  const { state, pending, formProps } = useFormAction(saveCard.bind(null, cardId));
  const [base, setBase] = useState(area);
  const [wards, setWards] = useState(
    () => new Set(card?.wardCodes.filter((code) => code !== card.base_ward_code)),
  );
  const [is24h, setIs24h] = useState(card?.is_24h ?? true);
  const [choosingArea, setChoosingArea] = useState(false);
  const errors = state.errors ?? {};

  function pickBase(next: SelectedArea) {
    setChoosingArea(false);
    setBase(next);
    // Phường phục vụ phải cùng tỉnh với điểm trực.
    if (next.provinceCode !== base?.provinceCode) setWards(new Set());
    else setWards(new Set([...wards].filter((code) => code !== next.wardCode)));
  }

  return (
    <>
      <form {...formProps} className="flex flex-col gap-6">
        <TextField
          label="Tên hiển thị"
          name="name"
          defaultValue={card?.name}
          maxLength={MAX_NAME}
          required
          error={errors.name}
        />
        <TextField
          label="Hotline khách sẽ gọi"
          name="hotline"
          type="tel"
          defaultValue={card?.hotline ?? defaultHotline}
          required
          error={errors.hotline}
        />

        <Group title="Điểm trực">
          <input type="hidden" name="province_code" value={base?.provinceCode ?? ""} />
          <input type="hidden" name="base_ward_code" value={base?.wardCode ?? ""} />
          <button
            type="button"
            onClick={() => setChoosingArea(true)}
            data-invalid={errors.base ? true : undefined}
            className={`${SECONDARY_BUTTON} justify-between text-left`}
          >
            <span>{base ? areaLabel(base) : "Chọn phường/xã"}</span>
            {base && <span className="text-red-700">Đổi</span>}
          </button>
          <FieldError>{errors.base}</FieldError>
          <TextField
            label="Số nhà, tên đường (không bắt buộc)"
            name="base_address"
            defaultValue={card?.base_address}
            maxLength={MAX_ADDRESS}
            error={errors.base_address}
          />
        </Group>

        <Group
          title="Phường/xã nhận phục vụ"
          hint={
            base
              ? `${base.wardName} đã được tính sẵn. Chọn thêm nơi bạn nhận chạy tới.`
              : "Chọn điểm trực trước."
          }
        >
          {base && (
            <WardPicker
              key={base.provinceCode}
              provinceCode={base.provinceCode}
              baseWardCode={base.wardCode!}
              selected={wards}
              onChange={setWards}
            />
          )}
          {[...wards].map((code) => (
            <input key={code} type="hidden" name="ward" value={code} />
          ))}
        </Group>

        <Group title="Giờ phục vụ" error={errors.hours}>
          <Choice name="hours" value="24h" checked={is24h} onChange={() => setIs24h(true)}>
            24/24
          </Choice>
          <Choice name="hours" value="custom" checked={!is24h} onChange={() => setIs24h(false)}>
            Theo giờ
          </Choice>
          {!is24h && (
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Từ"
                name="opens_at"
                type="time"
                defaultValue={card?.opens_at ?? "07:00"}
                aria-invalid={errors.hours ? true : undefined}
              />
              <TextField
                label="Đến"
                name="closes_at"
                type="time"
                defaultValue={card?.closes_at ?? "21:00"}
              />
              <p className="col-span-2 text-sm text-neutral-600">
                Phục vụ qua đêm thì nhập ví dụ từ 20:00 đến 06:00.
              </p>
            </div>
          )}
        </Group>

        <Group
          title="Dịch vụ và giá tham khảo"
          hint="Để trống giá nếu muốn báo giá qua điện thoại."
          error={errors.services}
        >
          {serviceTypes.map((service) => (
            <ServiceRow
              key={service.slug}
              service={service}
              price={card?.services.find((item) => item.slug === service.slug)}
              error={errors[`service:${service.slug}`]}
              invalid={!!errors.services}
            />
          ))}
        </Group>

        <div className="flex flex-col gap-1">
          <label htmlFor="description" className="font-medium">
            Giới thiệu (không bắt buộc)
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={MAX_DESCRIPTION}
            defaultValue={card?.description}
            aria-invalid={errors.description ? true : undefined}
            className={`${INPUT} py-3`}
          />
          <FieldError>{errors.description}</FieldError>
        </div>

        <FormMessage state={state} />
        <SubmitButton pending={pending}>{cardId ? "Lưu thay đổi" : "Lưu bản nháp"}</SubmitButton>
      </form>

      {/* Nằm ngoài form để bấm Enter ở ô tìm khu vực không gửi form. */}
      {choosingArea && (
        <AreaSheet
          title="Chọn điểm trực"
          wardRequired
          provinces={provinces}
          onPick={pickBase}
          onClose={() => setChoosingArea(false)}
        />
      )}
    </>
  );
}

function Group({
  title,
  hint,
  error,
  children,
}: {
  title: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 text-lg font-bold">{title}</legend>
      {hint && <p className="text-sm text-neutral-600">{hint}</p>}
      {children}
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

function Choice({
  name,
  value,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="size-5 shrink-0 accent-red-700"
      />
      {children}
    </label>
  );
}

function ServiceRow({
  service,
  price,
  error,
  invalid,
}: {
  service: Service;
  price?: Price;
  error?: string;
  invalid: boolean;
}) {
  const [on, setOn] = useState(!!price);
  const field = (name: string) => `${name}:${service.slug}`;
  return (
    <div className="rounded-lg border border-neutral-300 px-3">
      <label className="flex min-h-12 items-center gap-3 font-medium">
        <input
          type="checkbox"
          name="service"
          value={service.slug}
          checked={on}
          onChange={(event) => setOn(event.target.checked)}
          aria-invalid={invalid || undefined}
          className="size-5 shrink-0 accent-red-700"
        />
        {service.name}
      </label>
      {on && (
        <div className="grid grid-cols-2 gap-3 pb-3">
          <TextField
            label="Giá từ (đ)"
            name={field("price_from")}
            inputMode="numeric"
            defaultValue={price?.price_from?.toLocaleString("vi-VN")}
            aria-invalid={error ? true : undefined}
          />
          <TextField
            label="Đến (đ)"
            name={field("price_to")}
            inputMode="numeric"
            defaultValue={price?.price_to?.toLocaleString("vi-VN")}
          />
          <div className="col-span-2">
            <TextField
              label="Ghi chú"
              name={field("note")}
              maxLength={MAX_NOTE}
              defaultValue={price?.note}
              placeholder="Ví dụ: xe máy, trong 5 km"
            />
          </div>
          {error && (
            <div className="col-span-2">
              <FieldError>{error}</FieldError>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
