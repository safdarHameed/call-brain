const fs = require("fs");
const { VapiClient } = require("@vapi-ai/server-sdk");
const FormData = require("form-data");
const { default: axios } = require("axios");

class VapiFileAdapter {
  /**
   * @param {string} apiKey - Vapi API key
   */
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  /**
   * Upload a file to Vapi
   * @param {FormData} formData - FormData instance with file data
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async uploadFile(file) {
    try {
      // const client = new VapiClient({ token: this.apiKey });
      // console.log("Uploading file to Vapi:", file.buffer);

      // file is a Multer file object
      const fileBuffer = fs.readFileSync(file.path);
      const form = new FormData();
      form.append("file", fileBuffer, {
        filename: file.originalname,
        contentType: file.mimetype,
      });

      const result = await axios.post("https://api.vapi.ai/file", form, {
        headers: {
          ...form.getHeaders(),
          Authorization: `Bearer ${this.apiKey}`,
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      });
      console.log(result, "Result");
      return { success: true, data: result.data };
    } catch (error) {
      console.log(error, "vapi file upload error");
      return { success: false, error: error.message || error };
    }
  }

  /**
   * Delete a file from Vapi
   * @param {string} fileId - The file ID to delete
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async deleteFile(fileId) {
    try {
      const response = await fetch(`https://api.vapi.ai/file/${fileId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });
      const data = await response.json();
      if (!response.ok) {
        return { success: false, error: data };
      }
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }
}

module.exports = VapiFileAdapter;
