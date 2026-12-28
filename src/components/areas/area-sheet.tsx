"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { groupAreaMatches } from "@/lib/areas/group";
import {
  type AreaMatch,
  type Province,
  type SelectedArea,
  toSelectedArea,
  type Ward,
} from "@/lib/areas/types";

type Status = "idle" | "loading" | "error";

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const ROW = "min-h-12 w-full px-4 py-2 text-left active:bg-neutral-100";

/**
 * Chọn khu vực: gõ để tìm, hoặc chọn tỉnh rồi chọn phường/xã.
 * wardRequired: phải chọn tới phường/xã, bấm vào tỉnh thì mở danh sách phường.
 */
export function AreaSheet({
  provinces,
  title = "Bạn đang ở đâu?",
  wardRequired = false,
  onPick,
  onClose,
}: {
  provinces: Province[];
  title?: string;
  wardRequired?: boolean;
  onPick: (area: SelectedArea) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<AreaMatch[] | null>(null);
  const [province, setProvince] = useState<Province | null>(null);
  const [wards, setWards] = useState<Ward[] | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const controller = useRef<AbortController>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      controller.current?.abort();
    },
    [],
  );

  /** Hủy yêu cầu trước đó, nên kết quả cũ không đè lên kết quả mới. */
  async function load<T>(url: string, onData: (data: T) => void) {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setStatus("loading");
    try {
      const data = await fetchJson<T>(url, current.signal);
      if (current.signal.aborted) return;
      onData(data);
      setStatus("idle");
    } catch {
      if (!current.signal.aborted) setStatus("error");
    }
  }

  function search(value: string, delay = 200) {
    setQuery(value);
    setProvince(null);
    clearTimeout(timer.current);
    if (!value.trim()) {
      controller.current?.abort();
      setMatches(null);
      setStatus("idle");
      return;
    }
    setStatus("loading");
    timer.current = setTimeout(
      () => load<AreaMatch[]>(`/api/areas/search?q=${encodeURIComponent(value.trim())}`, setMatches),
      delay,
    );
  }

  function openProvince(next: Province) {
    setProvince(next);
    setWards(null);
    load<Ward[]>(`/api/areas/wards?tinh=${encodeURIComponent(next.code)}`, setWards);
  }

  function pickProvince(next: Province) {
    if (wardRequired) openProvince(next);
    else onPick({ provinceCode: next.code, provinceName: next.name });
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="border-b border-neutral-200 p-4">
        <input
          type="search"
          value={query}
          onChange={(event) => search(event.target.value)}
          data-autofocus
          autoComplete="off"
          enterKeyHint="search"
          aria-label="Tìm khu vực"
          placeholder="Gõ phường/xã, quận/huyện cũ, tỉnh"
          className="min-h-12 w-full rounded-lg border border-neutral-400 px-3 text-base"
        />
      </div>

      <div className="flex-1 overflow-y-auto pb-6" aria-live="polite" aria-busy={status === "loading"}>
        {status === "error" && (
          <div className="p-4">
            <p>Không tải được. Kiểm tra kết nối mạng rồi thử lại.</p>
            <button
              type="button"
              onClick={() => (province ? openProvince(province) : search(query, 0))}
              className="mt-2 min-h-12 rounded-lg border border-neutral-400 px-4 font-medium"
            >
              Thử lại
            </button>
          </div>
        )}

        {status !== "error" && province && (
          <WardList
            province={province}
            wards={wards}
            wardRequired={wardRequired}
            onBack={() => {
              controller.current?.abort();
              setProvince(null);
              setStatus("idle");
            }}
            onPick={onPick}
          />
        )}

        {status !== "error" && !province && query.trim() !== "" && (
          <MatchList
            matches={matches}
            loading={status === "loading"}
            provinceNote={wardRequired ? "Chọn phường/xã" : "Toàn tỉnh/thành"}
            onPick={(area) =>
              area.wardCode
                ? onPick(area)
                : pickProvince({ code: area.provinceCode, name: area.provinceName })
            }
          />
        )}

        {status !== "error" && !province && query.trim() === "" && (
          <ul>
            {provinces.map((item) => (
              <li key={item.code} className="flex border-b border-neutral-100">
                <button
                  type="button"
                  className={ROW}
                  onClick={() => pickProvince(item)}
                >
                  {item.name}
                </button>
                {!wardRequired && (
                  <button
                    type="button"
                    onClick={() => openProvince(item)}
                    aria-label={`Chọn phường/xã của ${item.name}`}
                    className="min-h-12 shrink-0 px-4 text-sm font-medium text-red-700"
                  >
                    Phường/xã
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

function WardList({
  province,
  wards,
  wardRequired,
  onBack,
  onPick,
}: {
  province: Province;
  wards: Ward[] | null;
  wardRequired: boolean;
  onBack: () => void;
  onPick: (area: SelectedArea) => void;
}) {
  const base = { provinceCode: province.code, provinceName: province.name };
  return (
    <>
      <button type="button" onClick={onBack} className={`${ROW} font-medium text-red-700`}>
        ← Tất cả tỉnh/thành
      </button>
      {!wardRequired && (
        <button type="button" onClick={() => onPick(base)} className={`${ROW} font-bold`}>
          Toàn bộ {province.name}
        </button>
      )}
      {!wards && <p className="px-4 py-3 text-neutral-600">Đang tải...</p>}
      <ul>
        {wards?.map((ward) => (
          <li key={ward.code} className="border-t border-neutral-100">
            <button
              type="button"
              className={ROW}
              onClick={() => onPick({ ...base, wardCode: ward.code, wardName: ward.name })}
            >
              {ward.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function MatchList({
  matches,
  loading,
  provinceNote,
  onPick,
}: {
  matches: AreaMatch[] | null;
  loading: boolean;
  provinceNote: string;
  onPick: (area: SelectedArea) => void;
}) {
  if (!matches || (loading && matches.length === 0)) {
    return <p className="px-4 py-3 text-neutral-600">Đang tìm...</p>;
  }
  if (matches.length === 0) {
    return (
      <p className="px-4 py-3">
        Không tìm thấy khu vực này. Thử gõ tên tỉnh, hoặc tên quận/huyện trước đây.
      </p>
    );
  }
  return groupAreaMatches(matches).map((group, index) => (
    <section key={group.heading ?? `current-${index}`}>
      {group.heading && (
        <h3 className="bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-700">
          {group.heading}, nay thuộc:
        </h3>
      )}
      <ul>
        {group.matches.map((match) => (
          <li
            key={`${match.province_code}-${match.ward_code}`}
            className="border-b border-neutral-100"
          >
            <button type="button" className={ROW} onClick={() => onPick(toSelectedArea(match))}>
              <span className="block font-medium">{match.ward_name ?? match.province_name}</span>
              <span className="block text-sm text-neutral-600">
                {match.ward_name ? match.province_name : provinceNote}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  ));
}
