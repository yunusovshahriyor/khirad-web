import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../firebase/config'
import {
  LIKE, DISLIKE, subscribeComments, buildThreads, addComment, updateComment,
  deleteCommentWithReplies, toggleReaction, getCommentAuthor, isRootComment, smoothedAverage
} from '../firebase/services/commentsService'
import '../styles/BookComments.css'

const svg = (children, props = {}) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{children}</svg>
)
const STAR = 'M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z'
const I = {
  like: svg(<><path d="M7 10v11" /><path d="M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 7A2 2 0 0 1 17.5 21H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z" /></>),
  dislike: svg(<><path d="M17 14V3" /><path d="M9 18.1 10 14H4.2a2 2 0 0 1-1.9-2.6l2.3-7A2 2 0 0 1 6.5 3H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-2.8a2 2 0 0 0-1.8 1.1L12 22a3.1 3.1 0 0 1-3-3.9z" /></>),
  reply: svg(<><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>),
  more: svg(<><circle cx="12" cy="5" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="12" cy="19" r="1.4" /></>),
  edit: svg(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>),
  trash: svg(<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></>),
  close: svg(<path d="M18 6 6 18M6 6l12 12" />),
  chat: svg(<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2-5.4A8.4 8.4 0 1 1 21 11.5z" />)
}

const Stars = ({ value = 0, size = 14, onPick, label }) => (
  <span className={`bc-stars ${onPick ? 'is-input' : ''}`} role={onPick ? 'radiogroup' : 'img'} aria-label={label || `${value} аз 5`}>
    {[1, 2, 3, 4, 5].map((n) => {
      const star = (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path d={STAR} className={n <= Math.round(value) ? 'on' : ''} />
        </svg>
      )
      return onPick ? (
        <button key={n} type="button" role="radio" aria-checked={n === value} aria-label={`${n} ситора`} onClick={() => onPick(n)}>{star}</button>
      ) : <span key={n}>{star}</span>
    })}
  </span>
)

const MONTHS = ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр']
const prettyTime = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/.exec(String(s || ''))
  if (!m) return s || ''
  const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0))
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60) return 'ҳозир'
  if (diff < 3600) return `${Math.floor(diff / 60)} дақиқа пеш`
  if (diff < 86400) return `${Math.floor(diff / 3600)} соат пеш`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} рӯз пеш`
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`
}

const initialsOf = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'

const useAuthor = (uid) => {
  const [author, setAuthor] = useState(null)
  useEffect(() => {
    let alive = true
    getCommentAuthor(uid).then((a) => { if (alive) setAuthor(a) })
    return () => { alive = false }
  }, [uid])
  return author
}

const Avatar = ({ author, size = 40 }) => {
  const [failed, setFailed] = useState(false)
  const name = author?.name || ''
  return (
    <span className="bc-avatar" style={{ width: size, height: size }}>
      <span className="bc-avatar-ini">{initialsOf(name)}</span>
      {author?.image && !failed && <img src={author.image} alt="" loading="lazy" onError={() => setFailed(true)} />}
    </span>
  )
}

const Portal = ({ children }) => createPortal(children, document.body)

