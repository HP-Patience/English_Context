import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { prisma } from '@/lib/prisma'
import { POST as setup } from './route'
import { hashPassword } from '@/lib/auth/password'
import { clearLoginFailures } from '@/lib/auth/rate-limit'
import { AUTH_SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session'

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

const secret = 'setup-test-secret-that-is-at-least-thirty-two-characters'
const countMock = vi.mocked(prisma.user.count)
const findFirstMock = vi.mocked(prisma.user.findFirst)
const updateMock = vi.mocked(prisma.user.update)
const createMock = vi.mocked(prisma.user.create)

function setupRequest(username: string, password: string) {
  return new NextRequest('http://localhost/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}

describe('administrator setup route', () => {
  beforeEach(() => {
    clearLoginFailures()
    countMock.mockReset()
    findFirstMock.mockReset()
    updateMock.mockReset()
    createMock.mockReset()
    vi.mocked(prisma.$transaction).mockImplementation((async (callback: never) => {
      return (callback as unknown as (client: unknown) => unknown)(prisma)
    }) as never)
    vi.stubEnv('APP_AUTH_SECRET', secret)
    vi.stubEnv('APP_AUTH_SECURE_COOKIE', 'false')
    countMock.mockResolvedValueOnce(0).mockResolvedValueOnce(0)
    createMock.mockResolvedValue({ id: 'fresh-admin', username: 'owner' } as never)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('creates the administrator and signs the first session', async () => {
    const response = await setup(setupRequest('owner', 'a-long-enough-password'))

    expect(response.status).toBe(200)
    const cookie = response.cookies.get(AUTH_SESSION_COOKIE)
    expect(cookie?.httpOnly).toBe(true)
    await expect(verifySessionToken(cookie?.value, secret)).resolves.toBe('fresh-admin')
    const created = createMock.mock.calls[0][0] as { data: { passwordHash: string } }
    expect(created.data.passwordHash).not.toContain('a-long-enough-password')
  })

  it('refuses to overwrite credentials once an administrator exists', async () => {
    countMock.mockReset()
    countMock.mockResolvedValue(1)

    const response = await setup(setupRequest('intruder', 'a-long-enough-password'))

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: '管理员账号已存在，请直接登录' })
    expect(response.cookies.get(AUTH_SESSION_COOKIE)).toBeUndefined()
  })

  it('rejects credentials that are too weak to become the administrator', async () => {
    const response = await setup(setupRequest('owner', 'short'))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: '密码长度必须为 12 到 1024 个字符' })
    expect(createMock).not.toHaveBeenCalled()
  })

  it('fails closed when the signing secret is not configured', async () => {
    vi.stubEnv('APP_AUTH_SECRET', '')

    const response = await setup(setupRequest('owner', 'a-long-enough-password'))
    expect(response.status).toBe(503)
  })
})
