import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import './Sheet.css'

export function CheckIcon() {
    return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
            strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
    )
}

export function CloseIcon({ size = 20 }) {
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
        </svg>
    )
}

// A bottom sheet over a blurred backdrop. Escape or the close button dismisses it.
function Sheet({ title, onClose, onSubmit, children, busy = false }) {
    useEffect(() => {
        function onKey(event) {
            if (event.key === 'Escape' && !busy) onClose()
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [onClose, busy])

    return createPortal(
        <div
            className="sheet-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) onClose()
            }}
        >
            <form
                className="sheet"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onSubmit={onSubmit}
                noValidate
            >
                <div className="sheet-header">
                    <h2>{title}</h2>
                    <button type="button" className="sheet-close" aria-label="Close"
                        disabled={busy} onClick={onClose}>
                        <CloseIcon />
                    </button>
                </div>
                {children}
            </form>
        </div>,
        document.body
    )
}

export default Sheet
