const fs = require("fs");
const VapiFileAdapter = require("../services/vapi/vapiFileAdapter");
const CredentialService = require("../services/credentialService");
const File = require("../models/file");
const { successResponse } = require("../utils/response");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");

/**
 * Controller for Files resource.
 * Implements file upload and management with multi-tenant support.
 */

exports.listFiles = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError('Authentication required', 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  const selectedProvider = credentials.provider;

  // Get files from database filtered by user and current provider
  const files = await File.find({
    uploadedBy: req.user.id,
    provider: selectedProvider,
    isActive: true
  })
    .populate('uploadedBy', 'email role')
    .sort({ createdAt: -1 });

  return successResponse(
    res,
    {
      files: files.map(file => file.toUserFormat()),
      count: files.length,
      selectedProvider: selectedProvider
    },
    'Files retrieved successfully'
  );
});

exports.getFile = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError('Authentication required', 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  const selectedProvider = credentials.provider;

  // Find file by ID and ensure it belongs to the user and matches current provider
  const file = await File.findOne({
    _id: req.params.id,
    uploadedBy: req.user.id,
    provider: selectedProvider,
    isActive: true
  }).populate('uploadedBy', 'email role');

  if (!file) {
    return next(new AppError('File not found or access denied', 404));
  }

  return successResponse(
    res,
    { file: file.toUserFormat() },
    'File retrieved successfully'
  );
});

exports.uploadFile = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError('Authentication required', 401));
  }

  if (!req.file) {
    return next(new AppError('No file uploaded', 400));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  const provider = credentials.provider;

  // Validate file type and size
  const maxFileSize = 10 * 1024 * 1024; // 10MB
  const supportedTypes = [
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/csv',
    'application/json'
  ];

  if (req.file.size > maxFileSize) {
    fs.unlinkSync(req.file.path);
    return next(new AppError('File size exceeds 10MB limit', 400));
  }

  if (!supportedTypes.includes(req.file.mimetype)) {
    fs.unlinkSync(req.file.path);
    return next(new AppError('Unsupported file type. Supported: PDF, TXT, MD, DOCX, DOC, CSV, JSON', 400));
  }

  // Prepare file metadata for DB
  const fileDoc = new File({
    originalName: req.file.originalname,
    filename: req.file.filename,
    path: req.file.path,
    size: req.file.size,
    mimetype: req.file.mimetype,
    provider: provider,
    uploadedBy: req.user.id,
    isProcessed: false
  });

  try {
    if (provider === "vapi") {
      // For Vapi: Upload to Vapi immediately and get file ID
      const adapter = new VapiFileAdapter(credentials.apiKey);
      const result = await adapter.uploadFile(req.file);

      if (!result.success) {
        // Clean up local file on failure
        fs.unlinkSync(req.file.path);
        return next(new AppError(
          result.error || "Failed to upload file to Vapi",
          400
        ));
      }

      // Add external file ID to DB doc
      fileDoc.externalFileId = result.data.id;
      fileDoc.isProcessed = true; // Vapi handles processing

      // Save to DB
      await fileDoc.save();

      // Clean up local file after successful upload to external provider
      fs.unlinkSync(req.file.path);

      return successResponse(
        res,
        { file: fileDoc.toUserFormat() },
        "File uploaded to Vapi and saved in database"
      );
    } else {
      // For Retell: Keep file locally, save metadata in DB for later use
      await fileDoc.save();
      
      return successResponse(
        res,
        { file: fileDoc.toUserFormat() },
        "File stored locally for knowledge base creation"
      );
    }
  } catch (error) {
    // Clean up local file on any error
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    return next(new AppError(
      `Failed to process file upload: ${error.message}`,
      500
    ));
  }
});

exports.deleteFile = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError('Authentication required', 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  const selectedProvider = credentials.provider;

  // Find file in database and ensure it belongs to the user
  const file = await File.findOne({
    _id: req.params.id,
    uploadedBy: req.user.id,
    provider: selectedProvider,
    isActive: true
  });

  if (!file) {
    return next(new AppError('File not found or access denied', 404));
  }

  // Check if file can be deleted (not used in any knowledge bases)
  if (!file.canDelete()) {
    return next(new AppError(
      `File cannot be deleted as it is used in ${file.usedInKnowledgeBases.length} knowledge base(s). Remove it from knowledge bases first.`,
      400
    ));
  }

  try {
    if (selectedProvider === "vapi") {
      // For Vapi: Delete file from Vapi API if it has external ID
      if (file.externalFileId) {
        const adapter = new VapiFileAdapter(credentials.apiKey);
        const result = await adapter.deleteFile(file.externalFileId);
        
        if (!result.success) {
          console.warn(`Failed to delete file from Vapi: ${result.error}`);
          // Continue with local deletion even if Vapi deletion fails
        }
      }
    } else {
      // For Retell: Delete local file
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    }

    // Soft delete in database
    file.isActive = false;
    file.lastUsed = new Date();
    await file.save();

    return successResponse(
      res,
      {},
      `File deleted successfully (${selectedProvider})`
    );
  } catch (error) {
    console.error(`Error deleting file ${file._id}:`, error);
    return next(new AppError(
      `Failed to delete file: ${error.message}`,
      500
    ));
  }
});
