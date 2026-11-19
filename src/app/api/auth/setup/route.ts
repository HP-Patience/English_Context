import { NextResponse } from 'next/server'

import { getAuthConfig } from '@/lib/auth/config'
import {
  AdministratorAlreadyConfiguredError,
  claimAdministrator,
} from '@/lib/auth/bootstrap'
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordFailedLogin,
} from '@/lib/auth/rate-limit'
import {
  AUTH_SESSION_COOKIE,
  AUTH_SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  sessionCookieOptions,
} from '@/lib/auth/session'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const authConfig = getAuthConfig()
  if (!authConfig) {
    return NextResponse.json({ error: '服务器尚未配置登录信息' }, { status: 503 })
  }

  const rateLimit = checkLoginRateLimit()
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: '尝试次数过多，请稍后再试' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 })
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 })
  }

  const { username, password } = body as Record<string, unknown>
  if (typeof username !== 'string' || typeof password !== 'string') {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 })
  }

  let administrator: { id: string }
  try {
    administrator = await claimAdministrator({ username, password })
  } catch (error) {
    if (error instanceof AdministratorAlreadyConfiguredError) {
      return NextResponse.json(
        { error: '管理员账号已存在，请直接登录' },
        { status: 403 },
      )
    }
    recordFailedLogin()
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '设置管理员账号失败' },
      { status: 400 },
    )
  }

  clearLoginFailures()
  const token = await createSessionToken(administrator.id, authConfig.secret)
  const response = NextResponse.json({ ok: true })
  response.headers.set('Cache-Control', 'no-store')
  response.cookies.set(AUTH_SESSION_COOKIE, token, {
    ...sessionCookieOptions(authConfig.secureCookie),
    maxAge: AUTH_SESSION_MAX_AGE_SECONDS,
  })
  return response
}
