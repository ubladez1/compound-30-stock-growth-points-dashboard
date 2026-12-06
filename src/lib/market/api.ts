import { createServerFn } from "@tanstack/react-start";

export const getMarketSnapshot = createServerFn({ method: "GET" }).handler(async () => {
  const { getSnapshot } = await import("./engine.server");
  return getSnapshot();
});

export const refreshMarketSnapshot = createServerFn({ method: "POST" }).handler(async () => {
  const { refreshSnapshot } = await import("./engine.server");
  return refreshSnapshot();
});
