export type BankAccount = { bank: string; number: string; holder: string };

/** https://docs.sepay.vn/tao-qr-code-vietqr-dong.html */
export function vietQrUrl(
  account: BankAccount,
  order: { amount: number; code: string },
  { download = false } = {},
): string {
  const url = new URL("https://vietqr.app/img");
  url.searchParams.set("acc", account.number);
  url.searchParams.set("bank", account.bank);
  url.searchParams.set("amount", String(order.amount));
  url.searchParams.set("des", order.code);
  url.searchParams.set("template", "compact");
  if (download) url.searchParams.set("download", "true");
  return url.href;
}
