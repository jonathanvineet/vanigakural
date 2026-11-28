import type { VoiceController } from "./controller";
import type { Role } from "@/contracts";

export const DEMO_STEPS = [
  { label: "Log a rivet delivery", role: "staff", text: "Two hundred M6 rivets received from Kumar Traders" },
  { label: "Confirm the received quantity", role: "staff", text: "Yes" },
  { label: "Report the aluminium delay", role: "owner", text: "Aluminium sheets will arrive three days late" },
  { label: "Review recovery options", role: "owner", text: "Yes" },
  { label: "Approve the alternative supplier plan", role: "owner", text: "Option A" },
] as const;

export const PRECAST_DELAY = "Bay Cement Supply cement will arrive three days late";

export const PRECAST_DEMO_STEPS = [
  { label: "Log a partial rebar delivery", role: "staff", text: "400 kg rebar received from Span Steel Trading" },
  { label: "Confirm the received quantity", role: "staff", text: "Yes" },
  { label: "Report the cement shipment delay", role: "owner", text: PRECAST_DELAY },
  { label: "Review recovery options", role: "owner", text: "Yes" },
  { label: "Approve the alternative cement delivery", role: "owner", text: "Option A" },
] as const;

export const MANUFACTURING_DEMO_STEPS = [
  { label: "Report the steel coil delay", role: "owner", text: "Northline Metals steel coil will arrive nine days late" },
  { label: "Review recovery options", role: "owner", text: "Yes" },
  { label: "Approve the alternative steel delivery", role: "owner", text: "Option A" },
] as const;

export async function runDemoStep(controller: VoiceController, index: number,
  steps: readonly { role: Role; text: string }[] = DEMO_STEPS) {
  const step = steps[index];
  if (!step) return;
  controller.setRole(step.role);
  await controller.submit(step.text, { engine: "scripted" });
}
