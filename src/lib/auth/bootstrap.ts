import { prisma } from '@/lib/prisma'

import { hashPassword } from './password'

export const ADMIN_USERNAME_MAX_LENGTH = 128
export const ADMIN_PASSWORD_MIN_LENGTH = 12
export const ADMIN_PASSWORD_MAX_LENGTH = 1_024

export type AdministratorInput = {
  username: string
  password: string
}

export type ClaimedAdministrator = {
  id: string
  username: string
}

export class AdministratorAlreadyConfiguredError extends Error {
  readonly status = 409

  constructor() {
    super('管理员账号已存在，请直接登录')
    this.name = 'AdministratorAlreadyConfiguredError'
  }
}

/**
 * True when the database already holds an administrator account.
 * Callers must treat a thrown error as "configured", so that an unreachable
 * database never exposes the first-run account setup form.
 */
export async function hasAdministrator(): Promise<boolean> {
  const count = await prisma.user.count({ where: { role: 'admin' } })
  return count > 0
}

export function normalizeAdministratorInput(input: AdministratorInput): AdministratorInput {
  const username = input.username.trim().toLowerCase()
  const password = input.password
  if (!username || username.length > ADMIN_USERNAME_MAX_LENGTH) throw new Error('用户名格式错误')
  if (password.length < ADMIN_PASSWORD_MIN_LENGTH || password.length > ADMIN_PASSWORD_MAX_LENGTH) {
    throw new Error('密码长度必须为 12 到 1024 个字符')
  }
  return { username, password }
}

/**
 * Creates the first administrator account.
 *
 * A database that predates multi-user accounts holds exactly one user row with
 * every learning record attached to it, so the very first claim adopts that
 * account in place instead of stranding the history. Anything else starts a
 * new account, which keeps an existing learner from being taken over. Once an
 * administrator exists, further claims are refused — that is what makes the
 * account "remembered".
 */
export async function claimAdministrator(input: AdministratorInput): Promise<ClaimedAdministrator> {
  const { username, password } = normalizeAdministratorInput(input)
  const passwordHash = await hashPassword(password)

  return prisma.$transaction(async (tx) => {
    const administratorCount = await tx.user.count({ where: { role: 'admin' } })
    if (administratorCount > 0) throw new AdministratorAlreadyConfiguredError()

    const select = { id: true, username: true } as const
    const userCount = await tx.user.count()
    const legacyAccount = userCount === 1
      ? await tx.user.findFirst({ select: { id: true } })
      : null

    if (legacyAccount) {
      return tx.user.update({
        where: { id: legacyAccount.id },
        data: {
          username,
          passwordHash,
          role: 'admin',
          status: 'active',
          statsSharingEnabled: true,
        },
        select,
      })
    }

    return tx.user.create({
      data: {
        username,
        passwordHash,
        name: username,
        role: 'admin',
        status: 'active',
        statsSharingEnabled: true,
      },
      select,
    })
  })
}
