const Retell = require("retell-sdk");
const fs = require("fs");

class RetellKnowledgeBaseAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.retellClient = new Retell({ apiKey });
  }

  validateKnowledgeBaseData(data, isUpdate = false) {
    const errors = [];
    if (!isUpdate) {
      if (!data.name) errors.push("name is required");
      else if (data.name.length > 40)
        errors.push("name must be ≤40 characters");
      // if (data.provider !== "retell") errors.push("provider must be 'retell'");
      if (!data.texts && !data.urls && !data.files)
        errors.push("At least one of texts, urls, or files is required");
    }
    if (
      data.texts &&
      (!Array.isArray(data.texts) ||
        data.texts.some((t) => !t.title || !t.text))
    ) {
      errors.push("texts must be an array of { title, text } objects");
    }
    if (
      data.urls &&
      (!Array.isArray(data.urls) ||
        data.urls.some((u) => !/^https?:\/\//.test(u)))
    ) {
      errors.push("urls must be an array of valid URLs");
    }
    if (
      data.files &&
      (!Array.isArray(data.files) ||
        data.files.length > 25 ||
        data.files.some((f) => !fs.existsSync(f)))
    ) {
      errors.push("files must be an array of ≤25 valid file paths");
    }
    return errors;
  }

  async createKnowledgeBase(data) {
    const errors = this.validateKnowledgeBaseData(data);
    if (errors.length > 0) return { success: false, errors };

    try {
      const payload = {
        knowledge_base_name: data.name,
        knowledge_base_texts: data.texts || [],
        knowledge_base_urls: data.urls || [],
        knowledge_base_files: data.files
          ? data.files.map((f) => fs.createReadStream(f))
          : [],
      };
      const result = await this.retellClient.knowledgeBase.create(payload);
      console.log("Retell knowledge base created:", result);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async updateKnowledgeBase(kbId, data) {
    const errors = this.validateKnowledgeBaseData(data, true);
    if (errors.length > 0) return { success: false, errors };

    try {
      const payload = {};
      if (data.name) payload.knowledge_base_name = data.name;
      if (data.texts) payload.knowledge_base_texts = data.texts;
      if (data.urls) payload.knowledge_base_urls = data.urls;
      if (data.files)
        payload.knowledge_base_files = data.files.map((f) =>
          fs.createReadStream(f)
        );
      const result = await this.retellClient.knowledgeBase.addSources(
        kbId,
        payload
      );
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async deleteKnowledgeBase(kbId) {
    try {
      const result = await this.retellClient.knowledgeBase.delete(kbId);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async listKnowledgeBases() {
    try {
      const result = await this.retellClient.knowledgeBase.list();
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async retrieveKnowledgeBase(kbId) {
    if (!kbId || typeof kbId !== "string") {
      return { success: false, error: "kbId must be a non-empty string" };
    }

    try {
      const result = await this.retellClient.knowledgeBase.retrieve(kbId);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async assignKnowledgeBaseToLLM(llmId, knowledgeBaseId) {
    if (!llmId || typeof llmId !== "string") {
      return { success: false, error: "llmId must be a non-empty string" };
    }
    if (!knowledgeBaseId || typeof knowledgeBaseId !== "string") {
      return {
        success: false,
        error: "knowledgeBaseId must be a non-empty string",
      };
    }

    try {
      // Verify knowledge base exists
      const kbList = await this.retellClient.knowledgeBase.list();
      if (!kbList.some((kb) => kb.knowledge_base_id === knowledgeBaseId)) {
        return { success: false, error: "Knowledge base not found" };
      }

      // Get current LLM configuration
      const llm = await this.retellClient.llm.retrieve(llmId);
      if (!llm) {
        return { success: false, error: "LLM not found" };
      }

      const currentIds = llm.knowledge_base_ids || [];
      if (currentIds.includes(knowledgeBaseId)) {
        return {
          success: true,
          data: llm,
          message: "Knowledge base already assigned",
        };
      }

      // Update LLM with new knowledge_base_ids
      const updatedIds = [...currentIds, knowledgeBaseId];
      const result = await this.retellClient.llm.update(llmId, {
        knowledge_base_ids: updatedIds,
      });
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async unassignKnowledgeBaseFromLLM(llmId, knowledgeBaseId) {
    if (!llmId || typeof llmId !== "string") {
      return { success: false, error: "llmId must be a non-empty string" };
    }
    if (!knowledgeBaseId || typeof knowledgeBaseId !== "string") {
      return {
        success: false,
        error: "knowledgeBaseId must be a non-empty string",
      };
    }

    try {
      // Get current LLM configuration
      const llm = await this.retellClient.llm.retrieve(llmId);
      if (!llm) {
        return { success: false, error: "LLM not found" };
      }

      const currentIds = llm.knowledge_base_ids || [];
      if (!currentIds.includes(knowledgeBaseId)) {
        return {
          success: true,
          data: llm,
          message: "Knowledge base not assigned",
        };
      }

      // Update LLM with filtered knowledge_base_ids
      const updatedIds = currentIds.filter((id) => id !== knowledgeBaseId);
      const result = await this.retellClient.llm.update(llmId, {
        knowledge_base_ids: updatedIds,
      });
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async deleteSource(knowledgeBaseId, sourceId) {
    if (!knowledgeBaseId || typeof knowledgeBaseId !== "string") {
      return {
        success: false,
        error: "knowledgeBaseId must be a non-empty string",
      };
    }
    if (!sourceId || typeof sourceId !== "string") {
      return { success: false, error: "sourceId must be a non-empty string" };
    }

    try {
      const result = await this.retellClient.knowledgeBase.deleteSource(
        knowledgeBaseId,
        sourceId
      );
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async addSources(knowledgeBaseId, data) {
    if (!knowledgeBaseId || typeof knowledgeBaseId !== "string") {
      return {
        success: false,
        error: "knowledgeBaseId must be a non-empty string",
      };
    }

    // Validate that at least one source type is provided
    if (!data.texts && !data.urls && !data.files) {
      return {
        success: false,
        error: "At least one of texts, urls, or files is required",
      };
    }

    // Validate texts format
    if (
      data.texts &&
      (!Array.isArray(data.texts) ||
        data.texts.some((t) => !t.title || !t.text))
    ) {
      return {
        success: false,
        error: "texts must be an array of { title, text } objects",
      };
    }

    // Validate URLs format
    if (
      data.urls &&
      (!Array.isArray(data.urls) ||
        data.urls.some((u) => !/^https?:\/\//.test(u)))
    ) {
      return { success: false, error: "urls must be an array of valid URLs" };
    }

    // Validate files format
    if (
      data.files &&
      (!Array.isArray(data.files) ||
        data.files.length > 25 ||
        data.files.some((f) => !fs.existsSync(f)))
    ) {
      return {
        success: false,
        error: "files must be an array of ≤25 valid file paths",
      };
    }

    try {
      const payload = {
        knowledge_base_texts: data.texts || [],
        knowledge_base_urls: data.urls || [],
        knowledge_base_files: data.files
          ? data.files.map((f) => fs.createReadStream(f))
          : [],
      };

      const result = await this.retellClient.knowledgeBase.addSources(
        knowledgeBaseId,
        payload
      );
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
}

module.exports = RetellKnowledgeBaseAdapter;
