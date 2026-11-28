import type { VoiceController } from "./controller";

export const DEMO_STEPS = [
  { label: "Log a rivet delivery", role: "staff", text: "Two hundred M6 rivets received from Kumar Traders" },
  { label: "Confirm the received quantity", role: "staff", text: "Yes" },
  { label: "Report the aluminium delay", role: "owner", text: "Aluminium sheets will arrive three days late" },
  { label: "Review recovery options", role: "owner", text: "Yes" },
  { label: "Approve the alternative supplier plan", role: "owner", text: "Option A" },
] as const;

export async function runDemoStep(controller: VoiceController, index: number) {
  const step = DEMO_STEPS[index];
  if (!step) return;
  controller.setRole(step.role);
  await controller.submit(step.text, { engine: "scripted" });
}
