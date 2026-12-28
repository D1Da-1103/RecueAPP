"use client";

import { startPayment } from "@/app/doi-tac/actions";
import { FormMessage, PRIMARY_BUTTON } from "@/components/ui/form";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatVnd } from "@/lib/format";
import { RENEWAL_DAYS, RENEWAL_PRICE } from "@/lib/payment/renewal";

export function PayButton({
  cardId,
  cardName,
  renew,
}: {
  cardId: string;
  cardName: string;
  renew: boolean;
}) {
  const { state, pending, formProps } = useFormAction(startPayment.bind(null, cardId));
  const verb = renew ? "Gia hạn" : "Đăng tin";
  return (
    <form {...formProps} className="flex flex-col gap-2">
      <button
        type="submit"
        disabled={pending}
        aria-label={`${verb} thẻ ${cardName}, ${formatVnd(RENEWAL_PRICE)} cho ${RENEWAL_DAYS} ngày`}
        className={PRIMARY_BUTTON}
      >
        {pending ? "Đang xử lý..." : `${verb} ${RENEWAL_DAYS} ngày · ${formatVnd(RENEWAL_PRICE)}`}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
