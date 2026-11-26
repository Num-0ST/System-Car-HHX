import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./data/uploads");
const MAX = 15 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

export class UploadError extends Error {}

export function hasFile(f: FormDataEntryValue | null): f is File {
  return typeof f === "object" && f !== null && "size" in f && (f as File).size > 0;
}

/** Saves an uploaded image/PDF and returns its relative path (served at /files/<path>) */
export async function saveUpload(file: File, folder: string, allowPdf = false): Promise<string> {
  const ext = EXT[file.type];
  if (!ext || (ext === "pdf" && !allowPdf) || file.size > MAX) throw new UploadError("photoInvalid");
  const now = new Date();
  const sub = `${folder}/${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  await mkdir(path.join(UPLOAD_DIR, sub), { recursive: true });
  const rel = `${sub}/${randomUUID()}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, rel), Buffer.from(await file.arrayBuffer()));
  return rel;
}

export async function maybeUpload(f: FormDataEntryValue | null, folder: string, allowPdf = false) {
  return hasFile(f) ? saveUpload(f, folder, allowPdf) : null;
}
