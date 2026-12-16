"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useUpdateClientLocationId,
  useAgencyClients,
} from "@/hooks/api/useClients";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { AgencyClient } from "@/types/clients";
import { Loader2 } from "lucide-react";
import { GhlLocationSelector } from "@/components/ghl/GhlLocationSelector";

interface UpdateLocationIdDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: AgencyClient | null;
}

export function UpdateLocationIdDialog({
  open,
  onOpenChange,
  client,
}: UpdateLocationIdDialogProps) {
  const [locationId, setLocationId] = useState("");

  const updateLocationIdMutation = useUpdateClientLocationId();
  const { success, error: showError } = useToastContext();
  const { data: clientsData } = useAgencyClients();

  // Get all assigned location IDs, excluding the current client's location ID
  // (since they should be able to keep their current assignment)
  const excludedLocationIds =
    clientsData?.data?.clients
      ?.filter((c) => c.id !== client?.id && c.locationId) // Exclude current client and clients without locationId
      .map((c) => c.locationId)
      .filter((id): id is string => !!id) || [];

  // Update form when client changes
  useEffect(() => {
    if (client) {
      setLocationId(client.locationId || "");
    }
  }, [client]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!client) {
      showError("No client selected");
      return;
    }

    if (!locationId.trim()) {
      showError("Location ID is required");
      return;
    }

    try {
      await updateLocationIdMutation.mutateAsync({
        clientId: client.id,
        locationId: locationId.trim(),
      });

      success(`Location ID updated successfully for ${client.email}`);
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to update location ID");
      showError(errorMessage);
    }
  };

  const handleCancel = () => {
    // Reset form
    if (client) {
      setLocationId(client.locationId || "");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Location ID</DialogTitle>
          <DialogDescription>
            Update GoHighLevel Location ID for {client?.email}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <GhlLocationSelector
            value={locationId}
            onValueChange={setLocationId}
            placeholder="Select GHL Location"
            className="w-full"
            excludedLocationIds={excludedLocationIds}
          />
          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateLocationIdMutation.isPending}
              className="flex-1"
            >
              {updateLocationIdMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Location ID"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
