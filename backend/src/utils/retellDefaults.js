/**
 * Default post-call analysis fields provided by Retell
 * These fields are always available and cannot be deleted
 */
const RETELL_DEFAULT_POST_CALL_FIELDS = [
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
function isDefaultRetellField(variable) {
  if (!variable || !variable.name) {
    return false;
  }
  return variable.name === "call_summary" || variable.name === "call_successful";
}

/**
 * Ensure default Retell fields are present in the array
 * Adds missing defaults while preserving existing fields and their configurations
 */
function ensureDefaultRetellFields(variables) {
  if (!Array.isArray(variables)) {
    return RETELL_DEFAULT_POST_CALL_FIELDS.map((field) => ({ ...field }));
  }

  const result = [...variables];
  const existingNames = new Set(variables.map((v) => v?.name).filter(Boolean));

  // Add missing default fields at the beginning
  for (const defaultField of RETELL_DEFAULT_POST_CALL_FIELDS) {
    if (!existingNames.has(defaultField.name)) {
      result.unshift({ ...defaultField }); // Add at beginning
    }
  }

  return result;
}

module.exports = {
  RETELL_DEFAULT_POST_CALL_FIELDS,
  isDefaultRetellField,
  ensureDefaultRetellFields,
};

