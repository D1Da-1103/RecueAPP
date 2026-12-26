import type { ReactNode } from "react";

const SERVICE_PATHS: Record<string, ReactNode> = {
  "va-lop": (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21" />
    </>
  ),
  "kich-binh": (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M7 7V4M17 7V4M6.5 13h4M13.5 13h4M15.5 11v4" />
    </>
  ),
  "xe-cau-keo": (
    <>
      <path d="M3 17V8h7v9M10 12h5l4 3v2h-2M10 17h3M12 8l7-4v5" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="15" cy="18" r="2" />
      <path d="M19 9a1.5 1.5 0 1 1-1.5 1.5" />
    </>
  ),
  "sua-khoa": (
    <>
      <circle cx="8" cy="15" r="5" />
      <path d="M11.5 11.5 20 3M16 7l3 3M13.5 9.5l2 2" />
    </>
  ),
  "xe-ngap-nuoc": (
    <>
      <path d="M4 12l2-6h12l2 6M4 12h16v2M4 12v2M8 9.5h8" />
      <path d="M3 17c1.5 0 1.5 1 3 1s1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1M3 21c1.5 0 1.5 1 3 1s1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1" />
    </>
  ),
  "tiep-nhien-lieu": (
    <>
      <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4v3H7z" />
      <path d="M14 11h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-3-3" />
    </>
  ),
};

const WRENCH = (
  <path d="M14.5 6.5a4 4 0 0 1 5-5l-2.6 2.6 3 3 2.6-2.6a4 4 0 0 1-5 5L8 19a2.1 2.1 0 0 1-3-3z" />
);

function Icon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

/** Dịch vụ do admin thêm sau này chưa có hình riêng thì dùng hình cờ lê. */
export function ServiceIcon({ slug, className }: { slug: string; className?: string }) {
  return <Icon className={className}>{SERVICE_PATHS[slug] ?? WRENCH}</Icon>;
}

export function PhoneIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2" />
    </Icon>
  );
}

export function PinIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M12 21c-4-4.5-7-7.8-7-11a7 7 0 0 1 14 0c0 3.2-3 6.5-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </Icon>
  );
}
