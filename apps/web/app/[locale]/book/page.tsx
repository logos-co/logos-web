import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'
import type { BookCopySection } from '@repo/content/schemas'

import { JsonLd } from '@/components/seo/json-ld'
import { ROUTES } from '@/constants/routes'
import { createPageMetadata } from '@/lib/page-metadata'
import { createSectionFinder } from '@/lib/page-sections'
import { createBookJsonLd } from '@/lib/page-structured-data'

import { BOOK_AUTHORS } from './_sections/authors'
import { BookPage } from './_sections/book-page'

const ROUTE = ROUTES.book

const findSection = createSectionFinder('book')

export const generateMetadata = createPageMetadata(ROUTE)

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`BookPage received non-active locale "${locale}"`)
  }

  const page = await getPageCopy(ROUTE, locale)

  const bookCopy = findSection<BookCopySection>(
    page.sections,
    'bookCopy',
    'book.copy'
  )

  return (
    <>
      <JsonLd
        data={createBookJsonLd({
          path: ROUTE,
          name: bookCopy.heading,
          description: page.description,
          authors: BOOK_AUTHORS.map((author) => author.name),
        })}
      />
      <BookPage data={bookCopy} />
    </>
  )
}
