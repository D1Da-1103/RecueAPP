"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * Hộp thoại dùng <dialog> của trình duyệt: tự giữ tiêu điểm và đóng bằng Esc.
 * Trên điện thoại chiếm toàn màn hình. Gắn data-autofocus vào ô cần nhập ngay.
 */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // autoFocus của React chạy trước showModal nên không có tác dụng trong <dialog>.
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-white text-foreground backdrop:bg-black/50 sm:m-auto sm:h-[80dvh] sm:max-w-md sm:rounded-2xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-neutral-200 py-1 pr-1 pl-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-12 px-4 font-medium">
            Đóng
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
