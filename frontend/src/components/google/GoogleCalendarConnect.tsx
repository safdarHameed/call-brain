"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  CheckCircle,
  Calendar,
  Settings,
  ExternalLink,
  AlertCircle,
  Loader2,
  LogOut,
} from "lucide-react";
import {
  useGoogleCalendarStatus,
  useGoogleCalendars,
  useGoogleCalendarInstall,
  useUpdateSelectedCalendar,
  useGoogleCalendarDisconnect,
} from "@/hooks/api/useGoogleCalendar";
import { useToastContext } from "@/providers/ToastProvider";
import { useSearchParams, useRouter } from "next/navigation";

export function GoogleCalendarConnect() {
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [selectedCalendar, setSelectedCalendar] = useState<string>("");

  const searchParams = useSearchParams();
  const router = useRouter();
  const { success, error } = useToastContext();

  // Queries
  const {
    data: status,
    isLoading: statusLoading,
    refetch: refetchStatus,
  } = useGoogleCalendarStatus();
  const { data: calendars, isLoading: calendarsLoading } = useGoogleCalendars(
    status?.connected === true
  );

  // Mutations
  const installMutation = useGoogleCalendarInstall();
  const updateCalendarMutation = useUpdateSelectedCalendar();
  const disconnectMutation = useGoogleCalendarDisconnect();

  // Handle OAuth callback result
  useEffect(() => {
    const googleCalendarResult = searchParams.get("google_calendar");
    const email = searchParams.get("email");
    const message = searchParams.get("message");

    if (googleCalendarResult === "success") {
      success(
        email
          ? `Google Calendar connected: ${email}`
          : "Google Calendar connected successfully!"
      );
      refetchStatus();
      // Clean up URL
      router.replace("/client/integrations");
    } else if (googleCalendarResult === "error") {
      error(message || "Failed to connect Google Calendar");
      // Clean up URL
      router.replace("/client/integrations");
    }
  }, [searchParams, success, error, router, refetchStatus]);

  // Set initial selected calendar when status loads
  useEffect(() => {
    if (status?.selectedCalendarId) {
      setSelectedCalendar(status.selectedCalendarId);
    }
  }, [status?.selectedCalendarId]);

  const handleConnect = async () => {
    try {
      await installMutation.mutateAsync();
    } catch (err: any) {
      error(err.message || "Failed to start Google Calendar connection");
    }
  };

  const handleSaveCalendar = async () => {
    if (!selectedCalendar) return;

    try {
      await updateCalendarMutation.mutateAsync(selectedCalendar);
      success("Default calendar updated successfully!");
      setConfigDialogOpen(false);
    } catch (err: any) {
      error(err.message || "Failed to update calendar");
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectMutation.mutateAsync();
      success("Google Calendar disconnected successfully");
      setConfigDialogOpen(false);
    } catch (err: any) {
      error(err.message || "Failed to disconnect Google Calendar");
    }
  };

  const isConnected = status?.connected === true;
  const needsReauth = status?.needsReauth === true;

  return (
    <>
      <Card className="p-6 text-center hover:shadow-lg transition-shadow border border-gray-200 relative">
        <CardContent className="space-y-4 p-0">
          <div className="flex justify-center relative">
            <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center">
              <Calendar className="h-6 w-6 text-blue-600" />
            </div>
            {/* Status Badge */}
            <div className="absolute -top-2 -right-2">
              {statusLoading ? (
                <Badge className="bg-gray-100 text-gray-600 border-gray-200 text-xs">
                  <Loader2 className="h-3 w-3 animate-spin" />
                </Badge>
              ) : needsReauth ? (
                <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-xs">
                  Reconnect
                </Badge>
              ) : isConnected ? (
                <Badge className="bg-green-100 text-green-800 border-green-200 text-xs">
                  Connected
                </Badge>
              ) : (
                <Badge className="bg-gray-100 text-gray-600 border-gray-200 text-xs">
                  Configure
                </Badge>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-center gap-2 mb-2">
              <h3 className="font-semibold text-gray-900">Google Calendar</h3>
              {isConnected && !needsReauth && (
                <CheckCircle className="h-4 w-4 text-green-500" />
              )}
              {needsReauth && (
                <AlertCircle className="h-4 w-4 text-amber-500" />
              )}
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">
              {isConnected && status?.email ? (
                <>Connected as {status.email}</>
              ) : (
                "Connect Google Calendar to enable appointment booking with your AI agents."
              )}
            </p>
          </div>

          {isConnected ? (
            <Button
              variant={needsReauth ? "destructive" : "default"}
              className="w-full mt-4"
              onClick={
                needsReauth ? handleConnect : () => setConfigDialogOpen(true)
              }
              disabled={installMutation.isPending}
            >
              {installMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : needsReauth ? (
                <ExternalLink className="h-4 w-4 mr-2" />
              ) : (
                <Settings className="h-4 w-4 mr-2" />
              )}
              {needsReauth ? "Reconnect" : "Configure"}
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full mt-4 border-gray-300 text-gray-700 hover:bg-gray-50"
              onClick={handleConnect}
              disabled={installMutation.isPending || statusLoading}
            >
              {installMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <ExternalLink className="h-4 w-4 mr-2" />
              )}
              Connect
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Configuration Dialog */}
      <Dialog open={configDialogOpen} onOpenChange={setConfigDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              Google Calendar Settings
            </DialogTitle>
            <DialogDescription>
              Configure your Google Calendar integration settings.
              {status?.email && (
                <span className="block mt-1 text-blue-600">
                  Connected: {status.email}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Calendar Selection */}
            <div className="space-y-2">
              <Label htmlFor="calendar">Default Calendar</Label>
              <Select
                value={selectedCalendar}
                onValueChange={setSelectedCalendar}
                disabled={calendarsLoading}
              >
                <SelectTrigger id="calendar">
                  <SelectValue
                    placeholder={
                      calendarsLoading
                        ? "Loading calendars..."
                        : "Select a calendar"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {calendars?.map((cal) => (
                    <SelectItem key={cal.id} value={cal.id}>
                      <div className="flex items-center gap-2">
                        {cal.backgroundColor && (
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: cal.backgroundColor }}
                          />
                        )}
                        <span>
                          {cal.name}
                          {cal.primary && " (Primary)"}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">
                This calendar will be used for booking appointments.
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                onClick={handleSaveCalendar}
                disabled={
                  !selectedCalendar ||
                  updateCalendarMutation.isPending ||
                  selectedCalendar === status?.selectedCalendarId
                }
                className="flex-1"
              >
                {updateCalendarMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Save Changes
              </Button>
              <Button
                variant="outline"
                onClick={handleDisconnect}
                disabled={disconnectMutation.isPending}
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                {disconnectMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}




