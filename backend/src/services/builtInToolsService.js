const Tool = require("../models/tool");
const { builtinTools } = require("../constants/vapi/builtInTools");
const VapiToolsAdapter = require("./vapi/vapiToolsAdapter");
const AppError = require("../utils/AppError");

class BuiltInToolsService {
  /**
   * Install all built-in tools for an agency
   * @param {string} agencyId - Agency user ID
   * @param {string} serverUrl - Agency's webhook URL
   * @returns {Array} Array of created tools
   */
  static async installBuiltInTools(vapiApiKey, serverUrl, agencyId) {
    try {
      console.log(`Installing built-in tools for agency: ${agencyId}`);

      if (!vapiApiKey) {
        throw new AppError("VAPI API key not found", 400);
      }

      const vapiToolsAdapter = new VapiToolsAdapter(vapiApiKey);
      const toolsToInstall = builtinTools(serverUrl);
      const createdTools = [];

      for (const toolData of toolsToInstall) {
        // Check if tool exists in database
        const existingTool = await Tool.findOne({
          name: toolData.function.name,
          createdBy: agencyId,
          isBuiltIn: true,
          provider: "vapi",
        });

        if (existingTool) {
          // Check if tool still exists in VAPI
          try {
            const vapiToolExists = await vapiToolsAdapter.getTool(
              existingTool.toolId
            );
            if (vapiToolExists.success) {
              console.log(
                `✅ Tool ${toolData.function.name} already exists in VAPI, skipping`
              );
              createdTools.push(existingTool);
              continue;
            }
          } catch (error) {
            console.log(
              `⚠️ Tool ${toolData.function.name} not found in VAPI, will recreate`
            );
          }
        }

        // Create tool in VAPI
        console.log(`Creating tool in VAPI: ${toolData.function.name}`);
        const vapiResult = await vapiToolsAdapter.createTool(toolData);

        if (!vapiResult.success) {
          throw new AppError(
            `Failed to create tool in VAPI: ${vapiResult.error}`,
            500
          );
        }

        // Save or update tool in database
        const tool = existingTool || new Tool({});
        tool.toolId = vapiResult.data.id;
        tool.name = toolData.function.name;
        tool.description = toolData.function.description;
        tool.type = toolData.type;
        tool.async = toolData.async;
        tool.strict = toolData.function.strict;
        tool.parameters = toolData.function.parameters;
        tool.server = toolData.server;
        tool.createdBy = agencyId;
        tool.provider = "vapi";
        tool.isBuiltIn = true;
        tool.isActive = true;
        tool.enabled = true;
        tool.category = "built-in";
        tool.vapiToolId = vapiResult.data.id;

        await tool.save();
        createdTools.push(tool);

        console.log(
          `✅ Created/Updated tool: ${toolData.function.name} (VAPI ID: ${vapiResult.data.id})`
        );
      }

      return createdTools;
    } catch (error) {
      console.error("❌ Error installing built-in tools:", error);
      throw new AppError("Failed to install built-in tools", 500);
    }
  }
}

module.exports = BuiltInToolsService;
