import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto'
import type { PublishEnvironment } from './environments'

export const vercelHookUrl = (value: string): string => {
  const url = URL.parse(value.trim())
  if (
    url?.origin !== 'https://api.vercel.com' ||
    url.username ||
    url.password ||
    !/^\/v1\/integrations\/deploy\/prj_2wax6ApsopjlijuaY0cypR33RgtM\/[A-Za-z0-9_-]+$/.test(
      url.pathname
    ) ||
    url.search ||
    url.hash
  ) {
    throw new Error('Enter a Vercel Deploy Hook URL')
  }
  return url.href
}

const deriveKey = (secret: string) =>
  Buffer.from(
    hkdfSync('sha256', secret, '', 'logos-cms-vercel-deploy-hooks-v1', 32)
  )

export const encryptDeployHook = (
  value: string,
  secret: string,
  environment: PublishEnvironment
): string => {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', deriveKey(secret), nonce)
  cipher.setAAD(Buffer.from(environment))
  const encrypted = Buffer.concat([
    cipher.update(vercelHookUrl(value), 'utf8'),
    cipher.final(),
  ])
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString(
    'base64url'
  )
}

export const decryptDeployHook = (
  value: string,
  secret: string,
  environment: PublishEnvironment
): string => {
  try {
    const encrypted = Buffer.from(value, 'base64url')
    const cipher = createDecipheriv(
      'aes-256-gcm',
      deriveKey(secret),
      encrypted.subarray(0, 12)
    )
    cipher.setAAD(Buffer.from(environment))
    cipher.setAuthTag(encrypted.subarray(12, 28))
    return vercelHookUrl(
      Buffer.concat([
        cipher.update(encrypted.subarray(28)),
        cipher.final(),
      ]).toString('utf8')
    )
  } catch {
    throw new Error(
      'The Vercel Deploy Hook could not be read. Ask a CMS administrator to save it again.'
    )
  }
}
