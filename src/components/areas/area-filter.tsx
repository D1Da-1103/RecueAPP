"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PinIcon } from "@/components/ui/icons";
import { rememberArea } from "@/lib/areas/remembered";
import { areaLabel, type Province, type SelectedArea } from "@/lib/areas/types";
import { buildSearchUrl } from "@/lib/search-url";
import { AreaSheet } from "./area-sheet";

/** Nút khu vực ở trang kết quả. Chưa có khu vực thì là nút chọn lớn. */
export function AreaFilter({
  area,
  service,
  provinces,
}: {
  area: SelectedArea | null;
  service?: string;
  provinces: Province[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex min-h-12 w-full items-center gap-2 rounded-lg px-3 text-left ${
          area ? "bg-neutral-100" : "justify-center bg-red-700 font-bold text-white"
        }`}
      >
        <PinIcon className="size-5 shrink-0" />
        {area ? (
          <>
            <span className="flex-1">{areaLabel(area)}</span>
            <span className="font-medium text-red-700">Đổi</span>
          </>
        ) : (
          "Chọn khu vực của bạn"
        )}
      </button>
      {open && (
        <AreaSheet
          provinces={provinces}
          onClose={() => setOpen(false)}
          onPick={(next) => {
            rememberArea(next);
            setOpen(false);
            router.push(
              buildSearchUrl({
                service,
                provinceCode: next.provinceCode,
                wardCode: next.wardCode,
              }),
            );
          }}
        />
      )}
    </>
  );
}
