import Link from "next/link";

export default function CardNotFound() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-xl font-bold">Thẻ này không còn hiển thị</h1>
      <p className="mt-2">Thợ có thể đã ngừng nhận khách. Hãy tìm thợ khác gần bạn.</p>
      <Link
        href="/"
        className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-red-700 px-6 font-bold text-white"
      >
        Tìm thợ khác
      </Link>
    </main>
  );
}
