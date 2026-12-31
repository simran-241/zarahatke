import { notFound } from "next/navigation";
import PrivateRoom from "./room";

export const metadata = { title: "Private rooms", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  if (mode !== "adda" && mode !== "muqabla" && mode !== "campus") notFound();
  return <PrivateRoom key={mode} mode={mode} />;
}
