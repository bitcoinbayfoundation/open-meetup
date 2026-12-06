'use client'

import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import type { Product } from '@/lib/products'
import { uploadAndOptimize } from '@/lib/compress-image'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'

interface Props {
  product?: Product
}

const PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

const labelClass = 'mb-2 block font-mono text-[0.68rem] text-t-surface/70 lowercase'
const inputClass =
  'w-full border border-t-surface/20 bg-transparent px-4 py-3 font-mono text-sm text-t-surface transition-colors focus:border-t-accent/50 focus:outline-none'

/** The editor's fields, as the inputs hold them. */
interface ProductForm {
  name: string
  description: string
  priceDollars: string
  imageUrl: string
  inventoryCount: string
  sizes: string[]
  isPublished: boolean
}

function initialForm(product?: Product): ProductForm {
  return {
    name: product?.name ?? '',
    description: product?.description ?? '',
    priceDollars: product ? (product.price / 100).toFixed(2) : '',
    imageUrl: product?.image_url ?? '',
    inventoryCount: product ? String(product.inventory_count) : '0',
    sizes: product?.sizes ?? [],
    isPublished: product?.is_published ?? false,
  }
}

type SetField = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => void

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

/** What the API takes, or the first thing wrong with the form. */
function productBody(form: ProductForm) {
  const price = Math.round(parseFloat(form.priceDollars) * 100)
  if (form.name.trim() === '') return { error: 'Name is required.' } as const
  if (Number.isNaN(price) || price < 1) return { error: 'Valid price is required.' } as const
  const inventory = parseInt(form.inventoryCount, 10)
  return {
    body: {
      name: form.name.trim(),
      description: form.description.trim(),
      price,
      image_url: form.imageUrl === '' ? null : form.imageUrl,
      inventory_count: Number.isNaN(inventory) ? 0 : inventory,
      sizes: form.sizes,
      is_published: form.isPublished,
    },
  }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  )
}

function SizesField({ sizes, onChange }: { sizes: string[]; onChange: (sizes: string[]) => void }) {
  const [customSize, setCustomSize] = useState('')
  const customSizes = sizes.filter((s) => !PRESET_SIZES.includes(s))

  function toggleSize(size: string) {
    onChange(sizes.includes(size) ? sizes.filter((s) => s !== size) : [...sizes, size])
  }

  function addCustomSize() {
    const size = customSize.trim()
    if (size !== '' && !sizes.includes(size)) onChange([...sizes, size])
    setCustomSize('')
  }

  return (
    <div>
      <label className={labelClass}>sizes</label>
      <p className="mb-3 font-mono text-[0.6rem] text-t-surface/45">
        pick available sizes (e.g. for apparel). leave empty for one-size items like stickers.
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        {PRESET_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            onClick={() => toggleSize(size)}
            className={`cursor-pointer border px-3 py-1.5 font-mono text-[0.7rem] lowercase transition-colors ${
              sizes.includes(size)
                ? 'border-t-accent bg-t-accent/15 text-t-accent'
                : 'border-t-surface/20 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent'
            }`}
          >
            {size}
          </button>
        ))}
      </div>

      {/* Custom (non-preset) sizes already selected */}
      {customSizes.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {customSizes.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => toggleSize(size)}
              className="cursor-pointer border border-t-accent bg-t-accent/15 px-3 py-1.5 font-mono text-[0.7rem] text-t-accent lowercase transition-colors"
            >
              {size} <span className="text-t-accent/60">×</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={customSize}
          onChange={(e) => setCustomSize(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addCustomSize()
            }
          }}
          className="flex-1 border border-t-surface/20 bg-transparent px-4 py-2 font-mono text-sm text-t-surface transition-colors focus:border-t-accent/50 focus:outline-none"
          placeholder="custom size (e.g. 3XL, One Size)"
        />
        <button
          type="button"
          onClick={addCustomSize}
          className="cursor-pointer border border-t-surface/25 px-4 py-2 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
        >
          add
        </button>
      </div>
    </div>
  )
}

function uploadLabel(uploading: boolean, hasImage: boolean): string {
  if (uploading) return 'uploading...'
  return hasImage ? 'replace image' : 'upload image'
}

