"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar, ChevronDown, Clock } from "lucide-react";
import {
  format,
  subDays,
  startOfDay,
  endOfDay,
  addDays,
  isSameDay,
} from "date-fns";

export interface DateRange {
  start: Date;
  end: Date;
  label: string;
}

/**
 * Create a date range that includes today
 * @param daysBack Number of days to go back (including today)
 * @returns DateRange with start and end dates
 */
function createDateRangeIncludingToday(
  daysBack: number,
  label: string
): DateRange {
  const today = new Date();
  const end = endOfDay(today); // Today at 23:59:59
  const start = startOfDay(subDays(today, daysBack - 1)); // X days ago at 00:00:00

  return { start, end, label };
}

interface DateRangeSelectorProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  disabled?: boolean;
}

type PresetPeriod = "1m" | "3m" | "6m" | "12m";

interface DatePreset {
  id: PresetPeriod;
  label: string;
  getValue: () => DateRange;
}

const DATE_PRESETS: DatePreset[] = [
  {
    id: "1m",
    label: "Last Month",
    getValue: () => createDateRangeIncludingToday(30, "Last Month"),
  },
  {
    id: "3m",
    label: "Last 3 Months",
    getValue: () => createDateRangeIncludingToday(90, "Last 3 Months"),
  },
  {
    id: "6m",
    label: "Last 6 Months",
    getValue: () => createDateRangeIncludingToday(180, "Last 6 Months"),
  },
  {
    id: "12m",
    label: "Last 12 Months",
    getValue: () => createDateRangeIncludingToday(365, "Last 12 Months"),
  },
];

/**
 * Detect which preset period matches the given date range
 * @param dateRange The current date range
 * @returns The matching preset period or null if no match
 */
function detectPresetPeriod(dateRange: DateRange): PresetPeriod | null {
  for (const preset of DATE_PRESETS) {
    const presetRange = preset.getValue();

    // Compare dates with some tolerance for time differences
    const startMatches = isSameDay(dateRange.start, presetRange.start);
    const endMatches = isSameDay(dateRange.end, presetRange.end);

    if (startMatches && endMatches) {
      return preset.id;
    }
  }
  return null;
}

function QuickPresets({
  activePeriod,
  onSelect,
}: {
  activePeriod: PresetPeriod | null;
  onSelect: (period: PresetPeriod) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-gray-700">Time Period</Label>
      <div className="space-y-1">
        {DATE_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            variant={activePeriod === preset.id ? "default" : "outline"}
            size="sm"
            onClick={() => onSelect(preset.id)}
            className="w-full justify-start text-sm"
          >
            {preset.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function DateRangeSelector({
  value,
  onChange,
  disabled = false,
}: DateRangeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Derive activePeriod from the value prop instead of maintaining separate state
  const activePeriod = useMemo(() => {
    return detectPresetPeriod(value);
  }, [value.start, value.end]);

  const handlePresetSelect = (period: PresetPeriod) => {
    const preset = DATE_PRESETS.find((p) => p.id === period);
    if (preset) {
      const range = preset.getValue();
      onChange(range);
    }
    setIsOpen(false);
  };

  const displayValue = `${format(value.start, "MMM d")} - ${format(
    value.end,
    "MMM d, yyyy"
  )}`;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className="flex items-center gap-2 min-w-[200px] justify-between"
        >
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-gray-500" />
            <span className="text-sm">{displayValue}</span>
          </div>
          <ChevronDown className="h-4 w-4 text-gray-500" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-64 p-4" align="start">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center gap-2 pb-2 border-b">
            <Clock className="h-4 w-4 text-primary-600" />
            <h3 className="font-medium text-gray-900">Time Period</h3>
          </div>

          {/* Time Period Options */}
          <QuickPresets
            activePeriod={activePeriod}
            onSelect={handlePresetSelect}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
