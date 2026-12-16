"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AddWebPageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (url: string) => void;
  isLoading?: boolean;
}

export function AddWebPageModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
}: AddWebPageModalProps) {
  const [url, setUrl] = useState("");

  const handleSave = () => {
    if (!url.trim()) {
      return;
    }
    onSave(url.trim());
    setUrl("");
  };

  const handleClose = () => {
    setUrl("");
    onClose();
  };

  const isValidUrl = (url: string) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const isFormValid = url.trim() && isValidUrl(url.trim());

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            Add Web Page
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="url" className="text-sm font-medium">
              URL Address
            </Label>
            <Input
              id="url"
              type="url"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isLoading}
            />
            {url.trim() && !isValidUrl(url.trim()) && (
              <p className="text-sm text-red-500">Please enter a valid URL</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!isFormValid || isLoading}>
            {isLoading ? "Adding..." : "Add"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
