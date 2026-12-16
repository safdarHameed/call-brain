import { PostCallAnalysisVariable } from "@/types/agents";

/**
 * Default post-call analysis fields provided by Retell
 * These fields are always available and cannot be deleted
 */
export const RETELL_DEFAULT_POST_CALL_FIELDS: PostCallAnalysisVariable[] = [
  {
    type: "string",
    name: "call_summary",
    description: "Call Summary",
    examples: [],
    ghlCustomField: null,
    missingOnGHL: false,
  },
  {
    type: "boolean",
    name: "call_successful",
    description: "Call Successful",
    examples: [],
    ghlCustomField: null,
    missingOnGHL: false,
  },
];

/**
 * Check if a variable is a default Retell field
 */
export function isDefaultRetellField(variable: PostCallAnalysisVariable): boolean {
  return (
    variable.name === "call_summary" || variable.name === "call_successful"
  );
}

/**
 * Ensure default Retell fields are present in the array
 * Adds missing defaults while preserving existing fields
 */
export function ensureDefaultRetellFields(
  variables: PostCallAnalysisVariable[]
): PostCallAnalysisVariable[] {
  const result = [...variables];
  const existingNames = new Set(variables.map((v) => v.name));

  // Add missing default fields
  for (const defaultField of RETELL_DEFAULT_POST_CALL_FIELDS) {
    if (!existingNames.has(defaultField.name)) {
      result.push({ ...defaultField });
    }
  }

  return result;
}

