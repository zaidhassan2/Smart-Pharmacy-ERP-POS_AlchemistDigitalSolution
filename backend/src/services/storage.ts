import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { env } from "../config/env.js";
import { errors } from "../lib/errors.js";

export type AllowedFileType = "image/jpeg" | "image/png" | "application/pdf";

export interface ValidatedUpload {
  buffer: Buffer;
  mimeType: AllowedFileType;
  extension: ".jpg" | ".png" | ".pdf";
  hash: string;
}

const MAGIC: Array<{ mimeType: AllowedFileType; extension: ".jpg" | ".png" | ".pdf"; bytes: number[] }> = [
  { mimeType: "image/jpeg", extension: ".jpg", bytes: [0xff, 0xd8, 0xff] },
  {
    mimeType: "image/png",
    extension: ".png",
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  { mimeType: "application/pdf", extension: ".pdf", bytes: [0x25, 0x50, 0x44, 0x46] },
];

/**
 * Validate by file signature, not by extension or client-supplied MIME type.
 */
export function validateUpload(buffer: Buffer, declaredMime?: string): ValidatedUpload {
  if (buffer.length === 0) throw errors.validation("The uploaded file is empty");
  if (buffer.length > env.MAX_UPLOAD_BYTES) {
    throw errors.validation("The uploaded file exceeds the maximum allowed size");
  }
  const detected = MAGIC.find((candidate) =>
    candidate.bytes.every((byte, index) => buffer[index] === byte),
  );
  if (!detected) {
    throw errors.validation(
      "Only JPG, PNG or PDF invoices are accepted (file signature validation failed)",
    );
  }
  if (
    declaredMime &&
    declaredMime !== detected.mimeType &&
    !(declaredMime === "image/jpg" && detected.mimeType === "image/jpeg")
  ) {
    // Mismatch is suspicious; trust the signature but reject contradictory declarations.
    throw errors.validation("The declared file type does not match the file content");
  }
  return {
    buffer,
    mimeType: detected.mimeType,
    extension: detected.extension,
    hash: createHash("sha256").update(buffer).digest("hex"),
  };
}

export async function savePrivateFile(upload: ValidatedUpload): Promise<string> {
  const now = new Date();
  const relativeDir = join(String(now.getUTCFullYear()), String(now.getUTCMonth() + 1).padStart(2, "0"));
  const absoluteDir = resolve(env.UPLOAD_DIR, relativeDir);
  await mkdir(absoluteDir, { recursive: true });
  const filename = `${randomUUID()}${upload.extension}`;
  await writeFile(join(absoluteDir, filename), upload.buffer, { mode: 0o600 });
  return join(relativeDir, filename).split(sep).join("/");
}

export function resolveStoredFile(storageKey: string): string {
  const root = resolve(env.UPLOAD_DIR);
  const target = resolve(root, storageKey);
  if (!target.startsWith(root + sep)) {
    throw errors.forbidden("Invalid file reference");
  }
  return target;
}

export async function readStoredFile(storageKey: string): Promise<Buffer> {
  return readFile(resolveStoredFile(storageKey));
}

export async function deleteStoredFile(storageKey: string): Promise<void> {
  try {
    await unlink(resolveStoredFile(storageKey));
  } catch {
    // Cleanup is best-effort.
  }
}

export function safeDownloadName(original: string): string {
  const base = original.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
  const extension = extname(base).toLowerCase();
  return `invoice-${base.replace(extension, "")}${extension || ".bin"}`;
}
