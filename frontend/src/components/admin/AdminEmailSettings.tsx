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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Mail,
  Settings,
  Palette,
  Eye,
  Send,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  Upload,
  RefreshCw,
} from "lucide-react";
import {
  useAdminEmailSettings,
  useUpdateAdminEmailSettings,
  useVerifyAdminEmailProvider,
  useSendAdminTestEmail,
  useAdminEmailPreview,
  useUploadAdminEmailLogo,
  useResetAdminEmailSettings,
} from "@/hooks/api/useAdminEmailSettings";
import { useToastContext } from "@/providers/ToastProvider";

export function AdminEmailSettings() {
  const { success, error } = useToastContext();

  // Queries
  const {
    data: settings,
    isLoading: settingsLoading,
    refetch,
  } = useAdminEmailSettings();
  const {
    data: preview,
    isLoading: previewLoading,
    refetch: refetchPreview,
  } = useAdminEmailPreview(!!settings?.isConfigured);

  // Mutations
  const updateMutation = useUpdateAdminEmailSettings();
  const verifyMutation = useVerifyAdminEmailProvider();
  const testMutation = useSendAdminTestEmail();
  const uploadLogoMutation = useUploadAdminEmailLogo();
  const resetMutation = useResetAdminEmailSettings();

  // Local state
  const [provider, setProvider] = useState<
    "sendgrid" | "mailgun" | "gmail" | "smtp" | ""
  >("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState<number | "">(587);
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [mailgunDomain, setMailgunDomain] = useState("");
  const [gmailEmail, setGmailEmail] = useState("");
  const [gmailAppPassword, setGmailAppPassword] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#4F46E5");
  const [secondaryColor, setSecondaryColor] = useState("#10B981");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [footerText, setFooterText] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  // Initialize form with settings
  useEffect(() => {
    if (settings) {
      setProvider(settings.provider || "");
      setMailgunDomain(settings.mailgunDomain || "");
      setGmailEmail(settings.gmailEmail || "");
      setSmtpHost(settings.smtp?.host || "");
      setSmtpPort(settings.smtp?.port || 587);
      setSmtpSecure(
        settings.smtp?.secure !== undefined ? settings.smtp.secure : true
      );
      setSmtpUsername(settings.smtp?.username || "");
      setFromEmail(settings.fromEmail || "");
      setFromName(settings.fromName || "");
      setReplyTo(settings.replyTo || "");
      setPrimaryColor(settings.branding?.primaryColor || "#4F46E5");
      setSecondaryColor(settings.branding?.secondaryColor || "#10B981");
      setCompanyName(settings.branding?.companyName || "");
      setWebsite(settings.branding?.website || "");
      setSupportEmail(settings.branding?.supportEmail || "");
      setFooterText(settings.branding?.footerText || "");
    }
  }, [settings]);

  const handleSaveProvider = async () => {
    if (!provider) {
      error("Please select an email provider");
      return;
    }

    if (provider === "gmail") {
      if (!gmailEmail) {
        error("Please enter your Gmail email address");
        return;
      }
      if (!gmailAppPassword && !settings?.hasGmailAppPassword) {
        error("Please enter your Gmail App Password");
        return;
      }
    } else if (provider === "smtp") {
      if (!smtpHost) {
        error("Please enter SMTP host");
        return;
      }
      if (!smtpPort) {
        error("Please enter SMTP port");
        return;
      }
      if (!smtpUsername) {
        error("Please enter SMTP username");
        return;
      }
      if (!smtpPassword && !settings?.smtp?.hasPassword) {
        error("Please enter SMTP password");
        return;
      }
    } else {
      if (!apiKey && !settings?.hasApiKey) {
        error("Please enter an API key");
        return;
      }
      if (provider === "mailgun" && !mailgunDomain) {
        error("Please enter your Mailgun domain");
        return;
      }
    }

    try {
      await updateMutation.mutateAsync({
        provider,
        ...(apiKey && { apiKey }),
        mailgunDomain: provider === "mailgun" ? mailgunDomain : undefined,
        ...(provider === "gmail" && {
          gmailEmail,
          ...(gmailAppPassword && { gmailAppPassword }),
        }),
        ...(provider === "smtp" && {
          smtp: {
            host: smtpHost,
            port: Number(smtpPort),
            secure: smtpSecure,
            username: smtpUsername,
            ...(smtpPassword && { password: smtpPassword }),
          },
        }),
        fromEmail,
        fromName,
        replyTo,
      });
      setApiKey(""); // Clear API key after save
      setGmailAppPassword(""); // Clear Gmail password after save
      setSmtpPassword(""); // Clear SMTP password after save
      success("Email provider settings saved successfully");
    } catch (err: any) {
      error(err.message || "Failed to save settings");
    }
  };

  const handleVerify = async () => {
    if (!provider) {
      error("Please select a provider first");
      return;
    }

    if (provider === "gmail") {
      if (
        !gmailEmail ||
        (!gmailAppPassword && !settings?.hasGmailAppPassword)
      ) {
        error("Please configure Gmail email and App Password first");
        return;
      }
    } else if (provider === "smtp") {
      if (
        !smtpHost ||
        !smtpPort ||
        !smtpUsername ||
        (!smtpPassword && !settings?.smtp?.hasPassword)
      ) {
        error("Please configure SMTP settings first");
        return;
      }
    } else {
      if (!apiKey && !settings?.hasApiKey) {
        error("Please configure provider and API key first");
        return;
      }
    }

    try {
      const result = await verifyMutation.mutateAsync({
        provider: provider as "sendgrid" | "mailgun" | "gmail" | "smtp",
        ...(provider === "gmail"
          ? {
              gmailEmail,
              gmailAppPassword: gmailAppPassword || "existing",
            }
          : provider === "smtp"
          ? {
              smtp: {
                host: smtpHost,
                port: Number(smtpPort),
                secure: smtpSecure,
                username: smtpUsername,
                password: smtpPassword || "existing",
              },
            }
          : {
              apiKey: apiKey || "existing",
              mailgunDomain: provider === "mailgun" ? mailgunDomain : undefined,
            }),
      });
      success(result.message || "Provider verified successfully");
    } catch (err: any) {
      error(err.message || "Verification failed");
    }
  };

  const handleSaveBranding = async () => {
    try {
      await updateMutation.mutateAsync({
        branding: {
          primaryColor,
          secondaryColor,
          companyName,
          website,
          supportEmail,
          footerText,
        },
      });
      refetchPreview();
      success("Email branding saved successfully");
    } catch (err: any) {
      error(err.message || "Failed to save branding");
    }
  };

  const handleSendTest = async () => {
    try {
      const result = await testMutation.mutateAsync({
        to: testEmail || undefined,
      });
      success(result.message || "Test email sent successfully");
    } catch (err: any) {
      error(err.message || "Failed to send test email");
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await uploadLogoMutation.mutateAsync(file);
      refetchPreview();
      success("Logo uploaded successfully");
    } catch (err: any) {
      error(err.message || "Failed to upload logo");
    }
  };

  const handleReset = async () => {
    if (!confirm("Are you sure you want to reset all email settings?")) return;

    try {
      await resetMutation.mutateAsync();
      success("Email settings reset to defaults");
    } catch (err: any) {
      error(err.message || "Failed to reset settings");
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
            <Mail className="h-6 w-6" />
            Platform Email Settings
          </h2>
          <p className="text-gray-600 mt-1">
            Configure your email provider and customize email templates for
            platform emails.
          </p>
        </div>
        {settings?.isConfigured && (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="h-3 w-3 mr-1" />
            Configured
          </Badge>
        )}
      </div>

      <Tabs defaultValue="provider" className="space-y-6">
        <TabsList>
          <TabsTrigger value="provider" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Provider
          </TabsTrigger>
          <TabsTrigger value="branding" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Branding
          </TabsTrigger>
          <TabsTrigger value="preview" className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            Preview
          </TabsTrigger>
        </TabsList>

        {/* Provider Tab */}
        <TabsContent value="provider">
          <Card>
            <CardHeader>
              <CardTitle>Email Provider Configuration</CardTitle>
              <CardDescription>
                Connect your email provider to send platform emails.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Provider Selection */}
              <div className="space-y-2">
                <Label>Email Provider</Label>
                <Select
                  value={provider}
                  onValueChange={(v) => setProvider(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select email provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sendgrid">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-blue-500 rounded" />
                        SendGrid
                      </div>
                    </SelectItem>
                    <SelectItem value="mailgun">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-red-500 rounded" />
                        Mailgun
                      </div>
                    </SelectItem>
                    <SelectItem value="gmail">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          />
                        </svg>
                        Gmail SMTP
                      </div>
                    </SelectItem>
                    <SelectItem value="smtp">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-gray-600" />
                        Custom SMTP
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* API Key (for SendGrid and Mailgun) */}
              {(provider === "sendgrid" || provider === "mailgun") && (
                <div className="space-y-2">
                  <Label>API Key</Label>
                  <Input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      settings?.hasApiKey ? "••••••••••••••••" : "Enter API key"
                    }
                  />
                  {settings?.hasApiKey && (
                    <p className="text-xs text-green-600">
                      <CheckCircle className="h-3 w-3 inline mr-1" />
                      API key configured. Enter a new key to update.
                    </p>
                  )}
                </div>
              )}

              {/* Gmail Email and App Password */}
              {provider === "gmail" && (
                <>
                  <div className="space-y-2">
                    <Label>Gmail Email</Label>
                    <Input
                      type="email"
                      value={gmailEmail}
                      onChange={(e) => setGmailEmail(e.target.value)}
                      placeholder="your-email@gmail.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Gmail App Password</Label>
                    <Input
                      type="password"
                      value={gmailAppPassword}
                      onChange={(e) => setGmailAppPassword(e.target.value)}
                      placeholder={
                        settings?.hasGmailAppPassword
                          ? "••••••••••••••••"
                          : "Enter App Password"
                      }
                    />
                    {settings?.hasGmailAppPassword && (
                      <p className="text-xs text-green-600">
                        <CheckCircle className="h-3 w-3 inline mr-1" />
                        App Password configured. Enter a new password to update.
                      </p>
                    )}
                    <p className="text-xs text-gray-500">
                      Generate an App Password from your Google Account
                      settings. This is not your regular Gmail password.
                    </p>
                  </div>
                </>
              )}

              {/* Mailgun Domain */}
              {provider === "mailgun" && (
                <div className="space-y-2">
                  <Label>Mailgun Domain</Label>
                  <Input
                    value={mailgunDomain}
                    onChange={(e) => setMailgunDomain(e.target.value)}
                    placeholder="e.g., mg.yourdomain.com"
                  />
                </div>
              )}

              {/* Custom SMTP Configuration */}
              {provider === "smtp" && (
                <div className="space-y-4 border-t pt-4">
                  <h4 className="font-medium">SMTP Configuration</h4>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>SMTP Host</Label>
                      <Input
                        value={smtpHost}
                        onChange={(e) => setSmtpHost(e.target.value)}
                        placeholder="e.g., smtp.example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>SMTP Port</Label>
                      <Input
                        type="number"
                        value={smtpPort}
                        onChange={(e) =>
                          setSmtpPort(
                            e.target.value ? Number(e.target.value) : ""
                          )
                        }
                        placeholder="587 or 465"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="smtpSecure"
                        checked={smtpSecure}
                        onChange={(e) => setSmtpSecure(e.target.checked)}
                        className="rounded"
                      />
                      <Label htmlFor="smtpSecure" className="cursor-pointer">
                        Use SSL/TLS (Secure)
                      </Label>
                    </div>
                    <p className="text-xs text-gray-500">
                      Enable for port 465 (SSL), disable for port 587 (TLS)
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>SMTP Username</Label>
                      <Input
                        value={smtpUsername}
                        onChange={(e) => setSmtpUsername(e.target.value)}
                        placeholder="your-email@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>SMTP Password</Label>
                      <Input
                        type="password"
                        value={smtpPassword}
                        onChange={(e) => setSmtpPassword(e.target.value)}
                        placeholder={
                          settings?.smtp?.hasPassword
                            ? "••••••••••••••••"
                            : "Enter SMTP password"
                        }
                      />
                      {settings?.smtp?.hasPassword && (
                        <p className="text-xs text-green-600">
                          <CheckCircle className="h-3 w-3 inline mr-1" />
                          Password configured. Enter a new password to update.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Sender Info */}
              <div className="border-t pt-6 space-y-4">
                <h4 className="font-medium">Sender Information</h4>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>From Email</Label>
                    <Input
                      type="email"
                      value={fromEmail}
                      onChange={(e) => setFromEmail(e.target.value)}
                      placeholder="noreply@yourdomain.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>From Name</Label>
                    <Input
                      value={fromName}
                      onChange={(e) => setFromName(e.target.value)}
                      placeholder="CallBrain"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Reply-To Email (Optional)</Label>
                  <Input
                    type="email"
                    value={replyTo}
                    onChange={(e) => setReplyTo(e.target.value)}
                    placeholder="support@yourdomain.com"
                  />
                </div>
              </div>

              {/* Test Status */}
              {settings?.testStatus && (
                <div
                  className={`p-4 rounded-lg ${
                    settings.testStatus === "success"
                      ? "bg-green-50 border border-green-200"
                      : "bg-red-50 border border-red-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {settings.testStatus === "success" ? (
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-600" />
                    )}
                    <span
                      className={
                        settings.testStatus === "success"
                          ? "text-green-800"
                          : "text-red-800"
                      }
                    >
                      Last test:{" "}
                      {settings.testStatus === "success"
                        ? "Successful"
                        : "Failed"}
                    </span>
                    {settings.lastTestedAt && (
                      <span className="text-xs text-gray-500">
                        ({new Date(settings.lastTestedAt).toLocaleString()})
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <Button
                  onClick={handleSaveProvider}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Save Settings
                </Button>
                <Button
                  variant="outline"
                  onClick={handleVerify}
                  disabled={verifyMutation.isPending || !provider}
                >
                  {verifyMutation.isPending && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Verify Connection
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Branding Tab */}
        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Email Branding</CardTitle>
              <CardDescription>
                Customize the look and feel of your platform emails.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Logo Upload */}
              <div className="space-y-2">
                <Label>Email Logo</Label>
                <div className="flex items-center gap-4">
                  {settings?.branding?.logoUrl ? (
                    <img
                      src={settings.branding.logoUrl}
                      alt="Email logo"
                      className="h-12 object-contain bg-gray-100 rounded p-2"
                    />
                  ) : (
                    <div className="h-12 w-32 bg-gray-100 rounded flex items-center justify-center text-gray-400">
                      No logo
                    </div>
                  )}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <Button variant="outline" size="sm" asChild>
                      <span>
                        {uploadLogoMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4 mr-2" />
                        )}
                        Upload Logo
                      </span>
                    </Button>
                  </label>
                </div>
              </div>

              {/* Colors */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Primary Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      placeholder="#4F46E5"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Secondary Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      placeholder="#10B981"
                    />
                  </div>
                </div>
              </div>

              {/* Company Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Company Name</Label>
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="CallBrain"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Website URL</Label>
                  <Input
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourplatform.com"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Support Email</Label>
                <Input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="support@yourplatform.com"
                />
              </div>

              <div className="space-y-2">
                <Label>Footer Text</Label>
                <Textarea
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Custom footer message for your emails..."
                  rows={2}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <Button
                  onClick={handleSaveBranding}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Save Branding
                </Button>
                <Button variant="outline" onClick={() => setPreviewOpen(true)}>
                  <Eye className="h-4 w-4 mr-2" />
                  Preview Email
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preview Tab */}
        <TabsContent value="preview">
          <Card>
            <CardHeader>
              <CardTitle>Email Preview</CardTitle>
              <CardDescription>
                Preview how your platform emails will look.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {!settings?.isConfigured ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
                  <h3 className="font-medium text-gray-900 mb-2">
                    Configure Email Provider First
                  </h3>
                  <p className="text-gray-600 text-sm">
                    Please configure your email provider in the Provider tab to
                    preview emails.
                  </p>
                </div>
              ) : previewLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
                </div>
              ) : preview ? (
                <>
                  {/* Preview Frame */}
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-gray-100 px-4 py-2 border-b flex items-center justify-between">
                      <span className="text-sm text-gray-600">
                        Platform Email
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => refetchPreview()}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </div>
                    <iframe
                      srcDoc={preview.html}
                      className="w-full h-[500px] bg-white"
                      title="Email Preview"
                    />
                  </div>

                  {/* Send Test */}
                  <div className="border-t pt-6">
                    <h4 className="font-medium mb-4">Send Test Email</h4>
                    <div className="flex gap-3">
                      <Input
                        type="email"
                        value={testEmail}
                        onChange={(e) => setTestEmail(e.target.value)}
                        placeholder="Enter email address (or leave empty for your email)"
                        className="flex-1"
                      />
                      <Button
                        onClick={handleSendTest}
                        disabled={testMutation.isPending}
                      >
                        {testMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Send Test
                      </Button>
                    </div>
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Reset Button */}
      <div className="flex justify-end">
        <Button
          variant="outline"
          onClick={handleReset}
          disabled={resetMutation.isPending}
          className="text-red-600 border-red-200 hover:bg-red-50"
        >
          {resetMutation.isPending && (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          )}
          Reset to Defaults
        </Button>
      </div>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Email Preview</DialogTitle>
          </DialogHeader>
          {preview && (
            <iframe
              srcDoc={preview.html}
              className="w-full h-[600px] border rounded"
              title="Email Preview"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

