const MAX_EDGE = 1600;

/**
 * Thu nhỏ và nén thành JPEG ngay trên máy: tải nhanh hơn khi mạng yếu và bỏ luôn
 * vị trí GPS mà điện thoại gắn trong ảnh. Lỗi nếu trình duyệt không đọc được ảnh.
 */
export async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG không có trong suốt; không tô nền thì vùng trong suốt thành màu đen.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Không nén được ảnh"))),
      "image/jpeg",
      0.8,
    ),
  );
}
