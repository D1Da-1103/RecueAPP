"use client";

import { useActionState, useState } from "react";
import { reportCard } from "@/app/(public)/the/[id]/actions";
import { Dialog } from "@/components/ui/dialog";
import { MAX_REPORT_DETAIL, REPORT_REASONS, type ReportState } from "@/lib/reports";

const initialState: ReportState = { status: "idle", message: "" };

export function ReportButton({ cardId }: { cardId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-12 self-start font-medium text-neutral-700 underline underline-offset-4"
      >
        Báo cáo thẻ này
      </button>
      {open && (
        <Dialog title="Báo cáo thẻ" onClose={() => setOpen(false)}>
          <ReportForm cardId={cardId} />
        </Dialog>
      )}
    </>
  );
}

function ReportForm({ cardId }: { cardId: string }) {
  const [state, action, pending] = useActionState(reportCard.bind(null, cardId), initialState);
  // Giữ trong state để không mất nội dung đã nhập khi gửi lỗi.
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");

  if (state.status === "done") {
    return (
      <p role="status" className="p-4 text-lg">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
      <fieldset>
        <legend className="font-medium">Lý do</legend>
        {REPORT_REASONS.map((item) => (
          <label key={item.value} className="flex min-h-12 items-center gap-3">
            <input
              type="radio"
              name="reason"
              value={item.value}
              required
              checked={reason === item.value}
              onChange={() => setReason(item.value)}
              className="size-5 shrink-0 accent-red-700"
            />
            {item.label}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Mô tả thêm (không bắt buộc)</span>
        <textarea
          name="detail"
          rows={4}
          maxLength={MAX_REPORT_DETAIL}
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          className="rounded-lg border border-neutral-400 p-3 text-base"
        />
      </label>
      {state.status === "error" && (
        <p role="alert" className="font-medium text-red-700">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-lg bg-red-700 px-4 font-bold text-white disabled:opacity-60"
      >
        {pending ? "Đang gửi..." : "Gửi báo cáo"}
      </button>
    </form>
  );
}
