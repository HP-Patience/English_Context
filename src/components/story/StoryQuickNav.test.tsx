/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StoryQuickNav } from './StoryQuickNav'

function fabItemOrder(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.story-fab__item')).map(
    (item) => item.getAttribute('aria-label') ?? '',
  )
}

beforeEach(() => {
  window.scrollTo = vi.fn()
})

afterEach(cleanup)

describe('StoryQuickNav', () => {
  it('starts collapsed and toggles the ejecting action button without switching the step', async () => {
    const onSelect = vi.fn()
    const { container } = render(<StoryQuickNav currentStep={2} onSelect={onSelect} />)
    const trigger = screen.getByRole('button', { name: '展开或收起快捷导航' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAttribute('title', '步骤 / 章节导航')
    expect(container.querySelector('.story-fab')).not.toHaveClass('story-fab--open')

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(container.querySelector('.story-fab')).toHaveClass('story-fab--open')
    expect(screen.getByLabelText('回到顶部')).toHaveAttribute('tabindex', '0')

    await userEvent.keyboard('{Escape}')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByLabelText('回到顶部')).toHaveAttribute('tabindex', '-1')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('ejects six items clockwise from the top even while closed in the DOM', () => {
    const { container } = render(<StoryQuickNav currentStep={1} onSelect={vi.fn()} nextLessonId="lesson-2" />)
    expect(fabItemOrder(container)).toEqual(['回到顶部', '下一章', '下一步', '课程列表', '上一步', '上一章'])
    expect(screen.getByLabelText('故事快捷导航')).toHaveAttribute('aria-hidden', 'true')
  })

  it('keeps icon-only controls and disables the first boundaries', () => {
    const onSelect = vi.fn()
    render(<StoryQuickNav currentStep={1} onSelect={onSelect} previousLessonId={null} nextLessonId="lesson-2" />)
    fireEvent.click(screen.getByLabelText('展开或收起快捷导航'))
    const nav = screen.getByRole('navigation', { name: '故事快捷导航' })
    expect(within(nav).getByRole('button', { name: '上一步' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '上一步' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '上一章' })).toBeDisabled()
    expect(screen.getByRole('link', { name: '下一章' })).toHaveAttribute('href', '/story/lesson-2')
    expect(screen.getByRole('link', { name: '课程列表' })).toHaveAttribute('href', '/story')
    const nextStep = screen.getByRole('button', { name: '下一步' })
    expect(nextStep).toHaveTextContent('')
    expect(nextStep.querySelector('svg')).not.toBeNull()
    fireEvent.click(nextStep)
    expect(onSelect).toHaveBeenCalledWith(2)
  })

  it('closes after a step change and scrolls to the top on request', () => {
    const onSelect = vi.fn()
    const { container } = render(<StoryQuickNav currentStep={2} onSelect={onSelect} />)
    fireEvent.click(screen.getByLabelText('展开或收起快捷导航'))
    fireEvent.click(screen.getByRole('button', { name: '下一步' }))
    expect(onSelect).toHaveBeenCalledWith(3)
    expect(container.querySelector('.story-fab')).not.toHaveClass('story-fab--open')

    fireEvent.click(screen.getByLabelText('展开或收起快捷导航'))
    fireEvent.click(screen.getByRole('button', { name: '回到顶部' }))
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it('closes when clicking outside of the button', () => {
    const { container } = render(<StoryQuickNav currentStep={2} onSelect={vi.fn()} />)
    fireEvent.click(screen.getByLabelText('展开或收起快捷导航'))
    expect(container.querySelector('.story-fab')).toHaveClass('story-fab--open')
    fireEvent.mouseDown(document.body)
    expect(container.querySelector('.story-fab')).not.toHaveClass('story-fab--open')
  })

  it('disables last boundaries while allowing the previous step and chapter', () => {
    const onSelect = vi.fn()
    render(<StoryQuickNav currentStep={3} onSelect={onSelect} previousLessonId="lesson/1" nextLessonId={null} />)
    fireEvent.click(screen.getByLabelText('展开或收起快捷导航'))
    expect(screen.getByRole('button', { name: '下一步' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '下一章' })).toBeDisabled()
    expect(screen.getByRole('link', { name: '上一章' })).toHaveAttribute('href', '/story/lesson%2F1')
    fireEvent.click(screen.getByRole('button', { name: '上一步' }))
    expect(onSelect).toHaveBeenCalledWith(2)
  })
})
