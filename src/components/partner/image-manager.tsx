"use client";

import Image from "next/image";
import { type ChangeEvent, useState } from "react";
import { addCardImage, removeCardImage } from "@/app/doi-tac/actions";
import { SECONDARY_BUTTON } from "@/components/ui/form";
import { CARD_IMAGE_BUCKET, MAX_CARD_IMAGES } from "@/lib/images";
import { shrinkImage } from "@/lib/partner/shrink-image";
import { createClient } from "@/lib/supabase/client";

/** crypto.randomUUID không có khi thử trên điện thoại qua http://192.168..., nên không dùng. */
function randomHex() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function uploadImage(cardId: string, file: File): Promise<string | null> {
  let blob: Blob;
  try {
    blob = await shrinkImage(file);
  } catch {
    return `Không đọc được "${file.name}". Hãy chọn ảnh JPG hoặc PNG.`;
  }
  // Tải thẳng lên Storage, không qua server Next.js; policy của bucket kiểm tra chủ thẻ.
  const path = `${cardId}/${randomHex()}.jpg`;
  const { error } = await createClient()
    .storage.from(CARD_IMAGE_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) {
    console.error(error);
    return "Chưa tải được ảnh lên. Kiểm tra kết nối mạng rồi thử lại.";
  }
  return addCardImage(cardId, path);
}

export function ImageManager({
  cardId,
  images,
}: {
  cardId: string;
  images: { id: string; url: string }[];
}) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const room = MAX_CARD_IMAGES - images.length;

  async function run(label: string, task: () => Promise<string | null>) {
    setBusy(label);
    setError("");
    try {
      setError((await task()) ?? "");
    } catch {
      setError("Mất kết nối. Hãy thử lại.");
    } finally {
      setBusy("");
    }
  }

  function add(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    if (files.length > room) {
      setError(`Chỉ thêm được ${room} ảnh nữa.`);
      return;
    }
    run("Đang tải ảnh lên...", async () => {
      for (const file of files) {
        const problem = await uploadImage(cardId, file);
        if (problem) return problem;
      }
      return null;
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">
        Ảnh ({images.length}/{MAX_CARD_IMAGES})
      </h2>
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3">
          {images.map((image, index) => (
            <li key={image.id} className="flex flex-col gap-1">
              <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-neutral-100">
                <Image
                  src={image.url}
                  alt={`Ảnh ${index + 1}`}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              {confirming === image.id ? (
                <div className="flex">
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => {
                      setConfirming(null);
                      run("Đang xóa ảnh...", () => removeCardImage(image.id));
                    }}
                    className="min-h-11 flex-1 font-bold text-red-700"
                  >
                    Xóa hẳn
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    className="min-h-11 flex-1"
                  >
                    Giữ lại
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => setConfirming(image.id)}
                  aria-label={`Xóa ảnh ${index + 1}`}
                  className="min-h-11 text-neutral-700"
                >
                  Xóa
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <label
          className={`${SECONDARY_BUTTON} cursor-pointer has-focus-visible:outline-2 ${busy ? "opacity-60" : ""}`}
        >
          {busy || "Thêm ảnh"}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={!!busy}
            onChange={add}
            className="sr-only"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="font-medium text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
