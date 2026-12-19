'use client'

import { useEffect, useState, type DragEvent, type FormEvent } from 'react'
import Link from 'next/link'
import { StorefrontShell } from '../../src/components'
import { Icon } from '../../src/icons'
import './rx.css'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_FILE_LABEL = '10 MB'
const FILE_TYPE_MESSAGE = 'Choose a JPG, PNG, WebP, or PDF prescription file.'
const DROPZONE_MESSAGE = 'Drag & drop or click to choose JPG, PNG, WebP, or PDF (max 10 MB)'
const GUEST_MESSAGE = 'Sign in first so your prescription is saved to your account for tracking and 1-click checkout.'
const SUBTITLE =
  'A licensed pharmacist reviews your prescription before anything is dispensed. Accepted: JPG, PNG, WebP, or PDF up to 10 MB. Files are private and visible only to you and your reviewing pharmacy.'

const ACCEPTED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
])
const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf']
const FILE_ACCEPT = [...ACCEPTED_EXTENSIONS, 'image/jpeg', 'image/png', 'image/webp', 'application/pdf'].join(',')
const PREVIEW_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const PREVIEW_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp']

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function validateFile(file: File): string | null {
  if (file.size === 0) return 'That file is empty. Choose a JPG, PNG, WebP, or PDF prescription.'
  if (file.size > MAX_FILE_BYTES) return `File is too large. Choose a prescription file up to ${MAX_FILE_LABEL}.`

  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  const extensionAllowed = ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension))
  if (type ? !ACCEPTED_TYPES.has(type) : !extensionAllowed) return FILE_TYPE_MESSAGE
  return null
}

function isImagePreview(file: File) {
  const name = file.name.toLowerCase()
  return PREVIEW_TYPES.has(file.type.toLowerCase()) || PREVIEW_EXTENSIONS.some((extension) => name.endsWith(extension))
}

export default function RxPage() {
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/auth/session')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setSignedIn(Boolean(data?.user?.email))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!file || !isImagePreview(file)) return
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  const chooseFile = (candidate: File | null | undefined) => {
    if (!candidate) return
    const problem = validateFile(candidate)
    if (problem) {
      setFile(null)
      setError(problem)
      setStatus(null)
      return
    }
    setFile(candidate)
    setError(null)
    setStatus(null)
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    if (!loading) chooseFile(event.dataTransfer.files[0])
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading) return
    if (!file) {
      setError('Choose a prescription file before uploading.')
      setStatus(null)
      return
    }
    const problem = validateFile(file)
    if (problem) {
      setError(problem)
      setStatus(null)
      return
    }

    setLoading(true)
    setError(null)
    setStatus(null)
    try {
      const data = new FormData()
      data.append('file', file)
      const res = await fetch('/api/prescriptions', { method: 'POST', body: data })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        setStatus(`Uploaded: ${json.fileName ?? file.name} (${json.status ?? 'pending'})`)
      } else {
        setError(json.error ?? 'Upload failed')
      }
    } catch {
      setError('Could not reach the upload service')
    } finally {
      setLoading(false)
    }
  }

  return (
    <StorefrontShell>
      <section className="system-page rx-page">
        <div className="rx-wrap">
          <header className="rx-page__header">
            <span className="eyebrow">Prescription upload</span>
            <h1 className="display">Upload a prescription</h1>
            <p className="section-lead">{SUBTITLE}</p>
          </header>

          {!signedIn ? (
            <div className="rx-guest-banner" role="note">
              <Icon name="shield" size={20} />
              <p>{GUEST_MESSAGE}</p>
              <Link href="/sign-in" className="text-link">Sign in</Link>
            </div>
          ) : null}

          <ol className="rx-steps" aria-label="Prescription review steps">
            <li>
              <span className="rx-step-index" aria-hidden="true">1</span>
              <strong>Upload</strong>
              <small>JPG, PNG, WebP or PDF up to 10 MB</small>
            </li>
            <li>
              <span className="rx-step-index" aria-hidden="true">2</span>
              <strong>Pharmacist review</strong>
              <small>Checked against live stock</small>
            </li>
            <li>
              <span className="rx-step-index" aria-hidden="true">3</span>
              <strong>Order or track</strong>
              <small>Continue from your account</small>
            </li>
          </ol>

          <form className="rx-upload-card rounded-ms-lg border border-ms-border bg-ms-card shadow-ms-xs" onSubmit={submit} noValidate>
            <label
              htmlFor="rx-prescription-file"
              className={`rx-dropzone${dragging ? ' rx-dropzone--dragging' : ''}${loading ? ' rx-dropzone--disabled' : ''}`}
              onDragOver={(event) => {
                event.preventDefault()
                if (!loading) setDragging(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                setDragging(false)
              }}
              onDrop={onDrop}
            >
              <input
                id="rx-prescription-file"
                name="file"
                type="file"
                accept={FILE_ACCEPT}
                className="sr-only"
                disabled={loading}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'rx-upload-error' : undefined}
                onChange={(event) => {
                  const chosen = event.target.files?.[0]
                  if (chosen) chooseFile(chosen)
                  event.target.value = ''
                }}
              />
              <span className="rx-dropzone-icon"><Icon name="upload" size={26} /></span>
              <span className="rx-dropzone-message">{DROPZONE_MESSAGE}</span>
              {file ? (
                <span className="rx-file-selected">
                  {isImagePreview(file) && previewUrl ? (
                    <img
                      className="rx-file-preview"
                      src={previewUrl}
                      alt={`Preview of ${file.name}`}
                      width={72}
                      height={72}
                    />
                  ) : null}
                  <span className="rx-file-name">{file.name}</span>
                  <span className="rx-file-size">{formatFileSize(file.size)}</span>
                </span>
              ) : null}
            </label>

            {error ? <p id="rx-upload-error" className="rx-inline-error" role="alert">{error}</p> : null}

            <button type="submit" className="btn btn-primary" disabled={loading} aria-busy={loading}>
              {loading ? 'Uploading…' : 'Upload'}
            </button>
            <p className="rx-status" aria-live="polite">{status}</p>
          </form>

          <p className="rx-page__footer-link">
            <Link href="/account" className="text-link">Track your prescription review in your account</Link>
          </p>
        </div>
      </section>
    </StorefrontShell>
  )
}
