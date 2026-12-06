import { createFileRoute } from "@tanstack/react-router";
import { CompoundApp } from "@/components/market/compound-app";
import { getMarketSnapshot } from "@/lib/market/api";

export const Route = createFileRoute("/")({
  loader: () => getMarketSnapshot(),
  component: Home,
});

function Home() {
  const initial = Route.useLoaderData();
  return <CompoundApp initial={initial} />;
}
