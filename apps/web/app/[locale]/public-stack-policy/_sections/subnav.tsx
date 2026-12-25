'use client'

import { useEffect, useRef, useState } from 'react'
import type {
  PublicStackPolicyCopySection,
  PublicStackPolicySectionId,
} from '@repo/content/schemas'

type SubnavCopy = PublicStackPolicyCopySection['subnav']

function findActiveSection(
  ids: PublicStackPolicySectionId[],
  offset: number
): PublicStackPolicySectionId {
  return ids.reduce((active, id) => {
    const section = document.getElementById(id)
    if (!section) return active
    return section.getBoundingClientRect().top <= offset ? id : active
  }, ids[0])
}

export function Subnav({ copy }: { copy: SubnavCopy }) {
  const ids = copy.items.map((item) => item.id)
  const [activeId, setActiveId] = useState(ids[0])
  const navRef = useRef<HTMLElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const idsKey = ids.join('|')

  useEffect(() => {
    const sectionIds = idsKey.split('|') as PublicStackPolicySectionId[]
    let frame = 0
    const sync = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const navBottom = navRef.current?.getBoundingClientRect().bottom ?? 0
        setActiveId(findActiveSection(sectionIds, navBottom + 1))
      })
    }
    sync()
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
    }
  }, [idsKey])

  useEffect(() => {
    const tabs = tabsRef.current
    const tab = tabs?.querySelector<HTMLElement>(`[data-section="${activeId}"]`)
    if (!tabs || !tab || tabs.scrollWidth <= tabs.clientWidth) return
    tabs.scrollTo({
      left: tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2,
      behavior: 'smooth',
    })
  }, [activeId])

  return (
    <nav ref={navRef} aria-label={copy.label} className="psp-subnav">
      <div ref={tabsRef} className="psp-subnav-tabs">
        {copy.items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            data-section={item.id}
            aria-current={item.id === activeId ? 'location' : undefined}
            className="psp-subnav-tab cursor-pointer"
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  )
}
