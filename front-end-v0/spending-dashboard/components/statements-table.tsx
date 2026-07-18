"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Search, FileText } from "lucide-react"
import { useState } from "react"

interface Statement {
  upload_id: string
  filename: string
  created_at: string
  processing_status_type: string
  statement_file_type_name: string
}

interface StatementsTableProps {
  statements: Statement[]
}

export function StatementsTable({ statements }: StatementsTableProps) {
  const [searchTerm, setSearchTerm] = useState("")

  const filteredStatements = statements.filter((s) =>
    s.filename.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Uploaded Statements
            </CardTitle>
            <CardDescription>
              {filteredStatements.length} statements uploaded
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by filename..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-full"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredStatements.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-lg font-medium text-foreground">No statements found</p>
            <p className="text-sm text-muted-foreground">
              {searchTerm ? "Try adjusting your search" : "Upload statements to get started"}
            </p>
          </div>
        ) : (
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filename</TableHead>
                  <TableHead>Uploaded At</TableHead>
                  <TableHead>File Type</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStatements.map((s) => (
                  <TableRow key={s.upload_id}>
                    <TableCell>{s.filename}</TableCell>
                    <TableCell>
                      {new Date(s.created_at).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                    <TableCell>{s.statement_file_type_name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{s.processing_status_type}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
