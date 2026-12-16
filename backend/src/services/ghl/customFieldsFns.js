const { createGhlClient } = require("../../config/ghlClient");
const AppError = require("../../utils/AppError");

function ensureLocationId(locationId) {
  if (!locationId) {
    const error = new Error("locationId is required to interact with GHL custom fields");
    error.statusCode = 400;
    throw error;
  }
  return locationId;
}

function normalizeCustomField(field = {}) {
  if (!field || typeof field !== "object") {
    return null;
  }

  const id =
    field.id ||
    field._id ||
    field.customFieldId ||
    field.custom_field_id ||
    field.fieldId ||
    field.uuid ||
    field.field_key ||
    null;

  const name =
    field.name ||
    field.customFieldName ||
    field.custom_field_name ||
    field.label ||
    field.displayName ||
    field.customFieldLabel ||
    null;

  if (!id || !name) {
    return null;
  }

  return {
    id: String(id),
    name: String(name),
    dataType: field.dataType || field.type || field.data_type || undefined,
    fieldKey:
      field.fieldKey ||
      field.field_key ||
      field.key ||
      field.customFieldKey ||
      undefined,
    raw: field,
  };
}

async function getCustomFields({ locationId }) {
  const resolvedLocationId = ensureLocationId(locationId);
  const ghl = await createGhlClient(resolvedLocationId);
  const encodedId = encodeURIComponent(resolvedLocationId);

  let response;
  try {
    response = await ghl.get(`/locations/${encodedId}/customFields`);
  } catch (error) {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || error?.message;
    if (
      status === 401 &&
      typeof message === "string" &&
      message.toLowerCase().includes("not authorized for this scope")
    ) {
      const scopeError = new AppError(
        "Your GoHighLevel installation is missing the custom fields scope. Please reinstall the integration and accept the updated permissions.",
        403
      );
      scopeError.code = "GHL_CUSTOM_FIELDS_SCOPE_MISSING";
      throw scopeError;
    }
    throw error;
  }
  const { data } = response;
  const candidateList =
    data?.customFields ||
    data?.data?.customFields ||
    data?.data ||
    data ||
    [];

  const fieldsArray = Array.isArray(candidateList)
    ? candidateList
    : Array.isArray(candidateList.customFields)
    ? candidateList.customFields
    : [];

  return fieldsArray
    .map((field) => normalizeCustomField(field))
    .filter((field) => field !== null);
}

function generateFieldKey(name) {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || `custom_field_${Date.now()}`;
}

async function createCustomField({
  locationId,
  name,
  dataType,
  fieldKey,
  choices,
  ...rest
}) {
  const resolvedLocationId = ensureLocationId(locationId);
  if (!name || !name.trim()) {
    const error = new Error("name is required to create a GHL custom field");
    error.statusCode = 400;
    throw error;
  }

  const normalizedDataType = (dataType || "TEXT").toUpperCase();
  
  // CHECKBOX fields require options array (at least 1 element)
  const needsOptions = normalizedDataType === "CHECKBOX";
  const hasChoices = Array.isArray(choices) && choices.length > 0;
  
  // For CHECKBOX, provide default options if none provided
  let optionsArray = null;
  if (needsOptions) {
    if (hasChoices) {
      optionsArray = choices.map((choice) => choice?.trim()).filter(Boolean);
    } else {
      // Default options for CHECKBOX: ["Yes", "No"] or ["True", "False"]
      optionsArray = ["Yes", "No"];
    }
  } else if (hasChoices) {
    // For other field types that support options (SINGLE_OPTIONS, RADIO, etc.)
    optionsArray = choices.map((choice) => choice?.trim()).filter(Boolean);
  }

  const payload = {
    name: name.trim(),
    fieldKey: fieldKey || generateFieldKey(name),
    dataType: normalizedDataType,
    model: "contact", // Required: specify where field is used
    showInForms: true, // Required: whether it appears in form builder
    ...(optionsArray && optionsArray.length > 0 ? { options: optionsArray } : {}),
    ...rest,
  };

  const ghl = await createGhlClient(resolvedLocationId);
  const encodedId = encodeURIComponent(resolvedLocationId);
  let response;
  try {
    response = await ghl.post(`/locations/${encodedId}/customFields`, payload);
  } catch (error) {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || error?.message;
    if (
      status === 401 &&
      typeof message === "string" &&
      message.toLowerCase().includes("not authorized for this scope")
    ) {
      const scopeError = new AppError(
        "Your GoHighLevel installation is missing the custom fields scope needed to create fields. Please reinstall the integration and accept the updated permissions.",
        403
      );
      scopeError.code = "GHL_CUSTOM_FIELDS_SCOPE_MISSING";
      throw scopeError;
    }
    throw error;
  }

  const { data } = response;

  const created =
    data?.customField ||
    data?.data?.customField ||
    data?.data ||
    data ||
    null;

  const normalized = normalizeCustomField(created);
  if (!normalized) {
    const error = new Error("Failed to normalize custom field response from GHL");
    error.statusCode = 502;
    throw error;
  }

  return normalized;
}

module.exports = {
  getCustomFields,
  createCustomField,
};

