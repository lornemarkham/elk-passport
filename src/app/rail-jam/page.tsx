import type { Metadata } from "next";
import { Hub } from "@/components/railjam/Hub";

export const metadata: Metadata = {
  title: "Rail Jam pilot: Sesh Wars",
  description:
    "Run a rail jam from your phone: registration, heats, judges scoring offline, live standings by QR code. A clearly labelled demonstration with fictional riders.",
  robots: { index: false },
};

export default function RailJamHub() {
  return <Hub />;
}
