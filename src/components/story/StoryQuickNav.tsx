'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import type { FirstPassView } from './StoryFirstPassPanel'

type StoryQuickNavProps = {
  currentStep: FirstPassView
  onSelect: (step: FirstPassView) => void
  previousLessonId?: string | null
  nextLessonId?: string | null
}

const itemClass = 'story-fab__item'
const hiddenTabIndex = -1

// Iconify: lucide/arrow-left, arrow-right, arrow-up and list (ISC), bundled SVGs for offline/HTTP use.
function Arrow({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={direction === 'left' ? 'm12 19l-7-7l7-7m7 7H5' : 'M5 12h14m-7-7l7 7l-7 7'} />
    </svg>
  )
}

function ArrowUp() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m5 12 7-7 7 7M12 19V5" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13" />
    </svg>
  )
}

export function StoryQuickNav({ currentStep, onSelect, previousLessonId, nextLessonId }: StoryQuickNavProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const itemTabIndex = open ? 0 : hiddenTabIndex

  function selectStep(step: FirstPassView) {
    onSelect(step)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={open ? 'story-fab story-fab--open' : 'story-fab'}>
      <button
        type="button"
        aria-label="展开或收起快捷导航"
        aria-expanded={open}
        aria-controls="story-quick-nav-items"
        title="步骤 / 章节导航"
        onClick={() => setOpen((current) => !current)}
        className="story-fab__main"
      >
        <span aria-hidden="true" className="story-fab__plus" />
      </button>
      <nav id="story-quick-nav-items" aria-label="故事快捷导航" aria-hidden={!open} className="story-fab__items">
        <button
          type="button"
          aria-label="回到顶部"
          tabIndex={itemTabIndex}
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' })
            setOpen(false)
          }}
          className={itemClass}
        >
          <ArrowUp />
        </button>
        {nextLessonId
          ? <Link aria-label="下一章" href={`/story/${encodeURIComponent(nextLessonId)}`} tabIndex={itemTabIndex} onClick={() => setOpen(false)} className={itemClass}><Arrow direction="right" /></Link>
          : <button type="button" aria-label="下一章" disabled tabIndex={itemTabIndex} className={itemClass}><Arrow direction="right" /></button>}
        <button type="button" aria-label="下一步" disabled={currentStep === 3} tabIndex={itemTabIndex} onClick={() => selectStep((currentStep + 1) as FirstPassView)} className={itemClass}><Arrow direction="right" /></button>
        <Link aria-label="课程列表" href="/story" tabIndex={itemTabIndex} onClick={() => setOpen(false)} className={itemClass}><ListIcon /></Link>
        <button type="button" aria-label="上一步" disabled={currentStep === 1} tabIndex={itemTabIndex} onClick={() => selectStep((currentStep - 1) as FirstPassView)} className={itemClass}><Arrow direction="left" /></button>
        {previousLessonId
          ? <Link aria-label="上一章" href={`/story/${encodeURIComponent(previousLessonId)}`} tabIndex={itemTabIndex} onClick={() => setOpen(false)} className={itemClass}><Arrow direction="left" /></Link>
          : <button type="button" aria-label="上一章" disabled tabIndex={itemTabIndex} className={itemClass}><Arrow direction="left" /></button>}
      </nav>
    </div>
  )
}
