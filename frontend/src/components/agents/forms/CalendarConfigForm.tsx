import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateAgentRequest } from "@/types/agents";
import { useClientCalendars } from "@/hooks/api/useGhl";
import {
  useGoogleCalendarStatus,
  useGoogleCalendars,
} from "@/hooks/api/useGoogleCalendar";
import { Calendar as CalendarIcon, AlertCircle } from "lucide-react";

interface CalendarConfigFormProps {
  formData: CreateAgentRequest;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function CalendarConfigForm({
  formData,
  onFieldChange,
}: CalendarConfigFormProps) {
  // GHL Calendars
  const { data: ghlCalendarsRes, isLoading: ghlCalendarsLoading } =
    useClientCalendars();

  const ghlCalendars: Array<{ id: string; name: string; description?: string }> =
    useMemo(() => {
      const list = (ghlCalendarsRes as any)?.data?.calendars || [];
      return list.map((c: any) => ({
        id: c.id || c._id || c.calendarId || c.slug || c.widgetSlug || "",
        name: c.name || c.slug || c.widgetSlug || "Unnamed Calendar",
        description: c.description,
      }));
    }, [ghlCalendarsRes]);

  // Google Calendar Status
  const { data: googleStatus, isLoading: googleStatusLoading } =
    useGoogleCalendarStatus();

  // Google Calendars (only fetch if connected)
  const { data: googleCalendars, isLoading: googleCalendarsLoading } =
    useGoogleCalendars(googleStatus?.connected === true);

  const isGoogleConnected = googleStatus?.connected === true;
  const calendarProvider = formData.calendarProvider || "ghl";

  // Handle provider change
  const handleProviderChange = (value: "ghl" | "google") => {
    onFieldChange("calendarProvider", value);
    // Clear the calendar selection when switching providers
    if (value === "ghl") {
      onFieldChange("googleCalendarId", "");
    } else {
      onFieldChange("calendarId", "");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Header */}
      <div className="flex items-center gap-3 pb-2">
        <CalendarIcon className="h-5 w-5 text-gray-500" />
        <h3 className="text-lg font-medium">Calendar Settings</h3>
      </div>

      {/* Calendar Provider Selection */}
      <div className="space-y-2">
        <Label htmlFor="calendarProvider">Calendar Provider</Label>
        <Select
          value={calendarProvider}
          onValueChange={(value: "ghl" | "google") => handleProviderChange(value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select calendar provider" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ghl">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-gray-500" />
                <span>Platform Calendar</span>
                {ghlCalendars.length > 0 && (
                  <span className="text-xs text-green-600 ml-1">
                    ({ghlCalendars.length} available)
                  </span>
                )}
              </div>
            </SelectItem>
            <SelectItem value="google" disabled={!isGoogleConnected}>
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4" viewBox="0 0 24 24">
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
                <span>Google Calendar</span>
                {isGoogleConnected ? (
                  <span className="text-xs text-green-600 ml-1">(Connected)</span>
                ) : (
                  <span className="text-xs text-amber-600 ml-1">(Not connected)</span>
                )}
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        {calendarProvider === "google" && !isGoogleConnected && (
          <p className="text-xs text-amber-600 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Connect Google Calendar in Integrations first
          </p>
        )}
      </div>

      {/* Calendar Selection - Platform */}
      {calendarProvider === "ghl" && (
        <div className="space-y-2">
          <Label htmlFor="calendarId">Select Calendar</Label>
          <Select
            value={formData.calendarId || ""}
            onValueChange={(value: string) => onFieldChange("calendarId", value)}
          >
            <SelectTrigger>
              <SelectValue
                placeholder={
                  ghlCalendarsLoading
                    ? "Loading calendars..."
                    : ghlCalendars.length === 0
                    ? "No calendars found"
                    : "Select calendar"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {ghlCalendars.map((cal) => (
                <SelectItem key={cal.id} value={cal.id}>
                  {cal.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {ghlCalendars.length === 0 && !ghlCalendarsLoading && (
            <p className="text-xs text-amber-600">
              No calendars found. Make sure the calendar integration is connected in your agency settings.
            </p>
          )}
        </div>
      )}

      {/* Calendar Selection - Google */}
      {calendarProvider === "google" && isGoogleConnected && (
        <div className="space-y-2">
          <Label htmlFor="googleCalendarId">Select Google Calendar</Label>
          <Select
            value={formData.googleCalendarId || ""}
            onValueChange={(value: string) =>
              onFieldChange("googleCalendarId", value)
            }
          >
            <SelectTrigger>
              <SelectValue
                placeholder={
                  googleCalendarsLoading
                    ? "Loading calendars..."
                    : !googleCalendars || googleCalendars.length === 0
                    ? "No calendars found"
                    : "Select calendar"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {googleCalendars?.map((cal) => (
                <SelectItem key={cal.id} value={cal.id}>
                  <div className="flex items-center gap-2">
                    {cal.backgroundColor && (
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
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
          {googleStatus?.email && (
            <p className="text-xs text-gray-500">
              Connected as: {googleStatus.email}
            </p>
          )}
        </div>
      )}

      {/* Booking Tag - Only for GHL */}
      {calendarProvider === "ghl" && (
        <div className="space-y-2">
          <Label htmlFor="bookingTag">Booking Tag</Label>
          <Input
            id="bookingTag"
            value={formData.bookingTag || ""}
            onChange={(e) => onFieldChange("bookingTag", e.target.value)}
            placeholder="e.g. Booked by Voice Agent"
            maxLength={100}
          />
          <p className="text-xs text-gray-500">
            This tag will be added to contacts when an appointment is booked.
          </p>
        </div>
      )}
    </div>
  );
}
