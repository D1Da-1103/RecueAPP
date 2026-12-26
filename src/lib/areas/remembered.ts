"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { SelectedArea } from "./types";

const KEY = "rescue.area";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// Trình duyệt ở chế độ riêng tư có thể chặn localStorage; khi đó chỉ là không nhớ khu vực.
function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberArea(area: SelectedArea) {
  try {
    localStorage.setItem(KEY, JSON.stringify(area));
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

export function parseArea(raw: string | null): SelectedArea | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SelectedArea> | null;
    return typeof value?.provinceCode === "string" && typeof value.provinceName === "string"
      ? (value as SelectedArea)
      : null;
  } catch {
    return null;
  }
}

/** Khu vực đã chọn lần trước, hoặc null. */
export function useRememberedArea(): SelectedArea | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => parseArea(raw), [raw]);
}
