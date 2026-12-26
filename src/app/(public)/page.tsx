import { HomeFinder } from "@/components/areas/home-finder";
import { getProvinces, getServiceTypes } from "@/lib/data/catalog";

export default async function HomePage() {
  const [services, provinces] = await Promise.all([getServiceTypes(), getProvinces()]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold">Xe bạn gặp sự cố gì?</h1>
        <p className="mt-1 text-neutral-700">Chọn sự cố để gọi thợ gần bạn. Không cần đăng nhập.</p>
      </div>
      <HomeFinder services={services} provinces={provinces} />
    </main>
  );
}
