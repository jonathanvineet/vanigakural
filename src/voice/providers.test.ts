import { afterEach, expect, it, vi } from "vitest";
import { POST as extract } from "@/app/api/extract/route";
import { GET as parakeetStatus, POST as parakeetProxy } from "@/app/api/parakeet/route";
import { GET as wisprStatus, POST as wisprToken } from "@/app/api/wispr-token/route";
import { extractLocal } from "@/nlu/extractLocal";
import { transcribeWispr, warmUpWispr } from "./wispr";
import { parakeetAvailable, transcribeParakeet } from "./parakeet";
import { encodeWav } from "./wav";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const request = (body: object) => new Request("http://localhost/api/test", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

it("reports missing configuration without contacting providers", async () => {
  vi.stubEnv("WISPR_API_KEY", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  const upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
  expect(await wisprStatus().json()).toEqual({ configured: false });
  expect((await wisprToken(request({}))).status).toBe(503);
  expect((await extract(request({ text: "an update" }))).status).toBe(503);
  expect(upstream).not.toHaveBeenCalled();
});

it("refreshes an expired Wispr JWT once and keeps transcription provenance", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ access_token: "old", expires_in: 3600 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ access_token: "new", expires_in: 3600 }))
    .mockResolvedValueOnce(Response.json({ id: "voice-id", text: "Test update", detected_language: "en" }));
  vi.stubGlobal("fetch", fetch);
  const result = await transcribeWispr("wav-fixture", new AbortController().signal, "tanglish");
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(fetch.mock.calls[3][1].headers.Authorization).toBe("Bearer new");
  expect(JSON.parse(fetch.mock.calls[1][1].body).language).toEqual(["ta", "en"]);
  expect(JSON.parse(fetch.mock.calls[3][1].body).language).toEqual(["ta", "en"]);
  expect(result).toMatchObject({ text: "Test update", meta: { engine: "wispr", wispr_id: "voice-id", detected_language: "en" } });
});

it("retries a Wispr 500 once and reports 413 plainly", async () => {
  const ok = Response.json({ id: "id-2", text: "Retry worked", detected_language: "en" });
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(ok)
    .mockResolvedValueOnce(new Response(null, { status: 413 }));
  vi.stubGlobal("fetch", fetch);
  // Token is cached from the previous test's refresh, so only client_api calls happen here.
  expect((await transcribeWispr("wav", new AbortController().signal)).text).toBe("Retry worked");
  await expect(transcribeWispr("wav", new AbortController().signal)).rejects.toThrow(/too long/);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("warms up Wispr at most once a minute with an unauthenticated GET", () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null));
  vi.stubGlobal("fetch", fetch);
  warmUpWispr(1_000_000);
  warmUpWispr(1_030_000);
  warmUpWispr(1_070_000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][0]).toBe("https://platform-api.wisprflow.ai/api/v1/dash/warmup_dash");
  expect(fetch.mock.calls[0][1]).toMatchObject({ method: "GET" });
  expect(fetch.mock.calls[0][1].headers).toBeUndefined();
});

it("accepts validated online extraction and rejects out-of-range quantities", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  vi.stubEnv("ANTHROPIC_MODEL", "test-only");
  const event = extractLocal("200 M6 rivets received");
  const reply = (value: object) => Response.json({ content: [{ type: "text", text: JSON.stringify(value) }] });
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(reply(event))
    .mockResolvedValueOnce(reply({ ...event, quantity: -1 })));
  expect(await (await extract(request({ text: "200 M6 rivets received" }))).json()).toEqual({ event });
  expect((await extract(request({ text: "200 M6 rivets received" }))).status).toBe(502);
});

it("checks Parakeet only for explicit English recordings", async () => {
  const upstream = vi.fn().mockResolvedValue(Response.json({ configured: true }));
  vi.stubGlobal("fetch", upstream);
  const signal = new AbortController().signal;
  expect(await parakeetAvailable({ mode: "auto", usual: "en" }, signal)).toBe(false);
  expect(await parakeetAvailable({ mode: "ta" }, signal)).toBe(false);
  expect(await parakeetAvailable({ mode: "hi" }, signal)).toBe(false);
  expect(await parakeetAvailable({ mode: "hinglish" }, signal)).toBe(false);
  expect(await parakeetAvailable({ mode: "en" }, signal)).toBe(true);
  expect(upstream).toHaveBeenCalledTimes(1);
});

it("forwards bounded WAV bytes and preserves Parakeet transcript attribution", async () => {
  vi.stubEnv("PARAKEET_URL", "http://parakeet:8092");
  const realWav = encodeWav(new Float32Array(16000), 16000);
  const upstream = vi.fn()
    .mockResolvedValueOnce(Response.json({ ready: true }))
    .mockResolvedValueOnce(Response.json({ text: " 400 kilograms of rebar received. " }))
    .mockResolvedValueOnce(Response.json({ error: "silence" }, { status: 422 }));
  vi.stubGlobal("fetch", upstream);
  expect(await parakeetStatus().then((response) => response.json())).toEqual({ configured: true });
  const wavRequest = (body: ArrayBuffer) => new Request("http://localhost/api/parakeet", {
    method: "POST", headers: { "Content-Type": "audio/wav" }, body,
  });
  expect((await parakeetProxy(wavRequest(new ArrayBuffer(960045)))).status).toBe(413);
  expect((await parakeetProxy(request({}))).status).toBe(415);
  expect(await (await parakeetProxy(wavRequest(realWav))).json()).toEqual({ text: "400 kilograms of rebar received." });
  expect(upstream.mock.calls[1][1].body).toEqual(new Uint8Array(realWav));
  expect((await parakeetProxy(wavRequest(realWav))).status).toBe(422);

  const proxy = vi.fn().mockResolvedValue(Response.json({ text: "Yes." }));
  vi.stubGlobal("fetch", proxy);
  expect(await transcribeParakeet(btoa("RIFF"), new AbortController().signal))
    .toMatchObject({ text: "Yes.", meta: { engine: "parakeet" } });
  expect(Array.from(proxy.mock.calls[0][1].body)).toEqual([82, 73, 70, 70]);
});
