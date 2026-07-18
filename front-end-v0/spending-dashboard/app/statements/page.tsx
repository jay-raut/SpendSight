"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { StatementsTable } from "@/components/statements-table";
import { ArrowLeft } from "lucide-react";

interface Statement {
  upload_id: string;
  filename: string;
  created_at: string;
  processing_status_type: string;
  statement_file_type_name: string;
}

export default function StatementsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [statements, setStatements] = useState<Statement[]>([]);
  const [loadingStatements, setLoadingStatements] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!isLoading && mounted && !user) {
      router.push("/");
    }
  }, [user, isLoading, mounted, router]);

  // Fetch statements
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem("authToken");
    if (!token) return;

    const fetchStatements = async () => {
      try {
        setLoadingStatements(true);

        const res = await fetch("http://localhost:8000/file/statements", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token: token }),
        });

        console.log(res)

        
        if (!res.ok) {
          if (res.status === 401) {
            router.push("/");
          }
          throw new Error("Failed to fetch statements");
        }

        const data = await res.json();
        setStatements(data.statements);
      } catch (err) {
        console.error("Error fetching statements:", err);
      } finally {
        setLoadingStatements(false);
      }
    };

    fetchStatements();
  }, [user, router]);

  // Loading state
  if (isLoading || !mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
          <p className="mt-2 text-gray-600 dark:text-gray-300">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>

          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">All Statements</h1>
            <p className="text-gray-600 dark:text-gray-300">View and manage all your uploaded statements</p>
          </div>
        </div>

        {/* Table */}
        <StatementsTable statements={statements} loading={loadingStatements} />
      </div>
    </div>
  );
}
