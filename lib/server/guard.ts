import { NextResponse } from "next/server";

type GuardOptions = {
  limit: number;
  windowMs?: number;
  maxBodyBytes?: number;
};

type Bucket = { hits: number[] };
const buckets = new Map<string, Bucket>();
const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_BODY_LIMIT = 64 * 1024;

function requestHost(req: Request): string {
  return (req.headers.get("host") || new URL(req.url).host).toLowerCase();
}

function allowedHosts(req: Request): Set<string> {
  const hosts = new Set<string>([requestHost(req)]);
  for (const value of [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (value) hosts.add(value.replace(/^https?:\/\//i, "").split("/")[0].toLowerCase());
  }
  return hosts;
}

function sameOrigin(req: Request): boolean {
  const hostSet = allowedHosts(req);
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  if (!origin && !referer) return false;
  for (const candidate of [origin, referer]) {
    if (!candidate) continue;
    try {
      const host = new URL(candidate).host.toLowerCase();
      if (hostSet.has(host)) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return req.headers.get("x-real-ip") || forwarded || "unknown";
}

function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((time) => now - time < windowMs);
  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket);
    return true;
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  if (buckets.size > 10_000) {
    for (const [bucketKey, value] of buckets) {
      if (value.hits.length === 0 || now - value.hits[value.hits.length - 1] > windowMs) buckets.delete(bucketKey);
    }
  }
  return false;
}

export async function guardApiRequest(
  req: Request,
  route: string,
  options: GuardOptions,
): Promise<NextResponse | null> {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Request ka source verify nahi hua. Page refresh karke dobara try karo." }, { status: 403 });
  }

  const accessCode = process.env.APP_ACCESS_CODE;
  if (accessCode && req.headers.get("x-access-code") !== accessCode) {
    return NextResponse.json({ error: "Access code sahi nahi hai. App access code check karo." }, { status: 403 });
  }

  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_BODY_LIMIT;
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > maxBodyBytes) {
    return NextResponse.json({ error: "Request bahut badi hai. 64 KB se chhota data bhejo." }, { status: 413 });
  }

  const ip = clientIp(req);
  if (rateLimited(`${route}:${ip}`, options.limit, options.windowMs ?? DEFAULT_WINDOW_MS)) {
    return NextResponse.json({ error: "Bahut saari requests aa rahi hain. Ek minute rukkar dobara try karo." }, { status: 429 });
  }

  return null;
}

export async function readGuardedJson<T>(req: Request, maxBytes = DEFAULT_BODY_LIMIT): Promise<T> {
  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  const reader = req.body?.getReader();
  if (!reader) throw new Error("INVALID_BODY");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("REQUEST_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export function guardedBodyError(error: unknown): NextResponse {
  if (error instanceof Error && error.message === "REQUEST_TOO_LARGE") {
    return NextResponse.json({ error: "Request bahut badi hai. 64 KB se chhota data bhejo." }, { status: 413 });
  }
  return NextResponse.json({ error: "Request body sahi format mein nahi hai." }, { status: 400 });
}
