import type { Metadata } from "next";
import { FieldRecorder } from "@/ui/FieldRecorder";

export const metadata: Metadata = {
  title: "SupplyGuard Field",
  manifest: "/field/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SupplyGuard Field" },
};

export default function FieldPage() { return <FieldRecorder />; }
