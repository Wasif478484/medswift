'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../src/components/ui/card'
import { formatPKR, ORDER_STATES } from '../../src/data'

type DailyGmv = { day: string; gmv: number; orders: number }
type StatusCount = { status: number; count: number }
type TopMiss = { query: string; searches: number }

// Recharts writes these inline, so CSS variables keep tooltips in the active theme.
const tooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 'var(--radius)',
  color: 'var(--ink)',
  fontSize: '0.8125rem',
}

function ChartCard({
  title,
  description,
  empty,
  children,
}: {
  title: string
  description: string
  empty: boolean
  children: React.ReactNode
}) {
  return (
    <Card className="admin-chart-card">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {empty ? (
          <div className="admin-chart-empty">
            <strong>No data yet</strong>
            <span>Real orders and searches will appear here as the network is used.</span>
          </div>
        ) : (
          <div className="admin-chart">{children}</div>
        )}
      </CardContent>
    </Card>
  )
}

export function AnalyticsCharts({
  dailyGmv,
  statusCounts,
  topMisses,
}: {
  dailyGmv: DailyGmv[]
  statusCounts: StatusCount[]
  topMisses: TopMiss[]
}) {
  const statusData = statusCounts.map((row) => ({
    label: ORDER_STATES[row.status] ?? `Status ${row.status}`,
    count: row.count,
  }))

  return (
    <div className="admin-charts">
      <ChartCard
        title="Daily GMV"
        description="Paid and delivered order value by day, last 14 active days."
        empty={dailyGmv.length === 0}
      >
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={dailyGmv} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="medswift-gmv" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.2} />
                <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis dataKey="day" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => formatPKR(Number(value))}
              width={72}
            />
            <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatPKR(Number(value))} />
            <Area
              type="monotone"
              dataKey="gmv"
              name="GMV"
              stroke="var(--brand)"
              fill="url(#medswift-gmv)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Orders by status"
        description="Every order in its current workflow state."
        empty={statusData.length === 0}
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={statusData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" name="Orders" fill="var(--brand)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Top lost-sales searches"
        description="Most frequent zero-result queries, ready for stock review."
        empty={topMisses.length === 0}
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={topMisses.slice(0, 6)}
            layout="vertical"
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="query"
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={120}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="searches" name="Misses" fill="var(--warning)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  )
}
