"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PinIcon, ServiceIcon } from "@/components/ui/icons";
import { rememberArea, useRememberedArea } from "@/lib/areas/remembered";
import { areaLabel, type Province, type SelectedArea } from "@/lib/areas/types";
import { buildSearchUrl } from "@/lib/search-url";
import { AreaSheet } from "./area-sheet";

type Service = { slug: string; name: string };

/**
 * Lần đầu: chọn sự cố -> chọn khu vực -> "Gọi ngay" ở trang kết quả (3 lần chạm).
 * Lần sau: đã nhớ khu vực nên còn 2 lần.
 */
export function HomeFinder({
  services,
  provinces,
}: {
  services: Service[];
  provinces: Province[];
}) {
  const router = useRouter();
  const area = useRememberedArea();
  // "change" là đổi khu vực mà chưa chọn sự cố.
  const [sheet, setSheet] = useState<{ service?: string } | null>(null);

  function pick(next: SelectedArea) {
    rememberArea(next);
    if (sheet?.service) {
      router.push(buildSearchUrl({ service: sheet.service, ...codes(next) }));
    }
    setSheet(null);
  }

  return (
    <>
      {area && (
        <button
          type="button"
          onClick={() => setSheet({})}
          className="flex min-h-12 w-full items-center gap-2 rounded-lg bg-neutral-100 px-3 text-left"
        >
          <PinIcon className="size-5 shrink-0" />
          <span className="flex-1">{areaLabel(area)}</span>
          <span className="font-medium text-red-700">Đổi</span>
        </button>
      )}

      <ul className="grid grid-cols-2 gap-3">
        {services.map((service) => (
          <li key={service.slug}>
            {/* Link thật nên vẫn dùng được khi JavaScript chưa tải xong. */}
            <Link
              href={buildSearchUrl({ service: service.slug, ...(area && codes(area)) })}
              onClick={(event) => {
                if (area) return;
                event.preventDefault();
                setSheet({ service: service.slug });
              }}
              className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-neutral-300 p-3 text-center font-medium active:bg-neutral-100"
            >
              <ServiceIcon slug={service.slug} className="size-9 text-red-700" />
              {service.name}
            </Link>
          </li>
        ))}
      </ul>

      {sheet && <AreaSheet provinces={provinces} onPick={pick} onClose={() => setSheet(null)} />}
    </>
  );
}

const codes = ({ provinceCode, wardCode }: SelectedArea) => ({ provinceCode, wardCode });
