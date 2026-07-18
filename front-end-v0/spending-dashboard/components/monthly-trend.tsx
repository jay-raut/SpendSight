"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

interface Expense {
  id: string
  date: string
  description: string
  amount: number
  category: string
  userId: string
  createdAt: string
}

interface MonthlyTrendProps {
  expenses: Expense[]
}

export function MonthlyTrend({ expenses }: MonthlyTrendProps) {
  // Group expenses by month
  const monthlyData = expenses.reduce(
    (acc, expense) => {
      const date = new Date(expense.date)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      const monthName = date.toLocaleDateString("en-US", { year: "numeric", month: "short" })

      const existing = acc.find((item) => item.month === monthKey)
      if (existing) {
        existing.amount += expense.amount
      } else {
        acc.push({
          month: monthKey,
          monthName,
          amount: expense.amount,
        })
      }
      return acc
    },
    [] as { month: string; monthName: string; amount: number }[],
  )

  // Sort by month and take last 6 months
  const sortedData = monthlyData.sort((a, b) => a.month.localeCompare(b.month)).slice(-6)

  if (sortedData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Monthly Trend</CardTitle>
          <CardDescription>Your spending trend over time</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[300px] text-muted-foreground">
            No spending data available. Add some expenses to see your trend.
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Trend</CardTitle>
        <CardDescription>Your spending over the last 6 months</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={sortedData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="monthName" />
            <YAxis />
            <Tooltip formatter={(value: number) => [`$${value.toFixed(2)}`, "Amount"]} />
            <Line
              type="monotone"
              dataKey="amount"
              stroke="hsl(var(--chart-1))"
              strokeWidth={2}
              dot={{ fill: "hsl(var(--chart-1))" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
