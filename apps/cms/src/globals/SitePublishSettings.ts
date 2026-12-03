import { ValidationError, type Access, type GlobalConfig } from 'payload'
import { encryptDeployHook } from '../services/site-publish/hook-secret'

const isAdmin: Access = ({ req }) => req.user?.role === 'admin'

export const SitePublishSettings: GlobalConfig = {
  slug: 'site-publish-settings',
  label: 'Site publishing',
  lockDocuments: false,
  access: { read: isAdmin, update: isAdmin },
  fields: [
    {
      name: 'stagingHook',
      label: 'Staging Deploy Hook',
      type: 'text',
      virtual: true,
      admin: {
        description:
          'Paste the Vercel Develop Hook. Leave blank to keep the saved value.',
      },
    },
    {
      name: 'liveHook',
      label: 'Live Deploy Hook',
      type: 'text',
      virtual: true,
      admin: {
        description:
          'Paste the Vercel Master Hook. Leave blank to keep the saved value.',
      },
    },
    { name: 'stagingHookEncrypted', type: 'text', hidden: true },
    { name: 'liveHookEncrypted', type: 'text', hidden: true },
  ],
  hooks: {
    beforeChange: [
      ({ data, req }) => {
        const stored: Record<string, string> = {}
        const fields = [
          {
            input: 'stagingHook',
            encrypted: 'stagingHookEncrypted',
            environment: 'dev',
          },
          {
            input: 'liveHook',
            encrypted: 'liveHookEncrypted',
            environment: 'production',
          },
        ] as const
        for (const field of fields) {
          const value: unknown = data[field.input]
          if (value == null || value === '') continue
          try {
            if (typeof value !== 'string')
              throw new Error('Invalid Deploy Hook')
            stored[field.encrypted] = encryptDeployHook(
              value,
              req.payload.config.secret,
              field.environment
            )
          } catch {
            throw new ValidationError({
              errors: [
                {
                  path: field.input,
                  message: 'Enter a Vercel Deploy Hook URL.',
                },
              ],
              req,
            })
          }
        }
        return stored
      },
    ],
  },
}
