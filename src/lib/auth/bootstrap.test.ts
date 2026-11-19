import { describe, expect, it, vi, beforeEach } from 'vitest'

import {
  AdministratorAlreadyConfiguredError,
  claimAdministrator,
  hasAdministrator,
  normalizeAdministratorInput,
} from './bootstrap'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      count: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

const { prisma } = await import('@/lib/prisma')
const countMock = vi.mocked(prisma.user.count)
const findFirstMock = vi.mocked(prisma.user.findFirst)
const updateMock = vi.mocked(prisma.user.update)
const createMock = vi.mocked(prisma.user.create)

beforeEach(() => {
  vi.mocked(prisma.$transaction).mockImplementation((async (callback: never) => {
    return (callback as unknown as (client: unknown) => unknown)(prisma)
  }) as never)
  countMock.mockReset()
  findFirstMock.mockReset()
  updateMock.mockReset()
  createMock.mockReset()
})

describe('administrator bootstrap', () => {
  it('reports whether an administrator already exists', async () => {
    countMock.mockResolvedValue(0)
    await expect(hasAdministrator()).resolves.toBe(false)
    countMock.mockResolvedValue(1)
    await expect(hasAdministrator()).resolves.toBe(true)
  })

  it('normalizes the first administrator credentials', () => {
    expect(normalizeAdministratorInput({ username: ' Owner ', password: 'a-long-enough-password' })).toEqual({
      username: 'owner',
      password: 'a-long-enough-password',
    })
  })

  it('rejects credentials that cannot become an administrator account', () => {
    expect(() => normalizeAdministratorInput({ username: '   ', password: 'a-long-enough-password' })).toThrow()
    expect(() => normalizeAdministratorInput({ username: 'owner', password: 'too-short' })).toThrow()
  })

  it('adopts the single existing account instead of leaving history behind', async () => {
    countMock.mockResolvedValueOnce(0).mockResolvedValueOnce(1)
    findFirstMock.mockResolvedValue({ id: 'legacy-owner' } as never)
    updateMock.mockResolvedValue({ id: 'legacy-owner', username: 'owner' } as never)

    await expect(claimAdministrator({ username: 'Owner', password: 'a-long-enough-password' }))
      .resolves.toEqual({ id: 'legacy-owner', username: 'owner' })

    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'legacy-owner' },
      data: expect.objectContaining({ username: 'owner', role: 'admin', status: 'active' }),
    }))
    expect(createMock).not.toHaveBeenCalled()
  })

  it('creates an administrator when the database holds no accounts', async () => {
    countMock.mockResolvedValueOnce(0).mockResolvedValueOnce(0)
    createMock.mockResolvedValue({ id: 'fresh-admin', username: 'owner' } as never)

    await expect(claimAdministrator({ username: 'owner', password: 'a-long-enough-password' }))
      .resolves.toEqual({ id: 'fresh-admin', username: 'owner' })
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('refuses a second claim so the first credentials stay authoritative', async () => {
    countMock.mockResolvedValue(1)

    await expect(claimAdministrator({ username: 'intruder', password: 'a-long-enough-password' }))
      .rejects.toBeInstanceOf(AdministratorAlreadyConfiguredError)
    expect(updateMock).not.toHaveBeenCalled()
    expect(createMock).not.toHaveBeenCalled()
  })
})
