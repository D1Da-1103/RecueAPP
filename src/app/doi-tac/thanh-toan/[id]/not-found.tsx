import Link from "next/link";
import { PRIMARY_BUTTON } from "@/components/ui/form";

export default function OrderNotFound() {
  return (
    <>
      <h1 className="text-xl font-bold">Không tìm thấy đơn thanh toán</h1>
      <p>Đơn không tồn tại hoặc không thuộc tài khoản của bạn.</p>
      <Link href="/doi-tac" className={PRIMARY_BUTTON}>
        Về kho dịch vụ
      </Link>
    </>
  );
}
