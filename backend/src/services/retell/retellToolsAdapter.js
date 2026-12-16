const Retell = require("retell-sdk");

class RetellToolsAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.retellClient = new Retell({ apiKey });
  }

  validateToolData(toolData, isUpdate = false) {
    const errors = [];

    if (!isUpdate) {
      if (!toolData.name) {
        errors.push("name is required");
      } else if (!/^[a-zA-Z0-9_-]{1,64}$/.test(toolData.name)) {
        errors.push(
          "name must consist of a-z, A-Z, 0-9, underscores, and dashes, max 64 characters"
        );
      }
      if (!toolData.url) {
        errors.push("url is required");
      }
      if (!toolData.description) {
        errors.push("description is required");
      }
      if (typeof toolData.speak_during_execution !== "boolean") {
        errors.push("speak_during_execution must be a boolean");
      }
      if (typeof toolData.speak_after_execution !== "boolean") {
        errors.push("speak_after_execution must be a boolean");
      }
      if (!toolData.parameters || typeof toolData.parameters !== "object") {
        errors.push("parameters must be an object");
      } else {
        if (toolData.parameters.type !== "object") {
          errors.push("parameters.type must be 'object'");
        }
        if (
          !toolData.parameters.properties ||
          typeof toolData.parameters.properties !== "object"
        ) {
          errors.push("parameters.properties must be an object");
        }
        if (
          toolData.parameters.required &&
          !Array.isArray(toolData.parameters.required)
        ) {
          errors.push("parameters.required must be an array");
        }
      }
      if (
        toolData.timeout_ms !== undefined &&
        (typeof toolData.timeout_ms !== "number" ||
          toolData.timeout_ms < 1000 ||
          toolData.timeout_ms > 600000)
      ) {
        errors.push("timeout_ms must be a number between 1000 and 600000");
      }
    } else {
      if (toolData.name && !/^[a-zA-Z0-9_-]{1,64}$/.test(toolData.name)) {
        errors.push(
          "name must consist of a-z, A-Z, 0-9, underscores, and dashes, max 64 characters"
        );
      }
      if (
        toolData.speak_during_execution !== undefined &&
        typeof toolData.speak_during_execution !== "boolean"
      ) {
        errors.push("speak_during_execution must be a boolean");
      }
      if (
        toolData.speak_after_execution !== undefined &&
        typeof toolData.speak_after_execution !== "boolean"
      ) {
        errors.push("speak_after_execution must be a boolean");
      }
      if (toolData.parameters) {
        if (toolData.parameters.type && toolData.parameters.type !== "object") {
          errors.push("parameters.type must be 'object'");
        }
        if (
          toolData.parameters.properties &&
          typeof toolData.parameters.properties !== "object"
        ) {
          errors.push("parameters.properties must be an object");
        }
        if (
          toolData.parameters.required &&
          !Array.isArray(toolData.parameters.required)
        ) {
          errors.push("parameters.required must be an array");
        }
      }
      if (
        toolData.timeout_ms !== undefined &&
        (typeof toolData.timeout_ms !== "number" ||
          toolData.timeout_ms < 1000 ||
          toolData.timeout_ms > 600000)
      ) {
        errors.push("timeout_ms must be a number between 1000 and 600000");
      }
    }

    return errors;
  }

  async createTool(llmId, toolData) {
    const errors = this.validateToolData(toolData);
    if (errors.length > 0) {
      return { success: false, errors };
    }

    try {
      const llm = await this.retellClient.llm.retrieve(llmId);
      if (!llm) {
        return { success: false, error: "LLM not found" };
      }

      const existingTools = llm.general_tools || [];
      if (existingTools.some((tool) => tool.name === toolData.name)) {
        return { success: false, error: "Tool name already exists" };
      }

      const newTool = {
        type: "custom",
        name: toolData.name,
        url: toolData.url,
        description: toolData.description,
        speak_during_execution: toolData.speak_during_execution,
        speak_after_execution: toolData.speak_after_execution,
        parameters: toolData.parameters,
        execution_message_description: toolData.execution_message_description,
        timeout_ms: toolData.timeout_ms,
      };

      const updatedTools = [...existingTools, newTool];

      const result = await this.retellClient.llm.update(llmId, {
        general_tools: updatedTools,
      });

      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async updateTool(llmId, toolName, toolData) {
    const errors = this.validateToolData(toolData, true);
    if (errors.length > 0) {
      return { success: false, errors };
    }

    try {
      const llm = await this.retellClient.llm.retrieve(llmId);
      if (!llm) {
        return { success: false, error: "LLM not found" };
      }

      const existingTools = llm.general_tools || [];
      const toolIndex = existingTools.findIndex(
        (tool) => tool.name === toolName
      );
      if (toolIndex === -1) {
        return { success: false, error: "Tool not found" };
      }

      if (toolData.name && toolData.name !== toolName) {
        if (existingTools.some((tool) => tool.name === toolData.name)) {
          return { success: false, error: "New tool name already exists" };
        }
      }

      const updatedTool = { ...existingTools[toolIndex], ...toolData };
      updatedTool.type = "custom";

      const updatedTools = [
        ...existingTools.slice(0, toolIndex),
        updatedTool,
        ...existingTools.slice(toolIndex + 1),
      ];

      const result = await this.retellClient.llm.update(llmId, {
        general_tools: updatedTools,
      });

      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async deleteTool(llmId, toolName) {
    try {
      const llm = await this.retellClient.llm.retrieve(llmId);
      if (!llm) {
        return { success: false, error: "LLM not found" };
      }

      const existingTools = llm.general_tools || [];
      const updatedTools = existingTools.filter(
        (tool) => tool.name !== toolName
      );

      const result = await this.retellClient.llm.update(llmId, {
        general_tools: updatedTools,
      });

      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async listTools(llmId) {
    try {
      const llm = await this.retellClient.llm.retrieve(llmId);
      if (!llm) {
        return { success: false, error: "LLM not found" };
      }
      const tools = llm.general_tools || [];
      return {
        success: true,
        data: tools.filter((tool) => tool.type === "custom"),
      };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
}

module.exports = RetellToolsAdapter;