// Варақаи поёнӣ барои навиштан / ҷавоб / таҳрир
const Composer = ({ mode, target, initialRating, user, onClose, onSubmit }) => {
  const me = useAuthor(user?.uid)
  const withRating = mode === 'new' || (mode === 'edit' && isRootComment(target))
  const [rating, setRating] = useState(mode === 'edit' ? Number(target?.rating) || 0 : initialRating || 0)
  const [text, setText] = useState(mode === 'edit' ? target?.comment || '' : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const areaRef = useRef(null)
  const targetAuthor = useAuthor(mode === 'reply' ? target?.publisher : null)

  useEffect(() => {
    const t = setTimeout(() => areaRef.current?.focus(), 250)
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey) }
  }, [busy, onClose])

  const title = mode === 'edit' ? 'Таҳрири шарҳ'
    : mode === 'reply' ? (targetAuthor?.name ? `Ҷавоб ба ${targetAuthor.name}` : 'Ҷавоб додан')
      : 'Навиштани шарҳ'

  const submit = async () => {
    const value = text.trim()
    if (withRating && rating < 1) return setError('Аввал китобро бо ситорачаҳо баҳо диҳед')
    if (!value) return setError('Матни шарҳ холӣ аст')
    setBusy(true)
    setError('')
    try {
      await onSubmit({ text: value, rating, includeRating: withRating })
    } catch (e) {
      console.error(e)
      setError('Фиристода нашуд. Интернетро санҷед ва боз кӯшиш кунед.')
      setBusy(false)
    }
  }

  return (
    <Portal>
      <div className="bc-backdrop" onClick={() => !busy && onClose()} data-no-ptr>
        <div className="bc-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
          <div className="bc-grip" />
          <div className="bc-sheet-head">
            <h3>{title}</h3>
            <button type="button" className="bc-x" onClick={onClose} disabled={busy} aria-label="Пӯшидан">{I.close}</button>
          </div>
          <div className="bc-me">
            <Avatar author={me} size={36} />
            <span>{me?.name || 'Шумо'}</span>
          </div>
          {withRating && (
            <div className="bc-rate">
              <Stars value={rating} size={34} onPick={(n) => { setRating(n); setError('') }} label="Баҳои шумо" />
              <span className="bc-rate-hint">{['Баҳо диҳед', 'Бад', 'Миёна', 'Хуб', 'Хеле хуб', 'Олӣ'][rating]}</span>
            </div>
          )}
          <textarea
            ref={areaRef}
            className="bc-area"
            rows={4}
            maxLength={2000}
            placeholder={mode === 'reply' ? 'Ҷавоби худро нависед…' : 'Фикри худро дар бораи китоб нависед…'}
            value={text}
            onChange={(e) => { setText(e.target.value); setError('') }}
            disabled={busy}
          />
          <div className="bc-sheet-foot">
            <span className={`bc-error ${error ? 'show' : ''}`} role="alert">{error}</span>
            <span className="bc-len">{text.length}/2000</span>
          </div>
          <button type="button" className="bc-send" onClick={submit} disabled={busy}>
            {busy ? <span className="bc-spin" /> : mode === 'edit' ? 'Нигоҳ доштан' : 'Фиристодан'}
          </button>
        </div>
      </div>
    </Portal>
  )
}

const ConfirmDelete = ({ onCancel, onConfirm, hasReplies }) => {
  const [busy, setBusy] = useState(false)
  return (
    <Portal>
      <div className="bc-backdrop" onClick={() => !busy && onCancel()} data-no-ptr>
        <div className="bc-sheet bc-confirm" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <div className="bc-grip" />
          <div className="bc-confirm-icon">{I.trash}</div>
          <h3>Шарҳро нест кунем?</h3>
          <p>{hasReplies ? 'Шарҳ бо ҳамаи ҷавобҳояш нест мешавад. Инро баргардонидан намешавад.' : 'Инро баргардонидан намешавад.'}</p>
          <button type="button" className="bc-send bc-danger" disabled={busy} onClick={async () => { setBusy(true); await onConfirm(); setBusy(false) }}>
            {busy ? <span className="bc-spin" /> : 'Нест кардан'}
          </button>
          <button type="button" className="bc-cancel" disabled={busy} onClick={onCancel}>Бекор кардан</button>
        </div>
      </div>
    </Portal>
  )
}

