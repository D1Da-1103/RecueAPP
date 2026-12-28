"use client";

import { useEffect, useState } from "react";
import { INPUT } from "@/components/ui/form";
import type { Ward } from "@/lib/areas/types";
import { foldVietnamese } from "@/lib/text";

/** Chọn nhiều phường phục vụ trong một tỉnh. Đặt key theo tỉnh để tải lại khi đổi tỉnh. */
export function WardPicker({
  provinceCode,
  baseWardCode,
  selected,
  onChange,
}: {
  provinceCode: string;
  baseWardCode: string;
  selected: Set<string>;
  onChange: (selected: Set<string>) => void;
}) {
  const [wards, setWards] = useState<Ward[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/areas/wards?tinh=${encodeURIComponent(provinceCode)}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(setWards)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [provinceCode, attempt]);

  if (failed) {
    return (
      <p>
        Không tải được danh sách phường/xã.{" "}
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
          className="min-h-11 font-medium text-red-700"
        >
          Thử lại
        </button>
      </p>
    );
  }
  if (!wards) return <p className="text-neutral-600">Đang tải...</p>;

  const needle = foldVietnamese(filter.trim());
  const shown = wards.filter(
    (ward) => ward.code !== baseWardCode && foldVietnamese(ward.name).includes(needle),
  );
  const allShown = shown.length > 0 && shown.every((ward) => selected.has(ward.code));

  function toggle(codes: string[], on: boolean) {
    const next = new Set(selected);
    codes.forEach((code) => (on ? next.add(code) : next.delete(code)));
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        // Enter ở ô lọc không được gửi cả form.
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
        aria-label="Lọc phường/xã"
        placeholder="Lọc theo tên"
        className={INPUT}
      />
      <div className="flex items-center justify-between">
        <span className="text-sm text-neutral-700">Đã chọn {selected.size}</span>
        <button
          type="button"
          disabled={shown.length === 0}
          onClick={() =>
            toggle(
              shown.map((ward) => ward.code),
              !allShown,
            )
          }
          className="min-h-11 font-medium text-red-700"
        >
          {allShown ? "Bỏ chọn" : "Chọn"} {needle ? "kết quả lọc" : "cả tỉnh"}
        </button>
      </div>
      <ul className="max-h-72 overflow-y-auto rounded-lg border border-neutral-300">
        {shown.map((ward) => (
          <li key={ward.code}>
            <label className="flex min-h-12 items-center gap-3 px-3">
              <input
                type="checkbox"
                checked={selected.has(ward.code)}
                onChange={(event) => toggle([ward.code], event.target.checked)}
                className="size-5 shrink-0 accent-red-700"
              />
              {ward.name}
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="p-3 text-neutral-600">Không có phường/xã phù hợp.</li>}
      </ul>
    </div>
  );
}
