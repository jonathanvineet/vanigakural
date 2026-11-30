import manifest from "@/app/manifest";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    ...manifest(),
    id: "/field",
    name: "Vanigakural Field",
    short_name: "VK Field",
    start_url: "/field",
    scope: "/field",
    description: "Speak or type an update from the factory floor.",
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
