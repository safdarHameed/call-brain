"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GUIDES, VideoGuide } from "@/lib/guides";

interface VideoGuideButtonProps {
  guideTitle: string;
  variant?: "default" | "outline" | "ghost" | "link" | "secondary";
  className?: string; // Additional classes if needed
  label?: string;
}

export function VideoGuideButton({ 
  guideTitle, 
  variant = "outline",
  className = "",
  label = "Watch Guide"
}: VideoGuideButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  // Find the guide by title (case-insensitive)
  const guide = GUIDES.find(
    (g) => g.title.toLowerCase() === guideTitle.toLowerCase()
  );

  if (!guide) {
    console.warn(`VideoGuideButton: Guide with title "${guideTitle}" not found.`);
    return null;
  }

  // Base style from user request: whitelabel branding (primary color)
  const customStyle = "bg-primary-50 text-primary-600 border-primary-200 hover:bg-primary-100 hover:text-primary-700 hover:border-primary-300";

  return (
    <>
      <Button 
        variant={variant === "outline" ? "outline" : variant} // Keep variant logic but override styles if outline (default)
        size="sm" 
        onClick={() => setIsOpen(true)}
        className={`gap-2 ${variant === "outline" ? customStyle : ""} ${className}`}
      >
        <BookOpen className="w-4 h-4" />
        {label}
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black border-none">
          <DialogHeader className="sr-only">
            <DialogTitle>{guide.title}</DialogTitle>
          </DialogHeader>
          <div className="aspect-video w-full">
            <iframe
              src={guide.url}
              allow="autoplay; fullscreen; picture-in-picture; clipboard-write"
              className="w-full h-full"
              title={guide.title}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
