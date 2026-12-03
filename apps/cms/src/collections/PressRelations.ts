import { slugField, type CollectionConfig, type TextField } from 'payload'
import { writingField } from './press-editor'
import { authenticatedCollectionAccess } from './shared-fields'

const name: TextField = { name: 'name', type: 'text', required: true }
const admin = { group: 'Press', useAsTitle: 'name' }

export const PressAuthors: CollectionConfig = {
  slug: 'press-authors',
  labels: { singular: 'Author', plural: 'Authors' },
  admin,
  access: authenticatedCollectionAccess,
  fields: [
    name,
    { name: 'emailAddress', type: 'email' },
    { name: 'avatar', type: 'upload', relationTo: 'media' },
  ],
}
export const PressTags: CollectionConfig = {
  slug: 'press-tags',
  labels: { singular: 'Tag', plural: 'Tags' },
  admin,
  access: authenticatedCollectionAccess,
  fields: [
    name,
    { name: 'posts', type: 'join', collection: 'press-drafts', on: 'tags' },
  ],
}
export const PressShows: CollectionConfig = {
  slug: 'press-shows',
  labels: { singular: 'Podcast show', plural: 'Podcast shows' },
  admin,
  access: authenticatedCollectionAccess,
  versions: true,
  fields: [
    name,
    slugField({ useAsSlug: 'name' }),
    { name: 'logo', type: 'upload', relationTo: 'media' },
    writingField('description'),
    {
      name: 'hosts',
      type: 'relationship',
      relationTo: 'press-authors',
      hasMany: true,
      admin: { isSortable: true },
    },
    {
      name: 'episodes',
      type: 'join',
      collection: 'press-drafts',
      on: 'podcastShow',
    },
  ],
}
