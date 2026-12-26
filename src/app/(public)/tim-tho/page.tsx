import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AreaFilter } from "@/components/areas/area-filter";
import { CardList } from "@/components/cards/card-list";
import { areaLabel, type SelectedArea } from "@/lib/areas/types";
import { searchCards } from "@/lib/data/cards";
import { getProvinces, getServiceTypes, resolveArea, type ServiceType } from "@/lib/data/catalog";
import { buildSearchUrl, type CardSearch, PAGE_SIZE, parseCardSearch } from "@/lib/search-url";

export const metadata: Metadata = { title: "Tìm thợ cứu hộ" };

export default function SearchPage({ searchParams }: PageProps<"/tim-tho">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-4">
      <Suspense fallback={<Loading />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SearchContent({
  searchParams,
}: {
  searchParams: PageProps<"/tim-tho">["searchParams"];
}) {
  const search = parseCardSearch(await searchParams);
  const [services, provinces, area] = await Promise.all([
    getServiceTypes(),
    getProvinces(),
    resolveArea(search.provinceCode, search.wardCode),
  ]);
  const service = services.find((item) => item.slug === search.service);

  return (
    <>
      <h1 className="text-xl font-bold">
        {service ? `Thợ ${service.name.toLowerCase()}` : "Thợ cứu hộ"}
      </h1>
      <AreaFilter area={area} service={service?.slug} provinces={provinces} />
      <ServiceFilter services={services} current={service} search={search} />
      {area ? (
        <Suspense key={buildSearchUrl({ ...search, limit: undefined })} fallback={<Loading />}>
          <Results search={search} service={service} area={area} />
        </Suspense>
      ) : (
        <p>Chọn khu vực để xem thợ đang nhận khách gần bạn.</p>
      )}
    </>
  );
}

function ServiceFilter({
  services,
  current,
  search,
}: {
  services: ServiceType[];
  current: ServiceType | undefined;
  search: CardSearch;
}) {
  const options = [{ slug: undefined, name: "Tất cả" }, ...services];
  return (
    <nav aria-label="Lọc theo loại sự cố" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex w-max gap-2">
        {options.map((option) => {
          const active = option.slug === current?.slug;
          return (
            <li key={option.name}>
              <Link
                href={buildSearchUrl({ ...search, limit: undefined, service: option.slug })}
                aria-current={active ? "true" : undefined}
                className={`flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                  active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"
                }`}
              >
                {option.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

async function Results({
  search,
  service,
  area,
}: {
  search: CardSearch;
  service: ServiceType | undefined;
  area: SelectedArea;
}) {
  const cards = await searchCards({
    limit: search.limit,
    service: service?.slug,
    provinceCode: area.provinceCode,
    wardCode: area.wardCode,
  });
  const total = cards[0]?.total_count ?? 0;

  if (total === 0) {
    return (
      <div className="rounded-xl bg-neutral-100 p-4">
        <p className="font-medium">
          Chưa có thợ {service?.name.toLowerCase() ?? "cứu hộ"} nào ở {area.provinceName}.
        </p>
        {service && (
          <Link
            href={buildSearchUrl({ provinceCode: area.provinceCode, wardCode: area.wardCode })}
            className="mt-2 flex min-h-12 items-center font-medium text-red-700"
          >
            Xem mọi thợ cứu hộ ở {area.provinceName}
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
      <p className="text-neutral-700">
        {total} thợ cho {areaLabel(area)}
      </p>
      <CardList cards={cards} area={area} />
      {total > cards.length && (
        <Link
          href={buildSearchUrl({ ...search, limit: search.limit + PAGE_SIZE })}
          scroll={false}
          className="flex min-h-12 items-center justify-center rounded-lg border border-neutral-400 font-medium"
        >
          Xem thêm
        </Link>
      )}
    </>
  );
}

function Loading() {
  return (
    <p role="status" className="py-4 text-neutral-600">
      Đang tìm thợ...
    </p>
  );
}
