import Room from "@/components/Room";
export default async function Page({
  params,
}: {
  params: Promise<{ pin: string }>;
}) {
  return <Room pin={(await params).pin} />;
}
