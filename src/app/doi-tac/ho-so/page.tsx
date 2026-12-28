import Link from "next/link";
import { PartnerPage } from "@/components/partner/partner-page";
import { signOut } from "@/app/(auth)/actions";
import { ProfileForm } from "@/components/partner/profile-forms";
import { SECONDARY_BUTTON } from "@/components/ui/form";
import { requireUser } from "@/lib/auth";
import { getMyProfile } from "@/lib/data/partner";

export default function ProfilePage() {
  return (
    <PartnerPage>
      <ProfileContent />
    </PartnerPage>
  );
}

async function ProfileContent() {
  const [user, profile] = await Promise.all([requireUser(), getMyProfile()]);
  return (
    <>
      <h1 className="text-2xl font-bold">Hồ sơ</h1>
      <p>
        <span className="block font-medium">Email đăng nhập</span>
        <span className="wrap-anywhere">{user.email}</span>
      </p>
      <ProfileForm displayName={profile.display_name} phone={profile.phone ?? ""} />
      <hr className="border-neutral-200" />
      <Link href="/doi-tac/mat-khau" className={SECONDARY_BUTTON}>
        Đổi mật khẩu
      </Link>
      <form action={signOut}>
        <button type="submit" className={`${SECONDARY_BUTTON} w-full`}>
          Đăng xuất
        </button>
      </form>
    </>
  );
}
