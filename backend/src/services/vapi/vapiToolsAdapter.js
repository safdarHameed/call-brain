const { VapiClient } = require("@vapi-ai/server-sdk");

class VapiToolsAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.vapiClient = new VapiClient({ token: apiKey });
  }

  async createTool(data) {
    // Validation
    const errors = [];
    if (!data.type || (data.type !== "function" && data.type !== "query")) {
      errors.push("type must be 'function' or 'query'");
    }

    if (data.type === "function") {
      // Function tool validation
      if (typeof data.async !== "boolean") {
        errors.push("async must be a boolean");
      }
      if (!data.function || typeof data.function !== "object") {
        errors.push("function definition is required");
      }
      if (!data.function.name) {
        errors.push("function.name is required");
      }
      if (
        !data.function.parameters ||
        typeof data.function.parameters !== "object"
      ) {
        errors.push("function.parameters is required and must be an object");
      }
      if (!data.server || typeof data.server !== "object" || !data.server.url) {
        errors.push("server.url is required");
      }
    } else if (data.type === "query") {
      // Query tool (knowledge base) validation
      if (!data.knowledgeBases || !Array.isArray(data.knowledgeBases)) {
        errors.push("knowledgeBases array is required for query tools");
      }
      if (data.knowledgeBases) {
        data.knowledgeBases.forEach((kb, index) => {
          if (!kb.name)
            errors.push(`knowledgeBases[${index}].name is required`);
          if (!kb.fileIds || !Array.isArray(kb.fileIds)) {
            errors.push(`knowledgeBases[${index}].fileIds must be an array`);
          }
        });
      }
    }

    if (errors.length > 0) {
      return { success: false, errors };
    }

    // Prepare payload based on tool type
    let payload;

    if (data.type === "function") {
      // Function tool payload
      payload = {
        type: data.type,
        async: data.async,
        function: {
          name: data.function.name,
          strict: !!data.function.strict,
          description: data.function.description || "",
          parameters: {
            type: "object",
            properties: data.function.parameters.properties || {},
            required: Array.isArray(data.function.parameters.required)
              ? data.function.parameters.required
              : [],
          },
        },
        server: {
          url: data.server.url,
          timeoutSeconds: data.server?.timeoutSeconds || 20
        },
      };
    } else if (data.type === "query") {
      // Query tool (knowledge base) payload
      payload = {
        type: data.type,
        function: {
          name: data.function?.name || data.name || "search_knowledge_base",
          description:
            data.function?.description ||
            data.description ||
            "Search through knowledge base documents",
        },
        knowledgeBases: data.knowledgeBases.map((kb) => ({
          name: kb.name,
          provider: kb.provider || "google",
          description: kb.description || "",
          fileIds: kb.fileIds,
        })),
      };
    }

    try {
      const result = await this.vapiClient.tools.create(payload);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async updateTool(id, data) {
    const payload = {};

    // Note: type field is immutable in VAPI, so we don't include it in updates
    // Determine tool type from existing data or assume function for backward compatibility
    const toolType = data.type || "function";

    if (toolType === "function") {
      // Function tool updates
      if (data.async !== undefined) payload.async = data.async;
      if (data.function !== undefined) payload.function = data.function;
      if (data.server !== undefined) payload.server = data.server;
    } else if (toolType === "query") {
      // Query tool (knowledge base) updates
      if (data.function !== undefined) {
        payload.function = {
          name: data.function.name || "search_knowledge_base",
          description:
            data.function.description ||
            "Search through knowledge base documents",
        };
      }
      if (data.knowledgeBases !== undefined) {
        payload.knowledgeBases = data.knowledgeBases;
      }
    } else {
      // Backward compatibility - assume function tool if type not specified
      if (data.async !== undefined) payload.async = data.async;
      if (data.function !== undefined) payload.function = data.function;
      if (data.server !== undefined) payload.server = data.server;
      if (data.knowledgeBases !== undefined)
        payload.knowledgeBases = data.knowledgeBases;
    }

    try {
      const result = await this.vapiClient.tools.update(id, payload);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async deleteTool(id) {
    try {
      const result = await this.vapiClient.tools.delete(id);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  // ✅ ADD: Get tool by ID
  async getTool(id) {
    try {
      const result = await this.vapiClient.tools.get(id);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  // ✅ ADD: List all tools (optional - useful for debugging)
  async listTools() {
    try {
      const result = await this.vapiClient.tools.list();
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
}

module.exports = VapiToolsAdapter;
