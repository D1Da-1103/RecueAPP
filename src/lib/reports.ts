export const REPORT_REASONS = [
  { value: "WRONG_PHONE", label: "Số điện thoại sai hoặc không liên lạc được" },
  { value: "WRONG_INFO", label: "Thông tin trên thẻ không đúng" },
  { value: "OVERPRICED", label: "Thu tiền cao hơn giá đã báo" },
  { value: "FRAUD", label: "Có dấu hiệu lừa đảo" },
  { value: "OTHER", label: "Lý do khác" },
] as const;

export const MAX_REPORT_DETAIL = 1000;

export type ReportState = { status: "idle" | "done" | "error"; message: string };
