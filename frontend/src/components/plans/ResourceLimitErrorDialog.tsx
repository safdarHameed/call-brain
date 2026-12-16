"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Users,
  Phone,
  BookOpen,
  Code,
  FileText,
  Trash2,
  ExternalLink,
  CheckCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/constants/config";

interface ResourceLimitError {
  error: string;
  message: string;
  details: {
    exceededResources: string[];
    currentUsage: {
      [key: string]: {
        used: number;
        limit: number;
        remaining: number;
      };
    };
    newLimits: {
      [key: string]: number;
    };
  };
  code: string;
}

interface ResourceLimitErrorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  error: ResourceLimitError | null;
  onRetry: () => void;
}

const resourceIcons = {
  voice_agents: Users,
  phone_numbers: Phone,
  knowledge_bases: BookOpen,
  functions: Code,
  files: FileText,
};

const resourceLabels = {
  voice_agents: "Voice Agents",
  phone_numbers: "Phone Numbers",
  knowledge_bases: "Knowledge Bases",
  functions: "Functions",
  files: "Files",
};

const resourceRoutes = {
  voice_agents: ROUTES.CLIENT + "/agents",
  phone_numbers: ROUTES.CLIENT + "/phone-numbers",
  knowledge_bases: ROUTES.CLIENT + "/knowledgebase",
  functions: ROUTES.CLIENT + "/functions",
  files: ROUTES.CLIENT + "/files",
};

export function ResourceLimitErrorDialog({
  open,
  onOpenChange,
  error,
  onRetry,
}: ResourceLimitErrorDialogProps) {
  const router = useRouter();
  const [isNavigating, setIsNavigating] = useState(false);

  if (!error) return null;

  const handleNavigateToResource = (resourceType: string) => {
    setIsNavigating(true);
    const route = resourceRoutes[resourceType as keyof typeof resourceRoutes];
    if (route) {
      router.push(route);
    }
    onOpenChange(false);
  };

  const handleRetry = () => {
    onRetry();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <DialogTitle className="text-xl font-semibold text-gray-900">
                {error.code === "RESOURCE_LIMIT_EXCEEDED"
                  ? "Cannot Subscribe to Plan"
                  : "Cannot Downgrade Plan"}
              </DialogTitle>
              <DialogDescription className="text-gray-600">
                {error.code === "RESOURCE_LIMIT_EXCEEDED"
                  ? "You need to reduce your resource usage before subscribing to this plan"
                  : "You need to reduce your resource usage before downgrading"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Error Message */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800 font-medium">{error.message}</p>
          </div>

          {/* Resource Breakdown */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Resources to Reduce
            </h3>

            <div className="grid gap-4">
              {error.details.exceededResources.map((resourceType) => {
                const Icon =
                  resourceIcons[resourceType as keyof typeof resourceIcons];
                const label =
                  resourceLabels[resourceType as keyof typeof resourceLabels];
                const currentUsage = error.details.currentUsage[resourceType];
                const newLimit = error.details.newLimits[resourceType];
                const excess = currentUsage.used - newLimit;

                return (
                  <div
                    key={resourceType}
                    className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                          <Icon className="h-4 w-4 text-red-600" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-gray-900">
                            {label}
                          </h4>
                          <p className="text-sm text-gray-600">
                            Current: {currentUsage.used} | New Limit: {newLimit}
                          </p>
                        </div>
                      </div>
                      <Badge variant="destructive" className="text-xs">
                        {excess} to remove
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        <span className="font-medium text-red-600">
                          You need to delete {excess}{" "}
                          {excess === 1
                            ? label.slice(0, -1)
                            : label.toLowerCase()}
                        </span>{" "}
                        to fit within the new plan limits.
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleNavigateToResource(resourceType)}
                        disabled={isNavigating}
                        className="flex items-center gap-2"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Manage {label}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-semibold text-blue-900 mb-1">
                  How to Fix This
                </h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>
                    • Click "Manage [Resource]" to go to the resource page
                  </li>
                  <li>• Delete the excess resources listed above</li>
                  <li>• Return here and try again</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRetry}
              disabled={isNavigating}
              className="flex-1"
            >
              {error.code === "RESOURCE_LIMIT_EXCEEDED"
                ? "Try Again After Reducing Resources"
                : "Try Again After Reducing Resources"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
 