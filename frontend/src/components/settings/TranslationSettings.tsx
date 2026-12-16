"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function TranslationSettings() {
  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Translation</CardTitle>
          <CardDescription>
            Configure language and translation settings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">
            Translation settings content coming soon...
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
