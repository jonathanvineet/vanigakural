import type { Metadata } from "next";
import { SharedController } from "@/ui/SharedController";

export const metadata: Metadata = { title: "SupplyGuard Controller" };
export default function ControllerPage() { return <SharedController />; }
