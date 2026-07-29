import type { Metadata } from "next";
import ReservationScout from "./reservation-scout";

export const metadata: Metadata = {
  title: "Table Scout",
  description: "Cross-reference a curated restaurant ranking with live Resy and OpenTable availability.",
};

export default function Home() {
  return <ReservationScout />;
}
