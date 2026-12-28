import "server-only";

import { requireEnv } from "@/lib/env";
import type { BankAccount } from "./vietqr";

/** Tài khoản nhận tiền, phải là tài khoản đã liên kết với webhook trong SePay. */
export function getBankAccount(): BankAccount {
  return {
    bank: requireEnv("SEPAY_BANK_CODE", process.env.SEPAY_BANK_CODE),
    number: requireEnv("SEPAY_ACCOUNT_NUMBER", process.env.SEPAY_ACCOUNT_NUMBER),
    holder: requireEnv("SEPAY_ACCOUNT_HOLDER", process.env.SEPAY_ACCOUNT_HOLDER),
  };
}
