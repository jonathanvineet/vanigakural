import type { Metadata } from "next";
import "./landing.css";
import { Landing } from "@/ui/landing/Landing";

export const metadata: Metadata = {
  title: "Vanigakural · Supplier delay warnings for small factories, by voice",
  description: "Voice-first supplier delay warnings for small Indian manufacturers, in Tamil, Hindi, English or a mix. Built with Wispr Flow.",
};

export default function Home() {
  return <Landing />;
}
