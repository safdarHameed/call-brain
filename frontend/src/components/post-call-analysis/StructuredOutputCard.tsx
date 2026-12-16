"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import { StructuredOutput } from "@/types/structuredOutputs";

interface StructuredOutputCardProps {
  structuredOutput: StructuredOutput;
  onEdit: () => void;
  onDelete: () => void;
}

export function StructuredOutputCard({
  structuredOutput,
  onEdit,
  onDelete,
}: StructuredOutputCardProps) {
  const properties = Object.entries(structuredOutput.schema?.properties || {})
    .filter(([key, prop]: [string, any]) => {
      const type = prop.type?.toLowerCase();
      return type !== "array" && type !== "object";
    });
  const propertyCount = properties.length;
  const ghlMappingsCount = structuredOutput.ghlFieldMappings?.length || 0;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-medium text-gray-900">{structuredOutput.name}</span>
              <span className="text-xs text-gray-500">
                {propertyCount} {propertyCount === 1 ? "property" : "properties"}
                {ghlMappingsCount > 0 && (
                  <span className="text-green-600 ml-1">• {ghlMappingsCount} mapped</span>
                )}
              </span>
            </div>
            <div className="space-y-1">
              {properties.map(([key, prop]: [string, any]) => {
                const mapping = structuredOutput.ghlFieldMappings?.find(
                  (m) => m.propertyName === key
                );
                return (
                  <div key={key} className="flex items-center gap-1.5 text-sm text-gray-600">
                    <span className="font-mono">{key}</span>
                    <span>:</span>
                    <span>{prop.type}</span>
                    {mapping?.ghlCustomField && (
                      <>
                        <span className="text-gray-400">→</span>
                        <span className="text-green-600">{mapping.ghlCustomField.name}</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex gap-0.5 flex-shrink-0">
            <Button variant="ghost" size="sm" onClick={onEdit} className="h-7 w-7 p-0 hover:bg-gray-100">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onDelete} className="h-7 w-7 p-0 hover:bg-gray-100 hover:text-red-600">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

