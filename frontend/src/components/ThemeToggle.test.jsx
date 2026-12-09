import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { blockSiteData } from '../test/helpers'
import ThemeToggle from './ThemeToggle'

// index.html has this meta tag and sets data-theme before the app starts.
beforeEach(() => {
  document.head.innerHTML = '<meta name="theme-color" content="#eef2ee" />'
  document.documentElement.dataset.theme = 'light'
})

function themeColor() {
  return document.querySelector('meta[name="theme-color"]').content
}

describe('theme toggle', () => {
  it('switches to dark, keeps the choice and colors the browser bar', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('choresync.theme')).toBe('dark')
    expect(themeColor()).toBe('#1d1b36')
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('still switches when the browser blocks site data', async () => {
    blockSiteData()
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(themeColor()).toBe('#1d1b36')
  })

  it('switches back to light', async () => {
    document.documentElement.dataset.theme = 'dark'
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('choresync.theme')).toBe('light')
    expect(themeColor()).toBe('#eef2ee')
  })
})
