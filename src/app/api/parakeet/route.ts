export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 44 + 30 * 16000 * 2;
const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const service = () => process.env.PARAKEET_URL?.trim()?.replace(/\/+$/, "");

export async function GET() {
  const url = service();
  if (!url) return respond({ configured: false });
  try {
    const response = await fetch(`${url}/health`, { cache: "no-store", signal: AbortSignal.timeout(800) });
    return respond({ configured: response.ok && (await response.json()).ready === true });
  } catch {
    return respond({ configured: false });
  }
}

async function readWav(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size <= 44) return null;
  const wav = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { wav.set(chunk, offset); offset += chunk.byteLength; }
  return wav;
}

export async function POST(request: Request) {
  const url = service();
  if (!url) return respond({ error: "Parakeet is not configured." }, 503);
  if (request.headers.get("sec-fetch-site") === "cross-site") return respond({ error: "Open the app directly." }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "audio/wav") {
    return respond({ error: "Expected audio/wav." }, 415);
  }
  if (Number(request.headers.get("content-length")) > MAX_BYTES) {
    return respond({ error: "Keep the recording under 30 seconds." }, 413);
  }
  try {
    const wav = await readWav(request);
    if (!wav) return respond({ error: "Send a WAV recording of at most 30 seconds." }, 413);
    const upstream = await fetch(`${url}/transcribe`, {
      method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]), cache: "no-store",
    });
    if (upstream.status === 422) return respond({ error: "No usable speech was detected. Move closer and try again." }, 422);
    if (upstream.status === 400 || upstream.status === 413) return respond({ error: "The recording could not be decoded. Record again." }, 400);
    if (!upstream.ok) return respond({ error: "Parakeet is temporarily unavailable. Retry the recording." }, 503);
    const result = await upstream.json();
    if (typeof result.text !== "string" || !result.text.trim()) return respond({ error: "Parakeet returned no transcript." }, 502);
    return respond({ text: result.text.trim() });
  } catch {
    return respond({ error: "Parakeet is temporarily unavailable. Retry the recording." }, 503);
  }
}
