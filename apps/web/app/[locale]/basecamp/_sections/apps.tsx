'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import type { Renewal } from './atoms'
import { Lines, LinkButton } from './atoms'
import {
  BASECAMP_APP_QUERY_PARAM,
  buildAppQueryUrl,
  extractBasecampAppPackage,
  findBasecampAppByPackage,
} from './app-launch'
import { AppLaunchDialog } from './app-launch-dialog'
import { InstallLink } from './install-link'

type AppCard = Renewal['apps']['cards'][number]

export function Apps({ copy }: { copy: Renewal['apps'] }) {
  const [filter, setFilter] = useState(copy.filters[0])
  const [selectedCard, setSelectedCard] = useState<AppCard | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    function syncFromLocation() {
      const appParam = new URLSearchParams(window.location.search).get(
        BASECAMP_APP_QUERY_PARAM
      )
      setSelectedCard(findBasecampAppByPackage(copy.cards, appParam))
    }

    syncFromLocation()
    window.addEventListener('popstate', syncFromLocation)
    return () => window.removeEventListener('popstate', syncFromLocation)
  }, [copy.cards])

  const openCard = useCallback((card: AppCard, trigger: HTMLButtonElement) => {
    triggerRef.current = trigger
    setSelectedCard(card)
    const pkg = extractBasecampAppPackage(card.action.href)
    if (pkg) {
      window.history.replaceState(
        null,
        '',
        buildAppQueryUrl(window.location.href, pkg)
      )
    }
  }, [])

  const closeCard = useCallback((options?: { restoreFocus?: boolean }) => {
    setSelectedCard(null)
    window.history.replaceState(
      null,
      '',
      buildAppQueryUrl(window.location.href, null)
    )
    if (options?.restoreFocus !== false) {
      triggerRef.current?.focus()
    }
    triggerRef.current = null
  }, [])

  const cards =
    filter === copy.filters[0]
      ? copy.cards
      : copy.cards.filter((card) =>
          card.categories.some((category) => category === filter.toLowerCase())
        )
  return (
    <section id="run-apps" className="bc-light bc-apps">
      <div className="bc-section-header">
        <div>
          <h2>
            <Lines lines={copy.title} />
          </h2>
          <p className="bc-apps-description">{copy.description}</p>
        </div>
        <div className="bc-filters">
          {copy.filters.map((item) => {
            const isActive = item === filter
            return (
              <button
                type="button"
                className={`cursor-pointer ${isActive ? 'is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setFilter(item)}
                key={item}
              >
                {item}
              </button>
            )
          })}
        </div>
      </div>
      <div className="bc-app-grid">
        {cards.map((card) => (
          <article className="bc-app-card" key={card.title}>
            <div className="bc-app-art">
              <div className={card.iconBackground === 'dark' ? 'bc-app-icon-dark' : undefined}>
                <Image src={card.icon} alt="" width={64} height={64} />
              </div>
            </div>
            <div className="bc-app-info">
              <h3>{card.title}</h3>
              <p>{card.description}</p>
              <div className="bc-app-actions">
                <button
                  type="button"
                  className="bc-app-action-trigger cursor-pointer"
                  onClick={(event) => openCard(card, event.currentTarget)}
                >
                  {card.action.label}
                </button>
                <a href={card.guide.href} className="cursor-pointer">
                  {card.guide.label}
                </a>
              </div>
            </div>
          </article>
        ))}
        <div className="bc-install-card">
          <div className="bc-install-card-top">
            <small>{copy.installCard.eyebrow}</small>
            <h3>
              <Lines lines={copy.installCard.title} />
            </h3>
          </div>
          <div className="bc-install-card-bottom">
            <p>{copy.installCard.platforms}</p>
            <InstallLink
              cta={copy.installCard.action}
              className="bc-button-orange"
            />
          </div>
        </div>
      </div>
      <div className="bc-community">
        <div className="bc-community-intro">
          <h2>
            <Lines lines={copy.community.title} />
          </h2>
          <p>{copy.community.description}</p>
          <LinkButton
            href={copy.community.action.href}
            className="bc-button-orange"
          >
            {copy.community.action.label}
          </LinkButton>
          <small>{copy.community.disclaimer}</small>
        </div>
        <div className="bc-community-grid">
          {copy.community.cards.map((card) => (
            <div key={card.title}>
              <b>{card.initial}</b>
              <strong>{card.title}</strong>
              <span>{card.description}</span>
            </div>
          ))}
        </div>
      </div>
      <AppLaunchDialog
        card={selectedCard}
        copy={copy.launchDialog}
        onClose={closeCard}
      />
    </section>
  )
}
