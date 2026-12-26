/** Báo lỗi rõ ràng thay vì để thư viện phía sau báo lỗi khó hiểu. */
export function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Thiếu biến môi trường ${name}. Xem hướng dẫn trong .env.example.`);
  }
  return value;
}
