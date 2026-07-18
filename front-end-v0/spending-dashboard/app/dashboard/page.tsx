"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { DashboardHeader } from "@/components/dashboard-header"
import { SpendingSummary } from "@/components/spending-summary"
import { CategoryChart } from "@/components/category-chart"
import { RecentTransactions } from "@/components/recent-transactions"
import { MonthlyTrend } from "@/components/monthly-trend"

interface Expense {
  id: string
  date: string
  description: string
  amount: number
  category: string
  userId: string
  createdAt: string
}

export default function DashboardPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [expenses, setExpenses] = useState<Expense[]>([])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isLoading && !user && mounted) {
      router.push("/")
    }
  }, [user, isLoading, router, mounted])

  useEffect(() => {
    if (user && mounted) {
      // Load user's expenses from localStorage
      const allExpenses = JSON.parse(localStorage.getItem("expenses") || "[]")
      const userExpenses = allExpenses.filter((expense: Expense) => expense.userId === user.id)
      setExpenses(userExpenses)
    }
  }, [user, mounted])

  if (isLoading || !mounted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600 dark:text-gray-300">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        <DashboardHeader user={user} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-3">
            <SpendingSummary expenses={expenses} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <CategoryChart expenses={expenses} />
          <MonthlyTrend expenses={expenses} />
        </div>

        <RecentTransactions expenses={expenses} />
      </div>
    </div>
  )
}
