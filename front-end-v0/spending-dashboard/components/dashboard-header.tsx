"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-provider"
import { Plus, LogOut, Files } from "lucide-react"

interface DashboardHeaderProps {
  user: any
}

export function DashboardHeader(DashboardHeaderProps) {
  const { logout, user } = useAuth()
  console.log(user)
  const router = useRouter()
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Welcome back, {user.user}</h1>
        <p className="text-gray-600 dark:text-gray-300">Here's your spending overview</p>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={() => router.push("/statements")} className="flex items-center gap-2">
          <Files className="h-4 w-4" />
           Uploaded Statements
        </Button>

        <Button onClick={() => router.push("/upload")} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Add Expenses
        </Button>

        <Button variant="outline" onClick={logout} className="flex items-center gap-2 bg-transparent">
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>
    </div>
  )
}
