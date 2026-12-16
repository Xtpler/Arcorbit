import { useTranslation } from 'react-i18next'

const technologies = [
  'React',
  'Next.js',
  'TypeScript',
  'Node.js',
  'Supabase',
  'PostgreSQL',
  'Flutter',
  'Figma',
  'Tailwind CSS',
  'Framer Motion',
] as const

export function TechnologyMarquee() {
  const { t } = useTranslation()

  return (
    <div
      role="group"
      aria-label={t('home.technologyMarqueeLabel')}
      className="technology-marquee-viewport relative mx-auto mt-12 max-w-5xl overflow-hidden border-y border-line py-4 sm:mt-16"
    >
      <ul aria-hidden="true" className="technology-marquee-track flex w-max items-center gap-8">
        {[...technologies, ...technologies].map((technology, index) => (
          <li
            key={`${technology}-${index}`}
            className="flex items-center gap-8 whitespace-nowrap text-sm font-medium tracking-wide text-muted-foreground sm:text-base"
          >
            <span>{technology}</span>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-gate-violet/75" />
          </li>
        ))}
      </ul>
      <ul className="sr-only">
        {technologies.map((technology) => <li key={technology}>{technology}</li>)}
      </ul>
    </div>
  )
}
