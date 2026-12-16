"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ComplianceSettings() {
  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Compliance</CardTitle>
          <CardDescription>
            Manage compliance and security settings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Compliance settings content coming soon...</p>
        </CardContent>
      </Card>
    </div>
  );
} 