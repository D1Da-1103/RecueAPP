export type FormState = {
  status: "idle" | "done" | "error";
  message: string;
  /** Lỗi theo tên ô nhập. */
  errors?: Record<string, string>;
};

export const IDLE: FormState = { status: "idle", message: "" };

export const done = (message: string): FormState => ({ status: "done", message });

export const failure = (message: string, errors?: Record<string, string>): FormState => ({
  status: "error",
  message,
  errors,
});

export function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}
