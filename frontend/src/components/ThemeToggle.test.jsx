import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

// Stands in for the light or dark setting of the phone: the returned function
// changes it.
function fakeSystemSetting() {
  const setting = new EventTarget()
  setting.matches = false
  vi.stubGlobal('matchMedia', () => setting)
  return (dark) => {
    setting.matches = dark
    act(() => void setting.dispatchEvent(new Event('change')))
  }
}

describe('the setting of the phone', () => {
  it('is followed while the app is open', () => {
    const setDark = fakeSystemSetting()
    render(<ThemeToggle />)

    setDark(true)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(themeColors()).toEqual(['#1d1b36', '#1d1b36'])
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()

    setDark(false)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('chorelog.theme')).toBeNull()
  })

  it('changes nothing after a choice with the toggle', async () => {
    const setDark = fakeSystemSetting()
    document.documentElement.dataset.theme = 'dark'
    render(<ThemeToggle />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Switch to light mode' }))

    setDark(true)

    expect(document.documentElement.dataset.theme).toBe('light')
  })
})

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
