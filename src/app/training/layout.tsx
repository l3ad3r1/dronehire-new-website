import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Drone Training | DroneHire",
  description:
    "Fly over Durgam Cheruvu and HITEC City in a browser-based drone simulator, or take guided flight lessons.",
  alternates: { canonical: "/training" },
};

export default function TrainingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
