import type { Snapshot } from "@/lib/market/types";

declare const value: Omit<Snapshot, "source">;
export default value;
