import type { Metadata } from "next";
import { CommandCentre } from "@/ui/CommandCentre";

export const metadata: Metadata = { title: "Production desk · SupplyGuard" };

export default function Desk() {
  return <CommandCentre />;
}
