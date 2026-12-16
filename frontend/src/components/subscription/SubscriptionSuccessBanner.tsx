"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, CheckCircle, Sparkles, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface SubscriptionSuccessBannerProps {
  planName?: string;
  onDismiss?: () => void;
  onGetStarted?: () => void;
  autoHide?: boolean;
  autoHideDelay?: number;
}

export function SubscriptionSuccessBanner({
  planName = "Premium",
  onDismiss,
  onGetStarted,
  autoHide = false,
  autoHideDelay = 10000, // 10 seconds
}: SubscriptionSuccessBannerProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (autoHide) {
      const timer = setTimeout(() => {
        setIsVisible(false);
        onDismiss?.();
      }, autoHideDelay);

      return () => clearTimeout(timer);
    }
  }, [autoHide, autoHideDelay, onDismiss]);

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss?.();
  };

  const handleGetStarted = () => {
    onGetStarted?.();
    handleDismiss();
  };

  if (!isVisible) return null;

  return (
    <div className="relative mb-6">
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-lg font-semibold text-green-900">
                  🎉 Subscription Activated!
                </h3>
                <Badge className="bg-green-600 text-white text-xs">
                  <Sparkles className="h-3 w-3 mr-1" />
                  {planName}
                </Badge>
              </div>
              <p className="text-green-700 text-sm">
                Your subscription is now active. Start building your voice
                agents and managing clients!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onGetStarted && (
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleGetStarted}
              >
                Get Started
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
            {onDismiss && (
              <Button
                variant="ghost"
                size="sm"
                className="text-green-600 hover:text-green-700 hover:bg-green-100"
                onClick={handleDismiss}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
