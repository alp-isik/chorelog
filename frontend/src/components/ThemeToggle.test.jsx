import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { blockSiteData } from '../test/helpers'
import ThemeToggle from './ThemeToggle'

// index.html has these meta tags. Before the app starts, it sets data-theme and
// gives both tags the color of that mode.
beforeEach(() => {
  document.head.innerHTML = `
    <meta name="theme-color" content="#fff8ed" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#fff8ed" media="(prefers-color-scheme: dark)" />`
  document.documentElement.dataset.theme = 'light'
})

// The color of the browser bar, on a phone set to light and on one set to dark.
function themeColors() {
  const tags = document.querySelectorAll('meta[name="theme-color"]')
  return [...tags].map((tag) => tag.content)
}

describe('theme toggle', () => {
  it('switches to dark, keeps the choice and colors the browser bar', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('chorelog.theme')).toBe('dark')
    expect(themeColors()).toEqual(['#1d1b36', '#1d1b36'])
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('still switches when the browser blocks site data', async () => {
    blockSiteData()
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(themeColors()).toEqual(['#1d1b36', '#1d1b36'])
  })

  it('switches back to light', async () => {
    document.documentElement.dataset.theme = 'dark'
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('chorelog.theme')).toBe('light')
    expect(themeColors()).toEqual(['#fff8ed', '#fff8ed'])
  })
})
