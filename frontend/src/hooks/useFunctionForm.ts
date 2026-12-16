import { useState, useEffect, useMemo, useCallback } from "react";
import { FunctionTool, CreateFunctionRequest, FUNCTION_DEFAULTS } from "@/types/functions";

interface UseFunctionFormProps {
  editingFunction?: FunctionTool | null;
  selectedProvider?: 'retell' | 'vapi';
  open: boolean;
}

export function useFunctionForm({ editingFunction, selectedProvider, open }: UseFunctionFormProps) {
  const [formData, setFormData] = useState<any>({
    name: "",
    description: "",
    url: "",
    speak_during_execution: FUNCTION_DEFAULTS.SPEAK_DURING_EXECUTION,
    speak_after_execution: FUNCTION_DEFAULTS.SPEAK_AFTER_EXECUTION,
    execution_message_description: "",
    timeout_ms: FUNCTION_DEFAULTS.TIMEOUT_MS,
    parameters: {
      type: "object",
      properties: {},
      required: [],
    },
    // VAPI specific
    type: FUNCTION_DEFAULTS.TYPE,
    async: FUNCTION_DEFAULTS.ASYNC,
    function: {
      name: "",
      description: "",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
    server: {
      url: "",
      timeoutSeconds: FUNCTION_DEFAULTS.TIMEOUT_SECONDS,
    },
  });

  const [activeTab, setActiveTab] = useState("basic");
  const [parameters, setParameters] = useState<Array<{
    name: string;
    type: string;
    description: string;
    required: boolean;
  }>>([]);

  // Reset form when dialog opens/closes or editing function changes
  useEffect(() => {
    if (editingFunction) {
      if (editingFunction.provider === 'retell') {
        setFormData({
          name: editingFunction.name,
          description: editingFunction.description,
          url: editingFunction.url || "",
          speak_during_execution: editingFunction.speak_during_execution || false,
          speak_after_execution: editingFunction.speak_after_execution || false,
          execution_message_description: editingFunction.execution_message_description || "",
          timeout_ms: editingFunction.timeout_ms || FUNCTION_DEFAULTS.TIMEOUT_MS,
          parameters: editingFunction.parameters || {
            type: "object",
            properties: {},
            required: [],
          },
        });
      } else {
        // VAPI function
        setFormData({
          type: editingFunction.type || FUNCTION_DEFAULTS.TYPE,
          async: editingFunction.async || FUNCTION_DEFAULTS.ASYNC,
          function: editingFunction.function || {
            name: editingFunction.name,
            description: editingFunction.description,
            parameters: editingFunction.parameters || {
              type: "object",
              properties: {},
              required: [],
            },
          },
          server: editingFunction.server || {
            url: "",
            timeoutSeconds: FUNCTION_DEFAULTS.TIMEOUT_SECONDS,
          },
        });
      }

      // Convert parameters to editable format
      const params = editingFunction.parameters || editingFunction.function?.parameters;
      if (params?.properties) {
        const paramArray = Object.entries(params.properties).map(([name, prop]: [string, any]) => ({
          name,
          type: prop.type || 'string',
          description: prop.description || '',
          required: params.required?.includes(name) || false,
        }));
        setParameters(paramArray);
      }
    } else {
      // Reset for new function
      if (selectedProvider === 'retell') {
        setFormData({
          name: "",
          description: "",
          url: "",
          speak_during_execution: FUNCTION_DEFAULTS.SPEAK_DURING_EXECUTION,
          speak_after_execution: FUNCTION_DEFAULTS.SPEAK_AFTER_EXECUTION,
          execution_message_description: "",
          timeout_ms: FUNCTION_DEFAULTS.TIMEOUT_MS,
          parameters: {
            type: "object",
            properties: {},
            required: [],
          },
        });
      } else {
        setFormData({
          type: FUNCTION_DEFAULTS.TYPE,
          async: FUNCTION_DEFAULTS.ASYNC,
          function: {
            name: "",
            description: "",
            parameters: {
              type: "object",
              properties: {},
              required: [],
            },
          },
          server: {
            url: "",
            timeoutSeconds: FUNCTION_DEFAULTS.TIMEOUT_SECONDS,
          },
        });
      }
      setParameters([]);
    }
    setActiveTab("basic");
  }, [editingFunction, open, selectedProvider]);

  // Convert parameters array to JSON schema
  const parametersSchema = useMemo(() => {
    const properties: Record<string, any> = {};
    const required: string[] = [];

    parameters.forEach(param => {
      if (param.name) {
        properties[param.name] = {
          type: param.type,
          description: param.description,
        };
        if (param.required) {
          required.push(param.name);
        }
      }
    });

    return {
      type: "object",
      properties,
      required,
    };
  }, [parameters]);

  // Update form field
  const updateFormField = useCallback((field: string, value: any) => {
    setFormData((prev: any) => {
      if (field.includes('.')) {
        const [parent, child] = field.split('.');
        return {
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: value,
          },
        };
      }
      return { ...prev, [field]: value };
    });
  }, []);

  // Add parameter
  const addParameter = useCallback(() => {
    setParameters(prev => [...prev, {
      name: "",
      type: "string",
      description: "",
      required: false,
    }]);
  }, []);

  // Remove parameter
  const removeParameter = useCallback((index: number) => {
    setParameters(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Update parameter
  const updateParameter = useCallback((index: number, field: string, value: any) => {
    setParameters(prev => prev.map((param, i) => 
      i === index ? { ...param, [field]: value } : param
    ));
  }, []);

  // Get final form data for submission
  const getFinalFormData = useCallback((): CreateFunctionRequest => {
    const schema = parametersSchema;

    if (selectedProvider === 'retell') {
      return {
        name: formData.name,
        url: formData.url,
        description: formData.description,
        speak_during_execution: formData.speak_during_execution,
        speak_after_execution: formData.speak_after_execution,
        execution_message_description: formData.execution_message_description,
        timeout_ms: formData.timeout_ms,
        parameters: schema,
      };
    } else {
      return {
        type: formData.type,
        async: formData.async,
        function: {
          name: formData.function.name,
          description: formData.function.description,
          parameters: schema,
        },
        server: {
          url: formData.server.url,
          timeoutSeconds: formData.server.timeoutSeconds,
        },
      };
    }
  }, [formData, parametersSchema, selectedProvider]);

  return {
    formData,
    setFormData,
    activeTab,
    setActiveTab,
    parameters,
    addParameter,
    removeParameter,
    updateParameter,
    updateFormField,
    getFinalFormData,
  };
}