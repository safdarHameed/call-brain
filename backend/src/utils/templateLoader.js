const fs = require("fs").promises;
const path = require("path");

class TemplateLoader {
  constructor() {
    this.templatesDir = path.join(__dirname, "../templates");
    this.cache = new Map();
  }

  /**
   * Load template from file
   * @param {string} templateName - Template name (without extension)
   * @param {string} format - Template format ('html' or 'txt')
   * @returns {Promise<string>} Template content
   */
  async loadTemplate(templateName, format = "html") {
    const cacheKey = `${templateName}.${format}`;

    // Check cache first
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      const templatePath = path.join(
        this.templatesDir,
        `${templateName}.${format}`
      );
      const content = await fs.readFile(templatePath, "utf8");

      // Cache the template
      this.cache.set(cacheKey, content);

      return content;
    } catch (error) {
      throw new Error(`Template not found: ${templateName}.${format}`);
    }
  }

  /**
   * Process template with variables
   * @param {string} template - Template content
   * @param {Object} variables - Variables to substitute
   * @returns {string} Processed template
   */
  processTemplate(template, variables = {}) {
    let processedTemplate = template;

    // Replace variables in template
    Object.keys(variables).forEach((key) => {
      const placeholder = `{{${key}}}`;
      const value = variables[key] || "";
      processedTemplate = processedTemplate.replace(
        new RegExp(placeholder, "g"),
        value
      );
    });

    return processedTemplate;
  }

  /**
   * Load and process template with variables
   * @param {string} templateName - Template name
   * @param {Object} variables - Variables to substitute
   * @param {string} format - Template format ('html' or 'txt')
   * @returns {Promise<string>} Processed template
   */
  async loadAndProcessTemplate(templateName, variables = {}, format = "html") {
    const template = await this.loadTemplate(templateName, format);
    return this.processTemplate(template, variables);
  }

  /**
   * Get available templates
   * @returns {Promise<Array>} List of available templates
   */
  async getAvailableTemplates() {
    try {
      const files = await fs.readdir(this.templatesDir);
      const templates = new Set();

      files.forEach((file) => {
        const name = path.parse(file).name;
        templates.add(name);
      });

      return Array.from(templates);
    } catch (error) {
      return [];
    }
  }

  /**
   * Clear template cache
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * Reload template (clear cache and reload)
   * @param {string} templateName - Template name
   * @param {string} format - Template format
   * @returns {Promise<string>} Template content
   */
  async reloadTemplate(templateName, format = "html") {
    const cacheKey = `${templateName}.${format}`;
    this.cache.delete(cacheKey);
    return await this.loadTemplate(templateName, format);
  }
}

module.exports = new TemplateLoader();
