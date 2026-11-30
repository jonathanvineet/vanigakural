import manifest from "@/app/manifest";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    ...manifest(),
    id: "/field",
    name: "SupplyGuard Field",
    short_name: "SG Field",
    start_url: "/field",
    scope: "/field",
    description: "Speak or type an update from the factory floor.",
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
