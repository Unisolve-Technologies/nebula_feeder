import type { HostStatus } from "./types";

export const hostKeys = {
  all: ["hosts"] as const,
  lists: () => [...hostKeys.all, "list"] as const,
  list: (status: HostStatus) => [...hostKeys.lists(), status] as const,
  details: () => [...hostKeys.all, "detail"] as const,
  detail: (userId: string) => [...hostKeys.details(), userId] as const,
};
