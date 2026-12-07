import { useRef, useState } from 'react'
import { uploadResume } from '../api/resume.js'
import { useAuth } from '../auth/AuthContext.jsx'
import '../mono-ui.css'
import './ResumePrompt.css'

const ACCEPT = '.pdf,.doc,.docx'
const MAX_SIZE = 10 * 1024 * 1024

export default function ResumePrompt({ onClose }) {
  const { token, user, updateUser } = useAuth()
  const fileInputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [replacing, setReplacing] = useState(false)

  const hasResume = Boolean(user?.resume)

  function handleFileChange(e) {
    const picked = e.target.files?.[0] ?? null
    setError('')
    if (picked && picked.size > MAX_SIZE) {
      setError('That file is too large. Max size is 10MB.')
      setFile(null)
      return
    }
    setFile(picked)
  }

  async function handleUpload() {
    if (!file) return
    setIsUploading(true)
    setError('')
    try {
      const updatedUser = await uploadResume(file, token)
      updateUser(updatedUser)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="resume-prompt-overlay" role="dialog" aria-modal="true">
      <div className="resume-prompt-card">
        {hasResume && !replacing ? (
          <>
            <h2>Keep your resume up to date?</h2>
            <p>
              You already have <strong>{user.resume.filename}</strong> on file.
              You can update it now or manage it anytime from your profile.
            </p>
            <div className="resume-prompt-actions">
              <button type="button" className="resume-btn-ghost" onClick={onClose}>
                Keep current resume
              </button>
              <button
                type="button"
                className="resume-btn-primary"
                onClick={() => setReplacing(true)}
              >
                Upload new resume
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Add your resume</h2>
            <p>
              Upload your resume so the AI interviewer can tailor questions to
              your background. You can always update it later from your
              profile.
            </p>

            <label className="resume-dropzone" htmlFor="resume-prompt-input">
              <input
                id="resume-prompt-input"
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                onChange={handleFileChange}
                hidden
              />
              {file ? file.name : 'Choose a PDF, DOC, or DOCX file'}
            </label>

            {error && (
              <p className="resume-prompt-error" role="alert">
                {error}
              </p>
            )}

            <div className="resume-prompt-actions">
              <button type="button" className="resume-btn-ghost" onClick={onClose}>
                Skip for now
              </button>
              <button
                type="button"
                className="resume-btn-primary"
                onClick={handleUpload}
                disabled={!file || isUploading}
              >
                {isUploading ? 'Uploading…' : 'Upload resume'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
