import Link from "next/link";
import { PRIMARY_BUTTON } from "@/components/ui/form";

export default function PartnerCardNotFound() {
  return (
    <>
      <h1 className="text-xl font-bold">Không tìm thấy thẻ này</h1>
      <p>Thẻ đã bị xóa hoặc không thuộc tài khoản của bạn.</p>
      <Link href="/doi-tac" className={PRIMARY_BUTTON}>
        Về kho dịch vụ
      </Link>
    </>
  );
}
