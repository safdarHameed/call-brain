const fetch = require("node-fetch");

/**
 * Adapter for VAPI Structured Outputs API
 */
class VapiStructuredOutputsAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = "https://api.vapi.ai";
  }

  /**
   * Create a structured output
   * @param {Object} data - { name, schema }
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async createStructuredOutput(data) {
    try {
      // VAPI expects: { name, type: "ai", description?, schema, assistantIds?, workflowIds?, model? }
      const payload = {
        name: data.name,
        type: "ai", // Required by VAPI
        schema: data.schema,
      };

      // Add optional fields if provided
      if (data.description) payload.description = data.description;
      if (data.assistantIds && Array.isArray(data.assistantIds))
        payload.assistantIds = data.assistantIds;
      if (data.workflowIds && Array.isArray(data.workflowIds))
        payload.workflowIds = data.workflowIds;
      if (data.model) payload.model = data.model;

      console.log(
        "[VAPI Structured Output] Creating structured output:",
        JSON.stringify(payload, null, 2)
      );

      const response = await fetch(`${this.baseUrl}/structured-output`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const body = await response.json();
      console.log("[VAPI Structured Output] Response status:", response.status);
      console.log(
        "[VAPI Structured Output] Response body:",
        JSON.stringify(body, null, 2)
      );

      if (!response.ok) {
        // Extract error message from various possible formats
        const errorMessage =
          body?.message ||
          body?.error?.message ||
          body?.error ||
          JSON.stringify(body);

        console.error("[VAPI Structured Output] Error:", errorMessage);
        return { success: false, error: errorMessage };
      }

      return { success: true, data: body };
    } catch (error) {
      console.error("[VAPI Structured Output] Exception:", error);
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * List all structured outputs
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async listStructuredOutputs() {
    try {
      const response = await fetch(`${this.baseUrl}/structured-output`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
      });

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }

      return {
        success: true,
        data: Array.isArray(body) ? body : body.data || body,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Get a single structured output
   * @param {string} id - Structured output ID
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getStructuredOutput(id) {
    try {
      const response = await fetch(`${this.baseUrl}/structured-output/${id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
      });

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }

      return { success: true, data: body };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Update a structured output
   * @param {string} id - Structured output ID
   * @param {Object} data - { name?, schema? }
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async updateStructuredOutput(id, data) {
    try {
      const updatePayload = {};
      if (data.name !== undefined) updatePayload.name = data.name;
      if (data.schema !== undefined) updatePayload.schema = data.schema;
      if (data.description !== undefined)
        updatePayload.description = data.description;
      if (data.assistantIds !== undefined)
        updatePayload.assistantIds = data.assistantIds;

      const response = await fetch(`${this.baseUrl}/structured-output/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatePayload),
      });

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }

      return { success: true, data: body };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Delete a structured output
   * @param {string} id - Structured output ID
   * @returns {Promise<{success: boolean, error?: any}>}
   */
  async deleteStructuredOutput(id) {
    try {
      const response = await fetch(`${this.baseUrl}/structured-output/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const body = await response.json();
        return { success: false, error: body };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Run a structured output manually
   * @param {Object} data - { structuredOutputId, input: { messages } }
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async runStructuredOutput(data) {
    try {
      const response = await fetch(`${this.baseUrl}/structured-output/run`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          structuredOutputId: data.structuredOutputId,
          input: data.input,
        }),
      });

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }

      return { success: true, data: body };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }
}

module.exports = VapiStructuredOutputsAdapter;
