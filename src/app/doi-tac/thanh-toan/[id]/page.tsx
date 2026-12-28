import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyRow } from "@/components/partner/copy-row";
import { PartnerPage } from "@/components/partner/partner-page";
import { PaymentWatcher } from "@/components/partner/payment-watcher";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/form";
import { getMyOrder, type PartnerCard, type PaymentOrder } from "@/lib/data/partner";
import { formatDate, formatVnd } from "@/lib/format";
import { getBankAccount } from "@/lib/payment/account";
import { RENEWAL_DAYS } from "@/lib/payment/renewal";
import { vietQrUrl } from "@/lib/payment/vietqr";

export default function PaymentPage(props: PageProps<"/doi-tac/thanh-toan/[id]">) {
  return (
    <PartnerPage>
      <PaymentContent {...props} />
    </PartnerPage>
  );
}

async function PaymentContent({ params }: PageProps<"/doi-tac/thanh-toan/[id]">) {
  const result = await getMyOrder((await params).id);
  if (!result) notFound();
  const { order, card } = result;
  return order.status === "PAID" ? (
    <Paid order={order} card={card} />
  ) : (
    <Pending order={order} card={card} />
  );
}

function Paid({ order, card }: { order: PaymentOrder; card: PartnerCard }) {
  return (
    <>
      <h1 className="text-2xl font-bold">Đã nhận thanh toán</h1>
      <p role="status" className="rounded-lg bg-green-100 p-3 text-green-900">
        Đã nhận {formatVnd(order.amount)} cho thẻ {card.name}. Hạn mới: {formatDate(order.new_expired_at!)}.
      </p>
      {card.suspended_at ? (
        <p>Thẻ đang bị khóa nên khách vẫn chưa thấy.</p>
      ) : (
        <Link href={`/the/${card.id}`} className={PRIMARY_BUTTON}>
          Xem thẻ như khách
        </Link>
      )}
      <Link href="/doi-tac" className={SECONDARY_BUTTON}>
        Về kho dịch vụ
      </Link>
    </>
  );
}

function Pending({ order, card }: { order: PaymentOrder; card: PartnerCard }) {
  const account = getBankAccount();
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Chuyển khoản {formatVnd(order.amount)}</h1>
        <p className="mt-1">
          Hiển thị thẻ {card.name} thêm {RENEWAL_DAYS} ngày.
        </p>
      </div>
      {card.suspended_at && (
        <p role="alert" className="rounded-lg border border-red-700 p-3">
          Thẻ đang bị khóa. Trả tiền vẫn được cộng hạn nhưng khách chưa thấy thẻ cho tới khi được mở
          khóa.
        </p>
      )}
      <Image
        src={vietQrUrl(account, order)}
        alt="Mã VietQR để chuyển khoản. Thông tin đầy đủ ở bên dưới."
        width={280}
        height={280}
        unoptimized
        loading="eager"
        className="self-center rounded-lg bg-neutral-100 object-contain"
      />
      <a href={vietQrUrl(account, order, { download: true })} className={SECONDARY_BUTTON}>
        Tải mã QR về máy
      </a>
      <p className="text-sm text-neutral-700">
        Dùng một điện thoại: tải mã về, mở ứng dụng ngân hàng, chọn quét QR từ ảnh. Hoặc chép thông tin
        dưới đây.
      </p>
      <dl className="divide-y divide-neutral-200 border-y border-neutral-200">
        <CopyRow label="Nội dung chuyển khoản" value={order.code} />
        <CopyRow label="Số tiền" value={formatVnd(order.amount)} copy={String(order.amount)} />
        <CopyRow label="Số tài khoản" value={account.number} />
        <div className="py-2">
          <dt className="text-sm text-neutral-600">Ngân hàng và chủ tài khoản</dt>
          <dd className="font-bold">
            {account.bank} - {account.holder}
          </dd>
        </div>
      </dl>
      <p>
        Giữ đúng nội dung và số tiền. Chuyển sai thì thẻ không tự gia hạn và phải chờ quản trị viên xử
        lý.
      </p>
      <PaymentWatcher />
    </>
  );
}