/** Image upload */
function ImageField({
  imageUrl,
  uploading,
  onPick,
}: {
  imageUrl: string
  uploading: boolean
  onPick: (e: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div>
      <label className={labelClass}>product image</label>
      {hasText(imageUrl) && (
        <div className="relative mb-3 size-40 overflow-hidden border border-t-surface/10 bg-t-dark-alt">
          <Image src={imageUrl} alt="Product" fill className="object-cover" />
        </div>
      )}
      <label className="inline-block cursor-pointer border border-t-surface/25 px-4 py-2 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent">
        {uploadLabel(uploading, hasText(imageUrl))}
        <input
          type="file"
          accept="image/*"
          onChange={onPick}
          disabled={uploading}
          className="hidden"
        />
      </label>
    </div>
  )
}

/** Published toggle */
function PublishedToggle({
  isPublished,
  onToggle,
}: {
  isPublished: boolean
  onToggle: () => void
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onToggle}
        className={`relative h-5 w-10 rounded-full transition-colors ${
          isPublished ? 'bg-t-accent' : 'bg-t-surface/20'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-t-surface transition-transform ${
            isPublished ? 'translate-x-5' : ''
          }`}
        />
      </button>
      <span className="font-mono text-[0.68rem] text-t-surface/70 lowercase">
        {isPublished ? 'published' : 'draft'}
      </span>
    </div>
  )
}

function EditorHeading({ product }: { product?: Product }) {
  return (
    <>
      <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
        <span className="text-t-accent">$</span>{' '}
        <span className="text-t-surface/70">vim {product ? product.slug : 'new-product'}.md</span>
      </div>

      <h1 className="mb-12 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        {product ? 'edit' : 'new'} product
        <span className="glow text-t-accent">.</span>
      </h1>
    </>
  )
}

function submitLabel(saving: boolean, isEdit: boolean): string {
  if (saving) return 'saving...'
  return isEdit ? 'update product' : 'create product'
}

function ProductFields({ form, set }: { form: ProductForm; set: SetField }) {
  return (
    <>
      <Field label="name">
        <input
          type="text"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          className={inputClass}
          placeholder="Logo T-Shirt"
        />
      </Field>

      <Field label="description">
        <textarea
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          rows={4}
          className={`${inputClass} resize-y`}
          placeholder="Product description..."
        />
      </Field>

      {/* Price + Inventory row */}
      <div className="grid grid-cols-2 gap-6">
        <Field label="price (usd)">
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={form.priceDollars}
            onChange={(e) => set('priceDollars', e.target.value)}
            className={inputClass}
            placeholder="25.00"
          />
        </Field>
        <Field label="inventory">
          <input
            type="number"
            min="0"
            value={form.inventoryCount}
            onChange={(e) => set('inventoryCount', e.target.value)}
            className={inputClass}
            placeholder="0"
          />
        </Field>
      </div>
    </>
  )
}

export default function ProductEditor({ product }: Props) {
  const router = useRouter()
  const [form, setForm] = useState(() => initialForm(product))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const set: SetField = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.item(0)
    if (file == null) return
    setUploading(true)
    try {
      // Rename file to slug-based name for consistent blob path
      const slug = slugify(form.name === '' ? 'product' : form.name)
      const ext = file.name.split('.').pop() ?? 'jpg'
      const renamed = new File([file], `${slug}.${ext}`, { type: file.type })
      set('imageUrl', await uploadAndOptimize(renamed, 'site/store'))
    } catch {
      setError('Image upload failed.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)

    const parsed = productBody(form)
    if (parsed.error !== undefined) {
      setError(parsed.error)
      setSaving(false)
      return
    }

    try {
      const res = await fetch(product ? `/api/products/${product.id}` : '/api/products', {
        method: product ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.body),
      })
      if (!res.ok) {
        setError(await readApiError(res, 'Failed to save.'))
        return
      }
      router.push('/admin/store')
      router.refresh()
    } catch {
      setError('Something went wrong.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[900px] px-6 py-8 lg:px-12 lg:py-10">
        <EditorHeading product={product} />

        {error !== '' && (
          <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 px-4 py-3">
            <p className="font-mono text-xs text-t-accent-alt">{error}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
          <ProductFields form={form} set={set} />
          <SizesField sizes={form.sizes} onChange={(sizes) => set('sizes', sizes)} />
          <ImageField
            imageUrl={form.imageUrl}
            uploading={uploading}
            onPick={(e) => void handleImageUpload(e)}
          />
          <PublishedToggle
            isPublished={form.isPublished}
            onToggle={() => set('isPublished', !form.isPublished)}
          />

          {/* Submit */}
          <div className="flex items-center gap-4 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
            >
              {submitLabel(saving, product != null)}
            </button>
            <button
              type="button"
              onClick={() => router.push('/admin/store')}
              className="cursor-pointer font-mono text-[0.78rem] text-t-surface/55 lowercase transition-colors hover:text-t-surface"
            >
              cancel
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
