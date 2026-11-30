import type { Metadata } from "next";
import { FieldRecorder } from "@/ui/FieldRecorder";

export const metadata: Metadata = {
  title: "Vanigakural Field",
  manifest: "/field/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Vanigakural Field" },
};

export default function FieldPage() { return <FieldRecorder />; }
