import { NextRequest, NextResponse } from "next/server";
import { resolve } from "node:path";
import { command } from "@/shared/contracts";
import { controllerKeyMatches, SESSION_AGE, SharedDatabase, SharedError } from "@/shared/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const cookie = "sg_workspace";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const database = () => new SharedDatabase(resolve(process.env.FIELD_DATA_DIR || ".supplyguard-data"));

export function GET(req: NextRequest) {
  const db = database();
  const actor = db.actor(req.cookies.get(cookie)?.value);
  if (!actor) return json({ error: "Sign in or open an enrollment link." }, 401);
  return json(actor.role === "owner" ? { actor, view: db.view() } : { actor });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if ((origin && URL.canParse(origin) && new URL(origin).host !== host) ||
      (origin && !URL.canParse(origin)) || req.headers.get("sec-fetch-site") === "cross-site") {
    return json({ error: "Open the app directly to send an update." }, 403);
  }
  if (!req.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Expected JSON." }, 415);
  const body = await req.text();
  if (body.length > 16_384) return json({ error: "Update is too large." }, 413);
  let input: unknown;
  try { input = JSON.parse(body); } catch { return json({ error: "Invalid JSON." }, 400); }
  const parsed = command.safeParse(input);
  if (!parsed.success) return json({ error: "Check the update and try again." }, 400);
  const data = parsed.data;
  const db = database();
  try {
    if (data.task === "login" || data.task === "join") {
      if (data.task === "login" && !controllerKeyMatches(data.key)) {
        return json({ error: process.env.FIELD_CONTROLLER_KEY ? "The controller key did not match." : "Set FIELD_CONTROLLER_KEY on the server to enable the shared workspace." }, 401);
      }
      const { code, actor } = data.task === "join" ? db.join(data.code) : db.login();
      const response = json({ actor });
      response.cookies.set(cookie, code, { httpOnly: true, sameSite: "strict", path: "/", maxAge: SESSION_AGE,
        secure: new URL(req.url).protocol === "https:" || origin?.startsWith("https://") || req.headers.get("x-forwarded-proto") === "https" });
      return response;
    }
    const actor = db.actor(req.cookies.get(cookie)?.value);
    if (!actor) return json({ error: "Your session expired. Sign in or request a new enrollment link." }, 401);
    if (data.task === "send") {
      if (data.actorId !== actor.id) return json({ error: "This update belongs to a different enrollment." }, 403);
      return json({ entry: db.send(actor, data.update) });
    }
    if (actor.role !== "owner") return json({ error: "This action requires a controller." }, 403);
    switch (data.task) {
      case "invite": return json({ code: db.invite(data.name, data.role) });
      case "revoke": db.revoke(data.id); return json({});
      case "review": return json({ entry: db.review(actor, data.id, data.corrected, data.reason, data.apply) });
      case "decide": return json({ decision: db.decide(actor, data.id, data.approve, data.revision) });
    }
  } catch (error) {
    if (error instanceof SharedError) return json({ error: error.message }, error.status);
    console.error("Shared workspace command failed", error);
    return json({ error: "Could not save the workspace. Try again." }, 500);
  }
}
