/**
 * Knowledge Base Form Hook
 * Custom hook for managing knowledge base form state and validation
 */

import { useState, useCallback, useMemo, useEffect } from "react";
import {
  KnowledgeBase,
  KnowledgeBaseFormData,
  getDefaultFormData,
  validateKnowledgeBaseName,
  validateUrl,
  validateTextContent,
  validateTextTitle,
  PROVIDER_KB_CONFIGS,
  VAPIKnowledgeBaseItem,
} from "@/types/knowledgebase";

interface UseKnowledgeBaseFormProps {
  editingKnowledgeBase?: KnowledgeBase | null;
  selectedProvider: "retell" | "vapi";
  open: boolean;
}

export function useKnowledgeBaseForm({
  editingKnowledgeBase,
  selectedProvider,
  open,
}: UseKnowledgeBaseFormProps) {
  const [formData, setFormData] = useState<KnowledgeBaseFormData>(
    getDefaultFormData()
  );
  const [activeTab, setActiveTab] = useState("basic");

  // Reset form when dialog opens/closes or editing changes
  useEffect(() => {
    if (open) {
      if (editingKnowledgeBase) {
        setFormData({
          name: editingKnowledgeBase.name || "",
          description: editingKnowledgeBase.description || "",
          fileIds: editingKnowledgeBase.fileIds || [],
          texts: editingKnowledgeBase.texts || [{ title: "", text: "" }],
          urls: editingKnowledgeBase.urls || [""],
          // For VAPI, the function name/description are stored as top-level name/description
          functionName: editingKnowledgeBase.name || "",
          functionDescription: editingKnowledgeBase.description || "",
          knowledgeBases: editingKnowledgeBase.knowledgeBases || [
            { name: "", description: "", provider: "google", fileIds: [] },
          ],
        });
      } else {
        setFormData(getDefaultFormData());
      }
      setActiveTab("basic");
    }
  }, [open, editingKnowledgeBase]);

  // Update form field
  const updateFormField = useCallback(
    (field: keyof KnowledgeBaseFormData, value: any) => {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    },
    []
  );

  // Text content management
  const addTextContent = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      texts: [...prev.texts, { title: "", text: "" }],
    }));
  }, []);

  const removeTextContent = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      texts: prev.texts.filter((_, i) => i !== index),
    }));
  }, []);

  const updateTextContent = useCallback(
    (index: number, field: "title" | "text", value: string) => {
      setFormData((prev) => ({
        ...prev,
        texts: prev.texts.map((item, i) =>
          i === index ? { ...item, [field]: value } : item
        ),
      }));
    },
    []
  );

  // URL management
  const addUrl = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      urls: [...prev.urls, ""],
    }));
  }, []);

  const removeUrl = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      urls: prev.urls.filter((_, i) => i !== index),
    }));
  }, []);

  const updateUrl = useCallback((index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      urls: prev.urls.map((url, i) => (i === index ? value : url)),
    }));
  }, []);

  // VAPI Knowledge Base management
  const addVAPIKnowledgeBase = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      knowledgeBases: [
        ...prev.knowledgeBases,
        { name: "", description: "", provider: "google", fileIds: [] },
      ],
    }));
  }, []);

  const removeVAPIKnowledgeBase = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      knowledgeBases: prev.knowledgeBases.filter((_, i) => i !== index),
    }));
  }, []);

  const updateVAPIKnowledgeBase = useCallback(
    (index: number, kb: VAPIKnowledgeBaseItem) => {
      setFormData((prev) => ({
        ...prev,
        knowledgeBases: prev.knowledgeBases.map((item, i) =>
          i === index ? kb : item
        ),
      }));
    },
    []
  );

  // File selection management
  const updateSelectedFiles = useCallback((fileIds: string[]) => {
    setFormData((prev) => ({
      ...prev,
      fileIds,
    }));
  }, []);

  const updateVAPIKBFiles = useCallback(
    (kbIndex: number, fileIds: string[]) => {
      setFormData((prev) => ({
        ...prev,
        knowledgeBases: prev.knowledgeBases.map((kb, i) =>
          i === kbIndex ? { ...kb, fileIds } : kb
        ),
      }));
    },
    []
  );

  // Validation
  const validation = useMemo(() => {
    const errors: Record<string, string> = {};

    // Ensure formData is properly defined
    if (!formData) {
      return {
        errors: { general: "Form data not initialized" },
        isValid: false,
      };
    }

    // Provider-specific validation
    if (selectedProvider === "retell") {
      // Name validation for Retell
      if (!formData.name?.trim()) {
        errors.name = "Name is required";
      } else if (!validateKnowledgeBaseName(formData.name)) {
        errors.name = "Name must be between 2 and 100 characters";
      }
      // Check if at least one content source is provided
      const hasFiles = (formData.fileIds || []).length > 0;
      const hasTexts = (formData.texts || []).some(
        (textItem) =>
          textItem?.title?.trim().length > 0 &&
          textItem?.text?.trim().length > 0
      );
      const hasUrls = (formData.urls || []).some(
        (url) => url?.trim().length > 0
      );

      if (!hasFiles && !hasTexts && !hasUrls) {
        errors.content =
          "At least one content source (files, texts, or URLs) is required";
      }

      // Validate URLs
      (formData.urls || []).forEach((url, index) => {
        if (url?.trim() && !validateUrl(url)) {
          errors[`url_${index}`] = "Invalid URL format";
        }
      });

      // Validate texts
      (formData.texts || []).forEach((textItem, index) => {
        if (textItem?.title?.trim() && !validateTextTitle(textItem.title)) {
          errors[`text_title_${index}`] =
            "Title must be between 1 and 100 characters";
        }
        if (textItem?.text?.trim() && !validateTextContent(textItem.text)) {
          errors[`text_content_${index}`] =
            "Text must be between 10 and 10,000 characters";
        }
      });
    } else if (selectedProvider === "vapi") {
      // Function name validation for VAPI
      if (!formData.functionName?.trim()) {
        errors.functionName = "Function name is required";
      } else if (!validateKnowledgeBaseName(formData.functionName)) {
        errors.functionName =
          "Function name must be between 2 and 100 characters";
      }

      // Function description validation for VAPI
      if (!formData.functionDescription?.trim()) {
        errors.functionDescription = "Function description is required";
      }

      // VAPI validation - only check knowledge bases, not global files
      const hasKBsWithFiles = (formData.knowledgeBases || []).some(
        (kb) => kb?.name?.trim() && (kb.fileIds || []).length > 0
      );

      if (!hasKBsWithFiles) {
        errors.content = "At least one knowledge base with files is required";
      }

      // Validate VAPI knowledge bases
      (formData.knowledgeBases || []).forEach((kb, index) => {
        if (kb?.name?.trim() && !validateKnowledgeBaseName(kb.name)) {
          errors[`kb_name_${index}`] =
            "Knowledge base name must be between 2 and 100 characters";
        }
        // Require files for each named knowledge base
        if (kb?.name?.trim() && (kb.fileIds || []).length === 0) {
          errors[`kb_files_${index}`] =
            "Each knowledge base must have at least one file";
        }
      });
    }

    return {
      errors,
      isValid: Object.keys(errors).length === 0,
    };
  }, [formData, selectedProvider]);

  // Get final form data for submission
  const getFinalFormData = useCallback(() => {
    const providerConfig = PROVIDER_KB_CONFIGS[selectedProvider];

    if (selectedProvider === "retell") {
      return {
        name: formData.name?.trim() || "",
        description: formData.description?.trim() || undefined,
        fileIds:
          (formData.fileIds || []).length > 0 ? formData.fileIds : undefined,
        texts:
          (formData.texts || []).filter(
            (textItem) => textItem?.title?.trim() && textItem?.text?.trim()
          ).length > 0
            ? (formData.texts || []).filter(
                (textItem) => textItem?.title?.trim() && textItem?.text?.trim()
              )
            : undefined,
        urls:
          (formData.urls || []).filter((url) => url?.trim()).length > 0
            ? (formData.urls || []).filter((url) => url?.trim())
            : undefined,
      };
    } else {
      // VAPI
      const hasMultipleKBs = (formData.knowledgeBases || []).some((kb) =>
        kb?.name?.trim()
      );

      if (hasMultipleKBs) {
        return {
          functionName: formData.functionName?.trim() || undefined,
          functionDescription:
            formData.functionDescription?.trim() || undefined,
          knowledgeBases: (formData.knowledgeBases || [])
            .filter((kb) => kb?.name?.trim())
            .map((kb) => ({
              name: kb.name?.trim() || "",
              description: kb.description?.trim() || undefined,
              provider: kb.provider || "google",
              fileIds: kb.fileIds || [],
            })),
        };
      } else {
        // Single KB fallback - use first KB if available, otherwise create one
        const firstKB = (formData.knowledgeBases || [])[0];
        return {
          functionName: formData.functionName?.trim() || undefined,
          functionDescription:
            formData.functionDescription?.trim() || undefined,
          knowledgeBases: [
            {
              name: firstKB?.name?.trim() || "Default Knowledge Base",
              description: firstKB?.description?.trim() || undefined,
              provider: firstKB?.provider || "google",
              fileIds: firstKB?.fileIds || [],
            },
          ],
        };
      }
    }
  }, [formData, selectedProvider]);

  return {
    formData,
    activeTab,
    setActiveTab,
    updateFormField,
    addTextContent,
    removeTextContent,
    updateTextContent,
    addUrl,
    removeUrl,
    updateUrl,
    addVAPIKnowledgeBase,
    removeVAPIKnowledgeBase,
    updateVAPIKnowledgeBase,
    updateSelectedFiles,
    updateVAPIKBFiles,
    validation,
    getFinalFormData,
  };
}
