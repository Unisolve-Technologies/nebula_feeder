export const referenceKeys = {
  all: ["reference"] as const,
  languages: () => [...referenceKeys.all, "languages"] as const,
  states: () => [...referenceKeys.all, "states"] as const,
  districts: (stateId: string) => [...referenceKeys.states(), stateId, "districts"] as const,
};
