import {
  Building2,
  CalendarCheck,
  CalendarDays,
  Camera,
  Check,
  Clock,
  Gamepad2,
  Ghost,
  GraduationCap,
  Heart,
  MapPin,
  MessageCircleQuestion,
  Play,
  Rocket,
  ShoppingBag,
  Star,
  Stethoscope,
  Trophy,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'

import type { IdeaCategoryId } from '@/lib/idea-templates'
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
        <span className="size-1.5 rounded-full bg-cyan/70" />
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
          <span className="flex size-5 items-center justify-center rounded-full bg-gate-violet/15 text-cyan">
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
          <span className="h-1.5 w-12 rounded-full bg-cyan/60" />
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
          <span className="relative flex size-10 items-center justify-center rounded-full border border-line bg-background text-cyan">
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
              <Bar className="h-1 w-2/3 bg-cyan/45" />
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
        <span className="flex size-5 items-center justify-center rounded-md bg-cyan/20 text-cyan">
          <ShoppingBag className="size-3" />
        </span>
        <Bar className="h-1.5 w-10" />
        <span className="ms-auto h-4 w-20 rounded-full border border-line bg-card/60" />
        <span className="relative flex size-5 items-center justify-center rounded-full bg-card">
          <ShoppingBag className="size-3 text-muted-foreground" />
          <span className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-cyan" />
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
                  item < 2 && 'border-cyan/60 bg-cyan/60',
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
                  item % 2 === 0 ? 'bg-gate-violet/15' : 'bg-cyan/10',
                )}
              />
              <Bar className="h-1 w-full" />
              <Bar className="h-1 w-1/2 bg-cyan/40" />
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
        <span className="flex size-5 items-center justify-center rounded-md bg-cyan/20 text-cyan">
          <Stethoscope className="size-3" />
        </span>
        <Bar className="h-1.5 w-14" />
        <span className="ms-auto flex h-4 items-center gap-1 rounded-full bg-cyan/25 px-2">
          <CalendarDays className="size-2.5 text-cyan" />
          <Bar className="h-1 w-6 bg-cyan/60" />
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[0.95fr_1.05fr] gap-2.5">
        <div className="flex flex-col gap-2 rounded-button border border-line bg-card/40 p-2">
          <div className="flex items-center justify-between">
            <Bar className="h-1.5 w-10" />
            <CalendarDays className="size-3 text-cyan" />
          </div>
          <div className="grid grid-cols-7 gap-1">
            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
              <div
                key={day}
                className={cn(
                  'flex h-7 flex-col items-center justify-center gap-0.5 rounded-md border',
                  day === 3
                    ? 'border-cyan/60 bg-cyan/15'
                    : 'border-line/70 bg-card/40',
                )}
              >
                <Bar className="h-0.5 w-2" />
                <Bar className="h-1 w-2.5" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2].map((slot) => (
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

        <div className="flex min-h-0 flex-col gap-1.5">
          {[0, 1, 2].map((appointment) => (
            <div
              key={appointment}
              className="flex min-h-0 flex-1 items-center gap-2 rounded-button border border-line bg-card/40 px-2 py-1.5"
            >
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full',
                  appointment === 0
                    ? 'bg-cyan/15 text-cyan'
                    : 'bg-gate-violet/15 text-gate-violet',
                )}
              >
                <Stethoscope className="size-3" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <Bar className="h-1.5 w-4/5 bg-foreground/20" />
                <Bar className="h-1 w-1/2" />
              </div>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cn(
                    'flex h-3.5 w-10 items-center justify-center rounded-full',
                    appointment === 1 ? 'bg-gate-violet/25' : 'bg-cyan/20',
                  )}
                >
                  <Clock className="size-2 text-cyan" />
                </span>
                <Bar className="h-1 w-6 bg-cyan/40" />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function CorporateBody() {
  const skyline = [48, 70, 56, 86, 64]

  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="flex size-5 items-center justify-center rounded-md bg-gate-violet/15 text-cyan">
            <Building2 className="size-3" />
          </span>
          <Bar className="h-1.5 w-12" />
        </div>
        <div className="flex items-center gap-1.5">
          <Bar className="h-1.5 w-5" />
          <Bar className="h-1.5 w-5" />
          <Bar className="h-1.5 w-5" />
          <span className="h-4 w-10 rounded-full bg-gate-violet/60" />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_0.85fr] gap-2.5">
        <div className="flex flex-col justify-center gap-1.5 rounded-button border border-line bg-card/40 p-2.5">
          <span className="h-1.5 w-12 rounded-full bg-cyan/60" />
          <Bar className="h-2.5 w-4/5 bg-foreground/25" />
          <Bar className="h-2.5 w-3/5 bg-foreground/20" />
          <Bar className="h-1.5 w-full" />
          <Bar className="h-1.5 w-5/6" />
          <div className="mt-1 flex gap-1.5">
            <span className="h-4 w-14 rounded-full bg-gate-violet/70" />
            <span className="h-4 w-11 rounded-full border border-line" />
          </div>
        </div>

        <div className="relative flex items-center justify-center overflow-hidden rounded-button bg-gate-violet/10">
          <span className="absolute end-2 top-2 flex size-6 items-center justify-center rounded-full border border-line bg-background/80 text-cyan">
            <Building2 className="size-3" />
          </span>
          <span className="absolute inset-x-4 bottom-3 h-px bg-line-strong/70" />
          <div className="flex h-3/5 w-3/4 items-end gap-1.5 px-1 pb-3">
            {skyline.map((height, index) => (
              <span
                key={index}
                className={cn(
                  'flex-1 rounded-t-md border border-line/80',
                  index === 3
                    ? 'bg-gate-violet/25'
                    : index % 2 === 0
                      ? 'bg-card/80'
                      : 'bg-cyan/15',
                )}
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function BookingBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center gap-1.5">
        <span className="flex size-5 items-center justify-center rounded-md bg-cyan/20 text-cyan">
          <CalendarCheck className="size-3" />
        </span>
        <Bar className="h-1.5 w-14" />
        <span className="ms-auto h-4 w-16 rounded-full border border-line bg-card/60" />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.3fr_0.7fr] gap-2.5">
        <div className="flex min-h-0 flex-col gap-2 rounded-button border border-line bg-card/40 p-2">
          <div className="grid grid-cols-5 gap-1">
            {[0, 1, 2, 3, 4].map((day) => (
              <span
                key={day}
                className={cn(
                  'flex h-8 flex-col items-center justify-center gap-0.5 rounded-md border',
                  day === 1
                    ? 'border-cyan/60 bg-cyan/15'
                    : 'border-line/70 bg-card/40',
                )}
              >
                <Bar className="h-0.5 w-2.5" />
                <Bar className="h-1 w-3" />
              </span>
            ))}
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5">
            {[0, 1, 2, 3, 4, 5].map((slot) => (
              <span
                key={slot}
                className={cn(
                  'flex items-center justify-center rounded-md border',
                  slot === 2
                    ? 'border-gate-violet/60 bg-gate-violet/20'
                    : 'border-line/70 bg-card/30',
                )}
              >
                <Bar
                  className={cn(
                    'h-1 w-5',
                    slot === 2 ? 'bg-cyan/60' : undefined,
                  )}
                />
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-1.5 rounded-button border border-line bg-cyan/10 p-2 text-center">
          <span className="flex size-8 items-center justify-center rounded-full border border-line bg-background text-cyan">
            <CalendarCheck className="size-4" />
          </span>
          <Bar className="h-1.5 w-10" />
          <Bar className="h-1 w-7" />
          <span className="mt-0.5 flex h-4 w-14 items-center justify-center gap-1 rounded-full bg-gate-violet/60 text-background">
            <Check className="size-2.5" />
          </span>
        </div>
      </div>
    </div>
  )
}

function RealEstateBody() {
  return (
    <div className="flex h-full flex-col gap-2.5 p-3">
      <div className="flex items-center gap-1.5">
        <span className="flex size-5 items-center justify-center rounded-md bg-cyan/20 text-cyan">
          <Building2 className="size-3" />
        </span>
        <span className="flex h-4 flex-1 items-center gap-1.5 rounded-full border border-line bg-card/60 px-2">
          <Bar className="h-1 w-12" />
        </span>
        <span className="flex size-5 items-center justify-center rounded-full border border-line bg-card/60">
          <MapPin className="size-2.5 text-cyan" />
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.4fr_0.6fr] gap-2.5">
        <div className="grid min-h-0 grid-cols-2 grid-rows-2 gap-2">
          {[0, 1, 2, 3].map((listing) => (
            <div
              key={listing}
              className="flex min-h-0 flex-col gap-1 rounded-lg border border-line bg-card/40 p-1.5"
            >
              <span
                className={cn(
                  'relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md',
                  listing % 2 === 0 ? 'bg-gate-violet/15' : 'bg-cyan/10',
                )}
              >
                <Building2 className="size-4 text-cyan/70" />
                <span className="absolute end-1 top-1 h-2.5 w-7 rounded-full bg-background/70" />
              </span>
              <Bar className="h-1.5 w-4/5 bg-foreground/20" />
              <span className="flex items-center gap-1">
                <MapPin className="size-2 text-cyan" />
                <Bar className="h-1 w-1/2" />
              </span>
            </div>
          ))}
        </div>

        <div className="relative flex items-center justify-center overflow-hidden rounded-button border border-line bg-card/40 p-2">
          <span className="absolute inset-x-0 top-1/3 h-px bg-line/70" />
          <span className="absolute inset-x-0 top-2/3 h-px bg-line/70" />
          <span className="absolute inset-y-0 start-1/3 w-px bg-line/70" />
          <span className="absolute inset-y-0 start-2/3 w-px bg-line/70" />
          <span className="relative flex size-8 items-center justify-center rounded-full border border-cyan/50 bg-background text-cyan shadow-sm">
            <MapPin className="size-4" />
          </span>
          <span className="absolute inset-x-2 bottom-2 h-3.5 rounded-full bg-background/80" />
        </div>
      </div>
    </div>
  )
}

function GamesBody() {
  const gameCards = [
    { Icon: Rocket, tone: 'bg-gate-violet/20 text-cyan' },
    { Icon: Ghost, tone: 'bg-cyan/15 text-gate-violet' },
    { Icon: Zap, tone: 'bg-gate-violet/15 text-cyan' },
  ]
  const scores = ['980', '740', '520']

  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <span className="flex size-5 items-center justify-center rounded-md bg-gate-violet/20 text-cyan">
          <Gamepad2 className="size-3" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <Bar className="h-1.5 w-16 bg-foreground/25" />
          <Bar className="h-1 w-10" />
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-line bg-card/70 px-2 py-1">
          <Trophy aria-hidden="true" className="size-3 text-cyan" />
          <span className="font-mono text-[10px] font-bold leading-none text-foreground">
            1,280
          </span>
        </div>
        <div className="flex items-center gap-0.5 text-gate-violet">
          {[0, 1, 2].map((heart) => (
            <Heart
              key={heart}
              aria-hidden="true"
              className={cn(
                'size-2.5',
                heart === 2 ? 'text-line-strong' : 'fill-current',
              )}
            />
          ))}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.35fr_0.65fr] gap-2.5">
        <div className="relative flex min-h-0 flex-col justify-between overflow-hidden rounded-button border border-line bg-gradient-to-br from-gate-violet/20 via-card/60 to-cyan/15 p-2.5">
          <span className="pointer-events-none absolute -end-4 -top-5 size-20 rounded-full border border-line-strong/50" />
          <span className="pointer-events-none absolute -end-1 -top-2 size-12 rounded-full border border-line/70" />
          <div className="relative flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="flex size-5 items-center justify-center rounded-full bg-background/80 text-cyan">
                <Play className="size-2.5 fill-current" />
              </span>
              <Bar className="h-1 w-12 bg-foreground/20" />
            </span>
            <span className="flex items-center gap-1">
              <Star className="size-2.5 fill-current text-cyan" />
              <Star className="size-2.5 fill-current text-cyan" />
              <Star className="size-2.5 fill-current text-line-strong" />
            </span>
          </div>

          <div className="relative grid min-h-0 flex-1 grid-cols-3 gap-1.5 pt-1.5">
            {gameCards.map(({ Icon, tone }, index) => (
              <div
                key={index}
                className="flex min-h-0 flex-col items-center justify-center gap-1 rounded-lg border border-line bg-card/75 p-1.5 shadow-sm"
              >
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-lg',
                    tone,
                  )}
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                </span>
                <Bar className="h-1 w-4/5" />
                <Bar className="h-1 w-1/2 bg-cyan/45" />
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-h-0 flex-col gap-1.5 rounded-button border border-line bg-card/50 p-2">
          <div className="flex items-center gap-1.5">
            <Trophy aria-hidden="true" className="size-3 text-cyan" />
            <Bar className="h-1.5 w-10 bg-foreground/20" />
          </div>
          <div className="rounded-lg border border-cyan/30 bg-cyan/10 px-2 py-1 text-center">
            <span className="block font-mono text-sm font-bold leading-none text-foreground">
              2,450
            </span>
            <span className="mx-auto mt-1 block h-1 w-8 rounded-full bg-cyan/40" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-1">
            {scores.map((score, rank) => (
              <div
                key={score}
                className="flex items-center gap-1.5 rounded-md border border-line/70 bg-card/60 px-1.5 py-0.5"
              >
                <span
                  className={cn(
                    'flex size-3.5 shrink-0 items-center justify-center rounded-full font-mono text-[7px] font-bold leading-none',
                    rank === 0
                      ? 'bg-cyan text-background'
                      : 'bg-line text-muted-foreground',
                  )}
                >
                  {rank + 1}
                </span>
                <span className="size-2.5 shrink-0 rounded-full bg-gate-violet/25" />
                <Bar className="h-1 min-w-0 flex-1" />
                <span className="font-mono text-[8px] font-semibold leading-none text-muted-foreground">
                  {score}
                </span>
              </div>
            ))}
          </div>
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
            <span className="flex size-8 items-center justify-center rounded-full border border-line bg-background text-cyan">
              <Camera className="size-3.5" />
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <span className="rounded-lg bg-cyan/10" />
            <span className="rounded-lg bg-gate-violet/15" />
          </div>
        </div>

        <div className="flex flex-col justify-center gap-1.5 rounded-button border border-line bg-card/40 p-3">
          <span className="h-1.5 w-10 rounded-full bg-cyan/60" />
          <Bar className="h-2.5 w-4/5 bg-foreground/25" />
          <Bar className="h-2.5 w-3/5 bg-foreground/20" />
          <Bar className="h-1 w-full" />
          <Bar className="h-1 w-5/6" />
          <Bar className="h-1 w-3/4" />
          <div className="mt-1 flex gap-1">
            <span className="h-3 w-8 rounded-full bg-gate-violet/40" />
            <span className="h-3 w-7 rounded-full bg-cyan/30" />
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
        <span className="flex size-5 items-center justify-center rounded-md bg-gate-violet/15 text-cyan">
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
              <span className="flex size-8 items-center justify-center rounded-lg bg-gate-violet/15 text-cyan">
                <GraduationCap className="size-4" />
              </span>
              <div className="flex-1 space-y-1">
                <Bar className="h-1.5 w-3/4" />
                <Bar className="h-1 w-1/2" />
                <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-line">
                  <span
                    className={cn(
                      'block h-full rounded-full bg-cyan/60',
                      course === 0 ? 'w-2/3' : 'w-1/3',
                    )}
                  />
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-center gap-1.5 rounded-button border border-line bg-cyan/10 p-2">
          <span className="relative flex size-12 items-center justify-center rounded-full border-2 border-cyan/30 text-cyan">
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

function ClarifyBody() {
  return (
    <div className="flex h-full items-center gap-2.5 p-3">
      <div className="flex h-full w-[28%] flex-col items-center justify-center gap-1.5 rounded-button border border-line bg-gate-violet/10 p-2 text-center">
        <span className="flex size-9 items-center justify-center rounded-full border border-line bg-background text-cyan">
          <MessageCircleQuestion aria-hidden="true" className="size-4" />
        </span>
        <Bar className="h-1.5 w-12" />
        <Bar className="h-1 w-8 bg-cyan/40" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-2">
        {[0, 1, 2].map((question) => (
          <div
            key={question}
            className="flex min-h-0 flex-col gap-1.5 rounded-button border border-line bg-card/40 p-2"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-cyan/15 font-mono text-[9px] font-semibold text-cyan">
              {question + 1}
            </span>
            <Bar className="h-1.5 w-4/5 bg-foreground/20" />
            <Bar className="h-1 w-full" />
            <Bar className="h-1 w-2/3" />
            <span className="mt-auto block h-3.5 w-full rounded-md border border-line bg-background/60" />
          </div>
        ))}
      </div>
    </div>
  )
}

function WireframeBody({ category }: { category: IdeaCategoryId }) {
  switch (category) {
    case 'restaurant':
      return <RestaurantBody />
    case 'store':
      return <StoreBody />
    case 'clinic':
      return <ClinicBody />
    case 'corporate':
      return <CorporateBody />
    case 'education':
      return <EducationBody />
    case 'booking':
      return <BookingBody />
    case 'real-estate':
      return <RealEstateBody />
    case 'games':
      return <GamesBody />
    case 'portfolio':
      return <PortfolioBody />
    case 'other':
      return <ClarifyBody />
  }
}

interface TemplateWireframeProps {
  category: IdeaCategoryId
  label: string
}

export function TemplateWireframe({
  category,
  label,
}: TemplateWireframeProps) {
  return (
    <div role="img" aria-label={label}>
      <Frame>
        <WireframeBody category={category} />
      </Frame>
    </div>
  )
}
