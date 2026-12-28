import { PartnerPage } from "@/components/partner/partner-page";
import { PasswordForm } from "@/components/partner/profile-forms";
import { requireUser } from "@/lib/auth";

export default function PasswordPage() {
  return (
    <PartnerPage>
      <PasswordContent />
    </PartnerPage>
  );
}

async function PasswordContent() {
  const user = await requireUser();
  return (
    <>
      <h1 className="text-2xl font-bold">Đổi mật khẩu</h1>
      <PasswordForm email={user.email} />
    </>
  );
}