const CommentItem = ({ comment, isReply, user, onReact, onReply, onEdit, onDelete }) => {
  const author = useAuthor(comment.publisher)
  const [menu, setMenu] = useState(false)
  const [open, setOpen] = useState(false)
  const mine = user && comment.publisher === user.uid
  const myVote = user ? comment.votes?.[user.uid] : null
  const text = String(comment.comment || '').trim()
  const long = text.length > 280

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [menu])

  return (
    <div className={`bc-item ${isReply ? 'is-reply' : ''}`}>
      <Avatar author={author} size={isReply ? 32 : 40} />
      <div className="bc-body">
        <div className="bc-top">
          <div className="bc-who">
            <span className="bc-name">{author?.name || 'Хонанда'}</span>
            <span className="bc-meta">
              {!isReply && Number(comment.rating) > 0 && <Stars value={Number(comment.rating)} size={12} />}
              <span className="bc-time">{prettyTime(comment.currentTime)}</span>
            </span>
          </div>
          {mine && (
            <div className="bc-menu-wrap">
              <button type="button" className="bc-icon" aria-label="Амалҳо" aria-expanded={menu} onClick={(e) => { e.stopPropagation(); setMenu((v) => !v) }}>{I.more}</button>
              {menu && (
                <div className="bc-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => onEdit(comment)}>{I.edit}Таҳрир кардан</button>
                  <button type="button" role="menuitem" className="danger" onClick={() => onDelete(comment)}>{I.trash}Нест кардан</button>
                </div>
              )}
            </div>
          )}
        </div>
        <p className={`bc-text ${long && !open ? 'clamped' : ''}`}>{text}</p>
        {long && (
          <button type="button" className="bc-more" onClick={() => setOpen((v) => !v)}>{open ? 'Камтар' : 'Бештар'}</button>
        )}
        <div className="bc-actions">
          <button type="button" className={`bc-react ${myVote === LIKE ? 'liked' : ''}`} aria-pressed={myVote === LIKE} aria-label="Писанд омад" onClick={() => onReact(comment, LIKE)}>
            {I.like}<span>{Number(comment.likeCount) || 0}</span>
          </button>
          <button type="button" className={`bc-react ${myVote === DISLIKE ? 'disliked' : ''}`} aria-pressed={myVote === DISLIKE} aria-label="Писанд наомад" onClick={() => onReact(comment, DISLIKE)}>
            {I.dislike}<span>{Number(comment.dislikeCount) || 0}</span>
          </button>
          {!isReply && (
            <button type="button" className="bc-react bc-reply" onClick={() => onReply(comment)}>{I.reply}<span>Ҷавоб</span></button>
          )}
        </div>
      </div>
    </div>
  )
}

const PAGE = 5

/**
 * Қисми шарҳҳо: баҳо, навиштан, ҷавоб, таҳрир, нест кардан, лайк/дизлайк.
 * onNeedSignIn(reason) — вақте ки корбар ворид нашудааст.
 */
