"use client";

import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl py-12">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-red-700">
            <AlertCircle className="h-5 w-5" />
            <CardTitle>Module Unavailable — Database Configuration Check</CardTitle>
          </div>
          <CardDescription>
            {error.digest ? `Reference Digest: ${error.digest}` : "Server Data Load Error"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs text-slate-600">
          <p className="leading-relaxed">
            This module could not load records from PostgreSQL. Verify that{" "}
            <code className="font-mono">DATABASE_URL</code> is configured in your
            deployment Environment Variables and that{" "}
            <code className="font-mono">npm run prisma:push</code> and{" "}
            <code className="font-mono">npm run prisma:seed</code> have been executed.
          </p>
          <Button type="button" size="sm" onClick={() => reset()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Loading
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
