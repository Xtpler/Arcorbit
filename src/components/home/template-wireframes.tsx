import {
  CalendarDays,
  Camera,
  GraduationCap,
  LayoutDashboard,
  ShoppingBag,
  Stethoscope,
  UtensilsCrossed,
} from 'lucide-react'
import type { ReactNode } from 'react'

import type { IdeaTemplateId } from '@/lib/idea-templates'
import { cn } from '@/lib/utils'

function Bar({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('block rounded-full bg-line-strong', className)}
    />
  )
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex aspect-[16/9] flex-col overflow-hidden rounded-button border border-line bg-surface">
      <div
        aria-hidden="true"
        className="flex shrink-0 items-center gap-1.5 border-b border-line/80 px-3 py-2"
      >
        <span className="size-1.5 rounded-full bg-gate-violet/80" />
        <span className="size-1.5 rounded-full bg-quantum-cyan/70" />
        <span className="size-1.5 rounded-full bg-line-strong" />
        <span className="ms-2 h-2.5 flex-1 rounded-full bg-card-strong" />
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}

function RestaurantBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="flex size-5 items-center justify-center rounded-full bg-gate-violet/15 text-quantum-cyan">
            <UtensilsCrossed className="size-3" />
          </span>
          <Bar className="h-1.5 w-10" />
        </div>
        <div className="flex items-center gap-1.5">
          <Bar className="h-1.5 w-5" />
          <Bar className="h-1.5 w-5" />
          <Bar className="h-1.5 w-5" />
          <span className="h-4 w-10 rounded-full bg-gate-violet/60" />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.1fr_0.9fr] gap-2.5">
        <div className="flex flex-col justify-center gap-1.5 rounded-button bg-card/60 p-3">
          <span className="h-1.5 w-12 rounded-full bg-quantum-cyan/60" />
          <Bar className="h-2.5 w-4/5 bg-foreground/25" />
          <Bar className="h-2.5 w-3/5 bg-foreground/20" />
          <Bar className="h-1.5 w-full" />
          <Bar className="h-1.5 w-4/5" />
          <div className="mt-1 flex gap-1.5">
            <span className="h-4 w-14 rounded-full bg-gate-violet/70" />
            <span className="h-4 w-10 rounded-full border border-line" />
          </div>
        </div>

        <div className="relative flex items-center justify-center overflow-hidden rounded-button bg-gate-violet/10">
          <span className="absolute inset-3 rounded-full border border-line-strong/60" />
          <span className="absolute inset-6 rounded-full border border-line/70" />
          <span className="relative flex size-10 items-center justify-center rounded-full border border-line bg-background text-quantum-cyan">
            <UtensilsCrossed className="size-4" />
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-card/50 p-1.5"
          >
            <span className="size-5 rounded-md bg-gate-violet/20" />
            <div className="flex-1 space-y-1">
              <Bar className="h-1 w-full" />
              <Bar className="h-1 w-2/3 bg-quantum-cyan/45" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function StoreBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center gap-2">
        <span className="flex size-5 items-center justify-center rounded-md bg-quantum-cyan/20 text-quantum-cyan">
          <ShoppingBag className="size-3" />
        </span>
        <Bar className="h-1.5 w-10" />
        <span className="ms-auto h-4 w-20 rounded-full border border-line bg-card/60" />
        <span className="relative flex size-5 items-center justify-center rounded-full bg-card">
          <ShoppingBag className="size-3 text-muted-foreground" />
          <span className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-quantum-cyan" />
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[0.55fr_1.45fr] gap-2.5">
        <div className="flex flex-col gap-2 rounded-button border border-line bg-card/40 p-2">
          <Bar className="h-1.5 w-8" />
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="flex items-center gap-1.5">
              <span
                className={cn(
                  'size-2 rounded-[3px] border border-line',
                  item < 2 && 'border-quantum-cyan/60 bg-quantum-cyan/60',
                )}
              />
              <Bar className="h-1 w-full" />
            </div>
          ))}
          <div className="mt-auto space-y-1">
            <span className="block h-1 rounded-full bg-line-strong" />
            <span className="block h-1 w-2/3 rounded-full bg-line-strong" />
          </div>
        </div>

        <div className="grid grid-cols-3 grid-rows-2 gap-2">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="flex flex-col gap-1 rounded-lg border border-line bg-card/40 p-1.5"
            >
              <span
                className={cn(
                  'flex-1 rounded-md',
                  item % 2 === 0 ? 'bg-gate-violet/15' : 'bg-quantum-cyan/10',
                )}
              />
              <Bar className="h-1 w-full" />
              <Bar className="h-1 w-1/2 bg-quantum-cyan/40" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ClinicBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center gap-1.5">
        <span className="flex size-5 items-center justify-center rounded-md bg-quantum-cyan/20 text-quantum-cyan">
          <Stethoscope className="size-3" />
        </span>
        <Bar className="h-1.5 w-14" />
        <span className="ms-auto h-4 w-16 rounded-full bg-quantum-cyan/25" />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.2fr_0.8fr] gap-2.5">
        <div className="flex flex-col gap-2 rounded-button border border-line bg-card/40 p-2.5">
          <div className="flex items-center justify-between">
            <Bar className="h-1.5 w-12" />
            <CalendarDays className="size-3 text-quantum-cyan" />
          </div>
          <div className="grid grid-cols-7 gap-1">
            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
              <div
                key={day}
                className={cn(
                  'flex h-8 flex-col items-center justify-center gap-0.5 rounded-md border',
                  day === 3
                    ? 'border-quantum-cyan/60 bg-quantum-cyan/15'
                    : 'border-line/70 bg-card/40',
                )}
              >
                <Bar className="h-0.5 w-2" />
                <Bar className="h-1 w-2.5" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2, 3, 4, 5].map((slot) => (
              <span
                key={slot}
                className={cn(
                  'h-4 rounded-md border',
                  slot === 1
                    ? 'border-gate-violet/60 bg-gate-violet/20'
                    : 'border-line/70 bg-card/30',
                )}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-1.5 rounded-button border border-line bg-gate-violet/10 p-2.5 text-center">
          <span className="flex size-9 items-center justify-center rounded-full border border-line bg-background text-quantum-cyan">
            <Stethoscope className="size-4" />
          </span>
          <Bar className="h-1.5 w-12" />
          <Bar className="h-1 w-9 bg-quantum-cyan/40" />
          <span className="mt-1 h-4 w-14 rounded-full bg-quantum-cyan/50" />
        </div>
      </div>
    </div>
  )
}

function PortfolioBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between">
        <Bar className="h-1.5 w-14" />
        <div className="flex items-center gap-1.5">
          <Bar className="h-1.5 w-5" />
          <Bar className="h-1.5 w-5" />
          <span className="h-4 w-12 rounded-full border border-line bg-card/60" />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5">
        <div className="grid grid-rows-[1.45fr_0.55fr] gap-2">
          <div className="relative flex items-end justify-end overflow-hidden rounded-button bg-gate-violet/10 p-2">
            <span className="flex size-8 items-center justify-center rounded-full border border-line bg-background text-quantum-cyan">
              <Camera className="size-3.5" />
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <span className="rounded-lg bg-quantum-cyan/10" />
            <span className="rounded-lg bg-gate-violet/15" />
          </div>
        </div>

        <div className="flex flex-col justify-center gap-1.5 rounded-button border border-line bg-card/40 p-3">
          <span className="h-1.5 w-10 rounded-full bg-quantum-cyan/60" />
          <Bar className="h-2.5 w-4/5 bg-foreground/25" />
          <Bar className="h-2.5 w-3/5 bg-foreground/20" />
          <Bar className="h-1 w-full" />
          <Bar className="h-1 w-5/6" />
          <Bar className="h-1 w-3/4" />
          <div className="mt-1 flex gap-1">
            <span className="h-3 w-8 rounded-full bg-gate-violet/40" />
            <span className="h-3 w-7 rounded-full bg-quantum-cyan/30" />
            <span className="h-3 w-9 rounded-full border border-line" />
          </div>
        </div>
      </div>
    </div>
  )
}

function EducationBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center gap-1.5">
        <span className="flex size-5 items-center justify-center rounded-md bg-gate-violet/15 text-quantum-cyan">
          <GraduationCap className="size-3" />
        </span>
        <Bar className="h-1.5 w-14" />
        <span className="ms-auto h-4 w-16 rounded-full border border-line bg-card/60" />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.35fr_0.65fr] gap-2.5">
        <div className="flex flex-col gap-2">
          {[0, 1].map((course) => (
            <div
              key={course}
              className="flex flex-1 items-center gap-2 rounded-button border border-line bg-card/40 p-2"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-gate-violet/15 text-quantum-cyan">
                <GraduationCap className="size-4" />
              </span>
              <div className="flex-1 space-y-1">
                <Bar className="h-1.5 w-3/4" />
                <Bar className="h-1 w-1/2" />
                <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-line">
                  <span
                    className={cn(
                      'block h-full rounded-full bg-quantum-cyan/60',
                      course === 0 ? 'w-2/3' : 'w-1/3',
                    )}
                  />
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-center gap-1.5 rounded-button border border-line bg-quantum-cyan/10 p-2">
          <span className="relative flex size-12 items-center justify-center rounded-full border-2 border-quantum-cyan/30 text-quantum-cyan">
            <span className="absolute inset-1 rounded-full border border-line" />
            <GraduationCap className="size-4" />
          </span>
          <Bar className="h-1.5 w-10" />
          <Bar className="h-1 w-7" />
          <span className="mt-1 h-4 w-12 rounded-full bg-gate-violet/60" />
        </div>
      </div>
    </div>
  )
}

function BusinessBody() {
  const bars = [38, 58, 44, 72, 54, 86, 66]

  return (
    <div className="grid h-full grid-cols-[0.5fr_1.5fr] gap-2.5 p-3">
      <div className="flex flex-col gap-2 rounded-button border border-line bg-card/40 p-2">
        <span className="flex size-6 items-center justify-center rounded-md bg-gate-violet/15 text-quantum-cyan">
          <LayoutDashboard className="size-3.5" />
        </span>
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-1 py-0.5',
              item === 0 && 'bg-quantum-cyan/10',
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                item === 0 ? 'bg-quantum-cyan' : 'bg-line-strong',
              )}
            />
            <Bar className="h-1 w-full" />
          </div>
        ))}
        <span className="mt-auto block h-1 w-full rounded-full bg-line" />
      </div>

      <div className="flex min-h-0 flex-col gap-2">
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((card) => (
            <div
              key={card}
              className="space-y-1 rounded-lg border border-line bg-card/40 p-1.5"
            >
              <Bar className="h-1 w-2/3" />
              <Bar className="h-2 w-1/2 bg-foreground/20" />
            </div>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 items-end gap-1 rounded-button border border-line bg-card/40 p-2">
          {bars.map((height, index) => (
            <span
              key={index}
              className="flex-1 rounded-t-sm bg-quantum-cyan/40"
              style={{ height: `${height}%` }}
            />
          ))}
        </div>

        <div className="space-y-1">
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-quantum-cyan/60" />
              <Bar className="h-1 w-full" />
              <Bar className="h-1 w-1/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WireframeBody({ template }: { template: IdeaTemplateId }) {
  switch (template) {
    case 'restaurant':
      return <RestaurantBody />
    case 'store':
      return <StoreBody />
    case 'clinic':
      return <ClinicBody />
    case 'portfolio':
      return <PortfolioBody />
    case 'education':
      return <EducationBody />
    case 'business':
      return <BusinessBody />
  }
}

interface TemplateWireframeProps {
  template: IdeaTemplateId
  label: string
}

export function TemplateWireframe({
  template,
  label,
}: TemplateWireframeProps) {
  return (
    <div role="img" aria-label={label}>
      <Frame>
        <WireframeBody template={template} />
      </Frame>
    </div>
  )
}
