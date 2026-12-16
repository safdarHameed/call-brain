"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Webhook,
  Settings,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  Send,
  ExternalLink,
} from "lucide-react";
import {
  useAdminWebhookSettings,
  useUpdateAdminWebhookSettings,
  useTestAdminWebhook,
} from "@/hooks/api/useAdminWebhookSettings";
import { useToastContext } from "@/providers/ToastProvider";

export function AdminWebhookSettings() {
  const { success, error } = useToastContext();

  // Queries
  const {
    data: settings,
    isLoading: settingsLoading,
    refetch,
  } = useAdminWebhookSettings();

  // Mutations
  const updateMutation = useUpdateAdminWebhookSettings();
  const testMutation = useTestAdminWebhook();

  // Local state
  const [enabled, setEnabled] = useState(false);
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [testEventType, setTestEventType] = useState("user.signup");

  // Initialize form with settings
  useEffect(() => {
    if (settings) {
      setEnabled(settings.enabled || false);
      setUrl(settings.url || "");
      setSecret(""); // Don't populate secret for security
    }
  }, [settings]);

  const handleSave = async () => {
    if (enabled && !url.trim()) {
      error("Webhook URL is required when enabled");
      return;
    }

    // Validate URL format
    if (enabled && url.trim()) {
      try {
        new URL(url.trim());
      } catch (e) {
        error("Invalid webhook URL format");
        return;
      }
    }

    try {
      await updateMutation.mutateAsync({
        enabled,
        url: enabled ? url.trim() : undefined,
        ...(secret.trim() && { secret: secret.trim() }),
      });
      setSecret(""); // Clear secret after save
      success("Webhook settings saved successfully");
    } catch (err: any) {
      error(err.message || "Failed to save settings");
    }
  };

  const handleTest = async () => {
    if (!enabled || !url.trim()) {
      error("Please enable and configure webhook URL first");
      return;
    }

    try {
      const result = await testMutation.mutateAsync({ eventType: testEventType });
      success(result.message || "Test webhook sent successfully");
    } catch (err: any) {
      error(err.message || "Failed to send test webhook");
    }
  };

  if (settingsLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Webhook className="h-6 w-6" />
            Webhook Settings
          </h2>
          <p className="text-gray-600 mt-1">
            Configure webhook notifications for user signup events.
          </p>
        </div>
        {settings?.enabled && (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="h-3 w-3 mr-1" />
            Enabled
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>User Signup Webhook</CardTitle>
          <CardDescription>
            Receive real-time notifications when new users sign up. The webhook
            will send a POST request with user information to your specified URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable/Disable Toggle */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="space-y-0.5">
              <Label htmlFor="webhook-enabled" className="text-base font-medium">
                Enable Webhook
              </Label>
              <p className="text-sm text-gray-500">
                Send webhook notifications when users sign up
              </p>
            </div>
            <Switch
              id="webhook-enabled"
              checked={enabled}
              onCheckedChange={setEnabled}
            />
          </div>

          {/* Webhook URL */}
          {enabled && (
            <>
              <div className="space-y-2">
                <Label htmlFor="webhook-url">
                  Webhook URL <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="webhook-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://your-domain.com/webhook"
                  className="font-mono text-sm"
                />
                <p className="text-xs text-gray-500">
                  The URL where webhook notifications will be sent. Must use HTTPS
                  in production.
                </p>
              </div>

              {/* Secret Key (Optional) */}
              <div className="space-y-2">
                <Label htmlFor="webhook-secret">Secret Key (Optional)</Label>
                <Input
                  id="webhook-secret"
                  type="password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={
                    settings?.hasSecret
                      ? "••••••••••••••••"
                      : "Enter secret key for signing webhooks"
                  }
                />
                {settings?.hasSecret && (
                  <p className="text-xs text-green-600">
                    <CheckCircle className="h-3 w-3 inline mr-1" />
                    Secret key configured. Enter a new key to update.
                  </p>
                )}
                <p className="text-xs text-gray-500">
                  Optional: A secret key used to sign webhook payloads. The
                  signature will be sent in the{" "}
                  <code className="bg-gray-100 px-1 rounded">X-Webhook-Signature</code>{" "}
                  header.
                </p>
              </div>

              {/* Webhook Payload Info */}
              <div className="p-4 bg-gray-50 rounded-lg border">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Webhook Payload Format
                </h4>
                <pre className="text-xs bg-white p-3 rounded border overflow-x-auto">
                  {JSON.stringify(
                    {
                      event: "user.signup",
                      timestamp: "2024-01-01T00:00:00.000Z",
                      data: {
                        userId: "user-id",
                        email: "user@example.com",
                        role: "agency",
                        firstName: "John",
                        lastName: "Doe",
                        companyName: "Example Company",
                        country: "United States",
                        customDomain: "example.example.com",
                        createdAt: "2024-01-01T00:00:00.000Z",
                        emailVerified: false,
                      },
                    },
                    null,
                    2
                  )}
                </pre>
              </div>

              {/* Last Triggered Status */}
              {settings?.lastTriggeredAt && (
                <div
                  className={`p-4 rounded-lg border ${
                    settings.lastTriggeredStatus === "success"
                      ? "bg-green-50 border-green-200"
                      : "bg-red-50 border-red-200"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {settings.lastTriggeredStatus === "success" ? (
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-600" />
                    )}
                    <span
                      className={
                        settings.lastTriggeredStatus === "success"
                          ? "text-green-800 font-medium"
                          : "text-red-800 font-medium"
                      }
                    >
                      Last Triggered:{" "}
                      {settings.lastTriggeredStatus === "success"
                        ? "Success"
                        : "Failed"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    {new Date(settings.lastTriggeredAt).toLocaleString()}
                  </p>
                  {settings.lastTriggeredError && (
                    <p className="text-xs text-red-600 mt-2">
                      Error: {settings.lastTriggeredError}
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              onClick={handleSave}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Save Settings
            </Button>
            {enabled && (
              <div className="flex items-center gap-2">
                <Select value={testEventType} onValueChange={setTestEventType}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select event type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user.signup">User Signup</SelectItem>
                    <SelectItem value="user.verified">User Verified</SelectItem>
                    <SelectItem value="subscription.created">Subscription Created</SelectItem>
                    <SelectItem value="subscription.updated">Subscription Updated</SelectItem>
                    <SelectItem value="subscription.canceled">Subscription Canceled</SelectItem>
                    <SelectItem value="payment.failed">Payment Failed</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  onClick={handleTest}
                  disabled={testMutation.isPending || !url.trim()}
                >
                  {testMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  Send Test Webhook
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h4 className="font-medium text-blue-900">How It Works</h4>
              <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li>
                  When a new user signs up, a POST request will be sent to your
                  webhook URL
                </li>
                <li>
                  The request includes user information in the payload body
                </li>
                <li>
                  If a secret key is configured, the payload will be signed and
                  the signature sent in the{" "}
                  <code className="bg-blue-100 px-1 rounded">
                    X-Webhook-Signature
                  </code>{" "}
                  header
                </li>
                <li>
                  Your endpoint should return a 2xx status code to indicate
                  successful receipt
                </li>
                <li>
                  Webhook failures will not affect user registration - they are
                  logged for monitoring
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

