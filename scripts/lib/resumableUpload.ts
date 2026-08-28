// Resumable (tus 1.0.0) uploader for Supabase Storage.
//
// Supabase Storage exposes a tus endpoint at
//   {SUPABASE_URL}/storage/v1/upload/resumable
// which supports creation + PATCH chunking + HEAD offset probing. That gives us
// true multipart/resumable semantics: an interrupted run can pick the same
// upload URL back up at the byte offset the server actually persisted.
//
// Upload URLs are cached in a local state file (default `.upload-state.json`
// in the output directory) keyed by object path + size + mtime, so re-running
// the generator with --upload resumes instead of re-sending whole shards.

const TUS_VERSION = "1.0.0";
// Supabase requires chunks to be a multiple of its part size; 6 MiB is the
// documented minimum/recommended chunk for the resumable endpoint.
export const CHUNK_SIZE = 6 * 1024 * 1024;

export interface UploaderOptions {
  supabaseUrl: string;
  /** service_role key (or any key whose RLS allows writes to the bucket) */
  apiKey: string;
  bucket: string;
  /** key prefix inside the bucket, e.g. "caduceus/2026-08-01" */
  prefix?: string;
  /** where to persist resume state; defaults to `${stateDir}/.upload-state.json` */
  stateFile: string;
  /** overwrite an existing object instead of failing */
  upsert?: boolean;
  onProgress?: (info: { objectPath: string; sent: number; total: number }) => void;
}

interface StateEntry {
  uploadUrl: string;
  size: number;
  mtime: number;
  completedAt?: string;
}

type State = Record<string, StateEntry>;

function b64(s: string) {
  return btoa(unescape(encodeURIComponent(s)));
}

export class ResumableUploader {
  private state: State = {};
  private loaded = false;

  constructor(private opts: UploaderOptions) {}

  private get endpoint() {
    return `${this.opts.supabaseUrl.replace(/\/$/, "")}/storage/v1/upload/resumable`;
  }

  private headers(extra: Record<string, string> = {}) {
    return {
      authorization: `Bearer ${this.opts.apiKey}`,
      "x-upsert": this.opts.upsert === false ? "false" : "true",
      "tus-resumable": TUS_VERSION,
      ...extra,
    };
  }

  private async loadState() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      this.state = JSON.parse(await Deno.readTextFile(this.opts.stateFile));
    } catch {
      this.state = {};
    }
  }

  private async saveState() {
    await Deno.writeTextFile(this.opts.stateFile, JSON.stringify(this.state, null, 2));
  }

  objectPath(filename: string) {
    const p = (this.opts.prefix ?? "").replace(/^\/+|\/+$/g, "");
    return p ? `${p}/${filename}` : filename;
  }

  /** Create a fresh tus upload and return its upload URL. */
  private async createUpload(objectPath: string, size: number, contentType: string) {
    const res = await fetch(this.endpoint, {
      method: "POST",
      headers: this.headers({
        "upload-length": String(size),
        "upload-metadata": [
          `bucketName ${b64(this.opts.bucket)}`,
          `objectName ${b64(objectPath)}`,
          `contentType ${b64(contentType)}`,
          `cacheControl ${b64("3600")}`,
        ].join(","),
      }),
    });
    if (res.status !== 201) {
      throw new Error(`tus create failed (${res.status}): ${await res.text()}`);
    }
    const loc = res.headers.get("location");
    if (!loc) throw new Error("tus create returned no Location header");
    return loc.startsWith("http") ? loc : `${this.endpoint}/${loc.replace(/^\//, "")}`;
  }

  /** Ask the server how many bytes it already holds; null when the URL is dead. */
  private async serverOffset(uploadUrl: string): Promise<number | null> {
    const res = await fetch(uploadUrl, { method: "HEAD", headers: this.headers() });
    if (res.status === 404 || res.status === 410) return null;
    if (!res.ok) return null;
    const off = res.headers.get("upload-offset");
    return off === null ? null : Number(off);
  }

  /**
   * Upload a local file with resume. Returns the storage object path.
   * Safe to call repeatedly: already-completed files are skipped.
   */
  async uploadFile(
    localPath: string,
    filename = localPath.split("/").pop()!,
    contentType = "application/x-ndjson",
  ): Promise<{ objectPath: string; skipped: boolean; bytes: number }> {
    await this.loadState();
    const objectPath = this.objectPath(filename);
    const stat = await Deno.stat(localPath);
    const size = stat.size;
    const mtime = stat.mtime?.getTime() ?? 0;
    const key = `${this.opts.bucket}:${objectPath}`;

    const prev = this.state[key];
    const sameFile = prev && prev.size === size && prev.mtime === mtime;
    if (sameFile && prev.completedAt) {
      return { objectPath, skipped: true, bytes: size };
    }

    let uploadUrl = sameFile ? prev.uploadUrl : "";
    let offset = 0;
    if (uploadUrl) {
      const probed = await this.serverOffset(uploadUrl);
      if (probed === null) uploadUrl = "";
      else offset = probed;
    }
    if (!uploadUrl) {
      uploadUrl = await this.createUpload(objectPath, size, contentType);
      offset = 0;
    }

    this.state[key] = { uploadUrl, size, mtime };
    await this.saveState();

    const file = await Deno.open(localPath, { read: true });
    try {
      while (offset < size) {
        const len = Math.min(CHUNK_SIZE, size - offset);
        const buf = new Uint8Array(len);
        await file.seek(offset, Deno.SeekMode.Start);
        let read = 0;
        while (read < len) {
          const n = await file.read(buf.subarray(read));
          if (n === null) break;
          read += n;
        }

        const res = await fetch(uploadUrl, {
          method: "PATCH",
          headers: this.headers({
            "content-type": "application/offset+octet-stream",
            "upload-offset": String(offset),
          }),
          body: buf.subarray(0, read),
        });

        if (res.status === 409 || res.status === 460) {
          // Offset conflict — re-sync with the server and retry the loop.
          const probed = await this.serverOffset(uploadUrl);
          if (probed === null) throw new Error("upload expired mid-flight; rerun to restart");
          offset = probed;
          continue;
        }
        if (!(res.status === 204 || res.status === 200)) {
          throw new Error(`tus PATCH failed (${res.status}): ${await res.text()}`);
        }
        offset = Number(res.headers.get("upload-offset") ?? offset + read);
        this.opts.onProgress?.({ objectPath, sent: offset, total: size });
      }
    } finally {
      file.close();
    }

    this.state[key] = { uploadUrl, size, mtime, completedAt: new Date().toISOString() };
    await this.saveState();
    return { objectPath, skipped: false, bytes: size };
  }

  /** Upload an in-memory payload (used for manifests). */
  async uploadText(filename: string, text: string, contentType = "application/json") {
    const tmp = await Deno.makeTempFile({ suffix: ".upload" });
    try {
      await Deno.writeTextFile(tmp, text);
      return await this.uploadFile(tmp, filename, contentType);
    } finally {
      await Deno.remove(tmp).catch(() => {});
    }
  }
}
