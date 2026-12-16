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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface AddTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { title: string; text: string }) => void;
  isLoading?: boolean;
}

export function AddTextModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
}: AddTextModalProps) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");

  const handleSave = () => {
    if (!title.trim() || !text.trim()) {
      return;
    }
    onSave({ title: title.trim(), text: text.trim() });
    // Reset form
    setTitle("");
    setText("");
  };

  const handleClose = () => {
    setTitle("");
    setText("");
    onClose();
  };

  const isFormValid = title.trim() && text.trim();

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Add Text</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm font-medium">
              File Name
            </Label>
            <Input
              id="title"
              placeholder="Enter file name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="text" className="text-sm font-medium">
              Text Content
            </Label>
            <Textarea
              id="text"
              placeholder="Enter text content"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={isLoading}
              className="min-h-[120px] resize-y"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!isFormValid || isLoading}>
            {isLoading ? "Saving..." : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
