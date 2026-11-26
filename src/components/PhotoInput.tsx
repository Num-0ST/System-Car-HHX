"use client";
// Camera/photo input that shrinks the picture on the phone before upload (fast on slow mobile data)
import { useRef, useState } from "react";

const MAX_SIDE = 1600;

async function compress(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/heic") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function PhotoInput({
  name,
  label,
  takeLabel,
  retakeLabel,
  required = false,
  big = false,
  accept = "image/*",
}: {
  name: string;
  label: string;
  takeLabel: string;
  retakeLabel: string;
  required?: boolean;
  big?: boolean;
  accept?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return setPreview(null);
    setBusy(true);
    const small = await compress(f);
    if (small !== f) {
      const dt = new DataTransfer();
      dt.items.add(small);
      e.target.files = dt.files;
    }
    setPreview(small.type.startsWith("image/") ? URL.createObjectURL(small) : null);
    setBusy(false);
  }

  return (
    <div>
      <span className="label">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-600 hover:border-blue-400 ${big ? "min-h-40 p-4 text-lg" : "min-h-24 p-3"}`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="max-h-56 rounded-lg object-contain" />
        ) : (
          <span className="font-semibold">{busy ? "..." : takeLabel}</span>
        )}
        {preview && <span className="text-sm text-blue-600">{retakeLabel}</span>}
        <input
          ref={ref}
          type="file"
          name={name}
          accept={accept}
          capture={accept.startsWith("image") ? "environment" : undefined}
          required={required}
          onChange={onChange}
          className="sr-only"
        />
      </label>
    </div>
  );
}
