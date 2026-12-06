import Link from 'next/link'
import { ArrowRightIcon } from 'lucide-react'

import { hasText } from '@/lib/text'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export interface StatCard {
  label: string
  value: string
  href: string
  /** Shown as a badge when the number asks for someone to act. */
  flag?: string
  footer: string
  detail: string
}

export function SectionCards({ cards }: { cards: StatCard[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      {cards.map((card) => (
        <Link key={card.label} href={card.href} className="group/stat">
          <Card className="@container/card h-full bg-linear-to-t from-primary/5 to-card shadow-xs transition-colors group-hover/stat:ring-primary/40">
            <CardHeader>
              <CardDescription className="font-mono lowercase">{card.label}</CardDescription>
              <CardTitle className="font-mono text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {card.value}
              </CardTitle>
              {hasText(card.flag) && (
                <CardAction>
                  <Badge
                    variant="outline"
                    className="border-primary/50 font-mono text-primary lowercase"
                  >
                    {card.flag}
                  </Badge>
                </CardAction>
              )}
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex items-center gap-2 font-medium">
                {card.footer}
                <ArrowRightIcon className="size-4 transition-transform group-hover/stat:translate-x-0.5" />
              </div>
              <div className="text-muted-foreground">{card.detail}</div>
            </CardFooter>
          </Card>
        </Link>
      ))}
    </div>
  )
}
