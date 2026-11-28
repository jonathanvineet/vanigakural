import { afterEach, expect, it, vi } from "vitest";
import { POST as extract } from "@/app/api/extract/route";
import { GET as wisprStatus, POST as wisprToken } from "@/app/api/wispr-token/route";
import { extractLocal } from "@/nlu/extractLocal";
import { transcribeWispr } from "./wispr";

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
