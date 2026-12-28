"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef } from "react";
import { type FormState, IDLE } from "@/lib/form-state";

/**
 * useActionState cho form, giữ lại nội dung đã nhập khi có lỗi (mặc định React xóa trắng
 * form sau mỗi action) và đưa tiêu điểm tới ô lỗi đầu tiên.
 */
export function useFormAction(
  action: (state: FormState, formData: FormData) => Promise<FormState>,
) {
  const [state, dispatch, pending] = useActionState(action, IDLE);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.errors) ref.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid]")?.focus();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  // Vẫn truyền action để form gửi bằng POST nếu người dùng bấm trước khi trang tải xong.
  return { state, pending, formProps: { ref, action: dispatch, onSubmit } };
}
