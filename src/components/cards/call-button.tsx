"use client";

import { PhoneIcon } from "@/components/ui/icons";
import { formatPhone } from "@/lib/format";
import { trackCardEvent } from "./track";

export function CallButton({
  cardId,
  cardName,
  hotline,
  showNumber = false,
}: {
  cardId: string;
  cardName: string;
  hotline: string;
  showNumber?: boolean;
}) {
  return (
    <a
      href={`tel:${hotline}`}
      onClick={() => trackCardEvent(cardId, "CALL")}
      aria-label={`Gọi ngay ${cardName}, số ${hotline}`}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-red-700 px-4 text-lg font-bold text-white active:bg-red-800"
    >
      <PhoneIcon className="size-5" />
      Gọi ngay{showNumber && ` ${formatPhone(hotline)}`}
    </a>
  );
}
