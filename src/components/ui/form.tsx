import type { ComponentProps, ReactNode } from "react";
import type { FormState } from "@/lib/form-state";

export const INPUT =
  "min-h-12 w-full rounded-lg border border-neutral-400 bg-white px-3 text-base aria-invalid:border-red-700";
export const PRIMARY_BUTTON =
  "flex min-h-12 items-center justify-center rounded-lg bg-red-700 px-6 font-bold text-white active:bg-red-800 disabled:opacity-60";
export const SECONDARY_BUTTON =
  "flex min-h-12 items-center justify-center rounded-lg border border-neutral-400 px-4 font-medium active:bg-neutral-100 disabled:opacity-60";

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="text-sm font-medium text-red-700">
      {children}
    </p>
  );
}

export function TextField({
  label,
  hint,
  error,
  name,
  ...input
}: { label: string; hint?: string; error?: string; name: string } & ComponentProps<"input">) {
  const noteId = `${name}-note`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        className={INPUT}
        {...input}
      />
      {error ? (
        <FieldError id={noteId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={noteId} className="text-sm text-neutral-600">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.status === "idle") return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`font-medium ${isError ? "text-red-700" : "text-green-800"}`}
    >
      {state.message}
    </p>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
      {pending ? "Đang xử lý..." : children}
    </button>
  );
}
