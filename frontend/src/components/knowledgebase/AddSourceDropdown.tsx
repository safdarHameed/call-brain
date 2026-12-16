"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Link, Upload, FileText } from "lucide-react";

interface AddSourceDropdownProps {
  onAddWebPages?: () => void;
  onUploadFiles?: () => void;
  onAddText?: () => void;
  disabled?: boolean;
}

export function AddSourceDropdown({
  onAddWebPages,
  onUploadFiles,
  onAddText,
  disabled = false,
}: AddSourceDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<"left" | "right">(
    "left"
  );
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close dropdown when clicking outside and calculate position
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const calculatePosition = () => {
      if (buttonRef.current && isOpen) {
        const buttonRect = buttonRef.current.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const dropdownWidth = 256; // w-64 = 16rem = 256px

        // Check if dropdown would overflow on the right
        if (buttonRect.left + dropdownWidth > viewportWidth - 20) {
          setDropdownPosition("right");
        } else {
          setDropdownPosition("left");
        }
      }
    };

    if (isOpen) {
      calculatePosition();
      window.addEventListener("resize", calculatePosition);
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", calculatePosition);
    };
  }, [isOpen]);

  const handleOptionClick = (callback?: () => void) => {
    if (callback) {
      callback();
    }
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        ref={buttonRef}
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="flex items-center gap-2"
      >
        <Plus className="h-4 w-4" />
        Add
      </Button>

      {isOpen && (
        <div
          className={`absolute top-full mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50 ${
            dropdownPosition === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="p-2 space-y-1">
            <button
              onClick={() => handleOptionClick(onAddWebPages)}
              className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                <Link className="h-4 w-4 text-gray-600" />
              </div>
              <div className="text-left">
                <div className="font-medium text-gray-900">Add Web Pages</div>
                <div className="text-sm text-gray-500">
                  Crawl and sync your website
                </div>
              </div>
            </button>

            <button
              onClick={() => handleOptionClick(onUploadFiles)}
              className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                <Upload className="h-4 w-4 text-gray-600" />
              </div>
              <div className="text-left">
                <div className="font-medium text-gray-900">Upload Files</div>
                <div className="text-sm text-gray-500">
                  File size should be less than 100MB
                </div>
              </div>
            </button>

            <button
              onClick={() => handleOptionClick(onAddText)}
              className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                <FileText className="h-4 w-4 text-gray-600" />
              </div>
              <div className="text-left">
                <div className="font-medium text-gray-900">Add Text</div>
                <div className="text-sm text-gray-500">
                  Add articles manually
                </div>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
