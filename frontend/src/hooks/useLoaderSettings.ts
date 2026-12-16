import { useWhitelabelSettings } from "@/hooks/api/useWhitelabelSettings";

interface UseLoaderSettingsOptions {
  overrideType?: string;
  overrideSize?: string;
}

export function useLoaderSettings(options: UseLoaderSettingsOptions = {}) {
  const { data: whitelabelData } = useWhitelabelSettings();

  const loaderType =
    options.overrideType ||
    whitelabelData?.data?.branding?.loaderType ||
    "infinity";
  const loaderSize =
    options.overrideSize || whitelabelData?.data?.branding?.loaderSize || "md";

  return {
    loaderType,
    loaderSize,
    isLoading: !whitelabelData,
  };
}