const BookComments = ({ bookId, onNeedSignIn, showToast }) => {
  const [user, setUser] = useState(auth.currentUser)
  const [all, setAll] = useState(null)
  const [failed, setFailed] = useState(false)
  const [bookRating, setBookRating] = useState(null)
  const [composer, setComposer] = useState(null) // { mode, target?, rating? }
  const [toDelete, setToDelete] = useState(null)
  const [limit, setLimit] = useState(PAGE)
  const [openReplies, setOpenReplies] = useState({})
  const [pending, setPending] = useState({}) // реаксияҳои ҳоло фиристодашаванда

  useEffect(() => onAuthStateChanged(auth, setUser), [])

  useEffect(() => {
    if (!bookId) return undefined
    setAll(null)
    setFailed(false)
    const unsub = subscribeComments(bookId, setAll, () => setFailed(true))
    const unsubBook = onSnapshot(doc(db, 'books', bookId), (snap) => {
      const d = snap.data() || {}
      setBookRating({ rating: Number(d.rating) || 0, count: Number(d.ratingCount) || 0, sum: Number(d.ratingSum) || 0 })
    }, () => undefined)
    return () => { unsub(); unsubBook() }
  }, [bookId])

  const threads = useMemo(() => buildThreads(all || []), [all])
  const total = (all || []).length

  // Тақсимоти баҳоҳо (охирин баҳои ҳар корбар)
  const dist = useMemo(() => {
    const latest = new Map()
    for (const c of all || []) {
      const r = Number(c.rating)
      if (!isRootComment(c) || !(r >= 1 && r <= 5) || !c.publisher) continue
      const prev = latest.get(c.publisher)
      if (!prev || String(c.currentTime || '') >= prev.time) latest.set(c.publisher, { time: String(c.currentTime || ''), r })
    }
    const counts = [0, 0, 0, 0, 0]
    let sum = 0
    latest.forEach(({ r }) => { counts[r - 1] += 1; sum += r })
    return { counts, n: latest.size, sum }
  }, [all])

  const average = bookRating?.count ? bookRating.rating : smoothedAverage(dist.sum, dist.n)
  const ratingCount = bookRating?.count || dist.n
  const myReview = user ? threads.find((t) => t.publisher === user.uid && Number(t.rating) > 0) : null

  const requireUser = (title) => {
    if (user) return true
    onNeedSignIn?.(title)
    return false
  }

  const startReview = (rating = 0) => {
    if (!requireUser('Барои навиштани шарҳ ворид шавед')) return
    if (myReview) {
      setComposer({ mode: 'edit', target: myReview })
      return
    }
    setComposer({ mode: 'new', rating })
  }

  const handleSubmit = async ({ text, rating, includeRating }) => {
    const { mode, target } = composer
    if (mode === 'edit') {
      await updateComment(bookId, target.id, { text, rating, includeRating })
      showToast?.('Шарҳ нав карда шуд', 'success')
    } else if (mode === 'reply') {
      await addComment(bookId, { uid: user.uid, text, parentId: target.id })
      setOpenReplies((s) => ({ ...s, [target.id]: true }))
      showToast?.('Ҷавоб фиристода шуд', 'success')
    } else {
      await addComment(bookId, { uid: user.uid, text, rating })
      setLimit((l) => Math.max(l, PAGE))
      showToast?.('Ташаккур! Шарҳи шумо нашр шуд', 'success')
    }
    setComposer(null)
  }

  const handleReact = async (comment, target) => {
    if (!requireUser('Барои баҳо додан ба шарҳ ворид шавед')) return
    if (pending[comment.id]) return
    // Нишондоди фаврӣ, то ҷавоби сервер интизор нашавем
    setPending((p) => ({ ...p, [comment.id]: true }))
    setAll((list) => (list || []).map((c) => {
      if (c.id !== comment.id) return c
      const votes = { ...(c.votes || {}) }
      let like = Number(c.likeCount) || 0
      let dislike = Number(c.dislikeCount) || 0
      const prev = votes[user.uid]
      if (prev === target) {
        delete votes[user.uid]
        if (target === LIKE) like = Math.max(0, like - 1); else dislike = Math.max(0, dislike - 1)
      } else {
        votes[user.uid] = target
        if (prev === LIKE) like = Math.max(0, like - 1)
        if (prev === DISLIKE) dislike = Math.max(0, dislike - 1)
        if (target === LIKE) like += 1; else dislike += 1
      }
      return { ...c, votes, likeCount: like, dislikeCount: dislike }
    }))
    try {
      await toggleReaction(bookId, comment.id, user.uid, target)
    } catch (e) {
      console.error(e)
      showToast?.('Амал иҷро нашуд. Боз кӯшиш кунед.', 'error')
    } finally {
      setPending((p) => { const n = { ...p }; delete n[comment.id]; return n })
    }
  }

  const handleReply = (comment) => {
    if (!requireUser('Барои ҷавоб додан ворид шавед')) return
    setComposer({ mode: 'reply', target: comment })
  }

  const confirmDelete = async () => {
    try {
      await deleteCommentWithReplies(bookId, toDelete.id)
      showToast?.('Шарҳ нест карда шуд', 'success')
    } catch (e) {
      console.error(e)
      showToast?.('Нест карда нашуд. Боз кӯшиш кунед.', 'error')
    }
    setToDelete(null)
  }

  const shown = threads.slice(0, limit)

  return (
    <section className="bc" aria-labelledby="bc-title">
      <div className="bc-head">
        <h2 id="bc-title">Шарҳҳо{total > 0 && <span className="bc-count">{total}</span>}</h2>
      </div>

      <div className="bc-card bc-summary">
        <div className="bc-score">
          <strong>{average.toFixed(1)}</strong>
          <Stars value={average} size={15} />
          <span>{ratingCount > 0 ? `${ratingCount} баҳо` : 'Ҳанӯз баҳо нест'}</span>
        </div>
        <div className="bc-bars" aria-hidden="true">
          {[5, 4, 3, 2, 1].map((n) => (
            <div className="bc-bar" key={n}>
              <span>{n}</span>
              <i><b style={{ width: dist.n ? `${(dist.counts[n - 1] / dist.n) * 100}%` : '0%' }} /></i>
            </div>
          ))}
        </div>
        <div className="bc-cta">
          {myReview ? (
            <>
              <span className="bc-cta-label">Баҳои шумо</span>
              <Stars value={Number(myReview.rating)} size={26} onPick={() => setComposer({ mode: 'edit', target: myReview })} label="Баҳои шумо" />
              <button type="button" className="bc-write" onClick={() => setComposer({ mode: 'edit', target: myReview })}>{I.edit}Таҳрири шарҳи ман</button>
            </>
          ) : (
            <>
              <span className="bc-cta-label">Китобро баҳо диҳед</span>
              <Stars value={0} size={30} onPick={(n) => startReview(n)} label="Баҳо додан" />
              <button type="button" className="bc-write" onClick={() => startReview(0)}>{I.chat}Навиштани шарҳ</button>
            </>
          )}
        </div>
      </div>

      {all === null && !failed && (
        <div className="bc-card bc-list">
          {[0, 1].map((i) => (
            <div className="bc-item bc-skel" key={i}><span className="bc-avatar" /><div className="bc-body"><i /><i /><i /></div></div>
          ))}
        </div>
      )}

      {failed && <p className="bc-empty">Шарҳҳо бор нашуданд. Интернетро санҷед.</p>}

      {all !== null && threads.length === 0 && (
        <div className="bc-empty-card">
          <div className="bc-empty-icon">{I.chat}</div>
          <strong>Ҳанӯз шарҳ нест</strong>
          <span>Аввалин шуда фикри худро дар бораи ин китоб нависед.</span>
        </div>
      )}

      {shown.length > 0 && (
        <div className="bc-card bc-list">
          {shown.map((t) => {
            const showAll = openReplies[t.id]
            const replies = showAll ? t.replies : t.replies.slice(0, 1)
            return (
              <div className="bc-thread" key={t.id}>
                <CommentItem comment={t} user={user} onReact={handleReact} onReply={handleReply} onEdit={(c) => setComposer({ mode: 'edit', target: c })} onDelete={(c) => setToDelete(c)} />
                {replies.length > 0 && (
                  <div className="bc-replies">
                    {replies.map((r) => (
                      <CommentItem key={r.id} comment={r} isReply user={user} onReact={handleReact} onReply={handleReply} onEdit={(c) => setComposer({ mode: 'edit', target: c })} onDelete={(c) => setToDelete(c)} />
                    ))}
                    {t.replies.length > 1 && (
                      <button type="button" className="bc-toggle-replies" onClick={() => setOpenReplies((s) => ({ ...s, [t.id]: !showAll }))}>
                        {showAll ? 'Пинҳон кардани ҷавобҳо' : `Ҳамаи ${t.replies.length} ҷавобро дидан`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {threads.length > limit && (
        <button type="button" className="bc-all" onClick={() => setLimit((l) => l + 10)}>
          Шарҳҳои бештар ({threads.length - limit})
        </button>
      )}

      {composer && (
        <Composer
          mode={composer.mode}
          target={composer.target}
          initialRating={composer.rating}
          user={user}
          onClose={() => setComposer(null)}
          onSubmit={handleSubmit}
        />
      )}
      {toDelete && (
        <ConfirmDelete
          hasReplies={isRootComment(toDelete) && threads.find((t) => t.id === toDelete.id)?.replies.length > 0}
          onCancel={() => setToDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  )
}

export default BookComments
