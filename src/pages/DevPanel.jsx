import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import '../dev.css'
import { APP_NAME } from '../config'
import { useAuth } from '../context/AuthContext'
import { useDev } from '../context/DevContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../services/supabaseClient'
import { getHealth } from '../services/recommendationApi'
import { searchMovies, getMovieById, displayTitle } from '../services/moviesApi'
import { getLatestReviews } from '../services/socialApi'
import {
  devStats, devDeleteReview, devRecentLog, devUpdateMovie, youtubeIdFrom,
} from '../services/devApi'
import { timeAgo } from '../components/ReviewItem'
import Avatar from '../components/Avatar'
import DevBadge from '../components/DevBadge'
import Poster from '../components/Poster'
import { Loader } from '../components/Status'

const TABS = [
  { key: 'overview', label: 'Обзор' },
  { key: 'moderation', label: 'Модерация' },
  { key: 'movies', label: 'Фильмы' },
  { key: 'log', label: 'Журнал' },
]

const ACTIONS = { update_movie: 'Правка фильма', delete_review: 'Удаление сообщения' }

/* ---------- Обзор ---------- */
function Overview() {
  const toast = useToast()
  const [stats, setStats] = useState(null)
  const [sys, setSys] = useState(null)

  useEffect(() => {
    let cancelled = false
    devStats()
      .then((s) => !cancelled && setStats(s))
      .catch((e) => toast(e.message, 'error'))
    ;(async () => {
      const t0 = performance.now()
      const { error } = await supabase
        .from('movies').select('movie_id', { head: true, count: 'exact' }).limit(1)
      const db = { ok: !error, ms: Math.round(performance.now() - t0), text: error?.message }
      const t1 = performance.now()
      let api
      try {
        const data = await getHealth()
        api = { ok: true, ms: Math.round(performance.now() - t1), data }
      } catch (e) {
        api = {
          ok: false,
          text: e.message === 'API_NOT_CONFIGURED' ? 'Адрес API не задан в настройках сайта' : e.message,
        }
      }
      if (!cancelled) setSys({ db, api })
    })()
    return () => { cancelled = true }
  }, [])

  if (!stats) return <Loader />

  const pct = (n) => (stats.movies ? Math.round((n / stats.movies) * 100) : 0)
  const maxSign = Math.max(1, ...stats.signups.map((s) => s.n))
  const counters = [
    ['users', 'пользователей'], ['ratings', 'оценок'], ['reviews', 'сообщений'],
    ['favorites', 'в избранном'], ['watchlist', 'в «Посмотреть позже»'],
    ['friendships', 'дружб'], ['rooms', 'комнат рулетки'], ['messages', 'сообщений в чатах'],
  ]
  const coverage = [
    ['Постеры', stats.with_poster], ['Трейлеры', stats.with_trailer],
    ['Русские названия', stats.with_title_ru],
  ]

  return (
    <>
      <div className="stat-row">
        {counters.map(([k, label]) => (
          <div key={k} className="stat"><b>{stats[k]}</b>{label}</div>
        ))}
      </div>

      <h3>Состояние сервисов</h3>
      <div className="status-row">
        <div className="pill-card">
          <b>База данных (Supabase)</b>
          {!sys ? <span className="muted">проверка…</span> : (
            <span className={sys.db.ok ? 'pill ok' : 'pill bad'}>
              {sys.db.ok ? `работает · ${sys.db.ms} мс` : sys.db.text}
            </span>
          )}
        </div>
        <div className="pill-card">
          <b>Сервис рекомендаций (FastAPI)</b>
          {!sys ? <span className="muted">проверка…</span> : (
            <span className={sys.api.ok ? 'pill ok' : 'pill bad'}>
              {sys.api.ok ? `работает · ${sys.api.ms} мс` : sys.api.text}
            </span>
          )}
        </div>
      </div>
      {sys?.api?.ok && <pre className="kv">{JSON.stringify(sys.api.data, null, 2)}</pre>}

      <h3>Заполненность каталога ({stats.movies} фильмов)</h3>
      {coverage.map(([label, n]) => (
        <div key={label} className="bar-row">
          <span>{label}</span>
          <div className="bar"><i style={{ width: `${pct(n)}%` }} /></div>
          <span className="muted">{n} · {pct(n)}%</span>
        </div>
      ))}

      <h3>Новые регистрации за 14 дней</h3>
      {stats.signups.length === 0 ? (
        <p className="muted">За этот период новых регистраций нет.</p>
      ) : (
        <div className="hist">
          {stats.signups.map((s) => (
            <div key={s.d} className="hist-col">
              <span>{s.n}</span>
              <div className="hist-wrap"><i style={{ height: `${(s.n / maxSign) * 100}%` }} /></div>
              <span>{s.d.slice(5)}</span>
            </div>
          ))}
        </div>
      )}

      <h3>Чаще всего оценивают (пользователи сайта)</h3>
      {stats.top_rated.length === 0 ? (
        <p className="muted">Оценок пока нет.</p>
      ) : (
        stats.top_rated.map((t) => (
          <p key={t.movie_id}>
            <Link to={`/movie/${t.movie_id}`} className="link">{t.title_ru || t.title}</Link>
            <span className="muted"> · оценок: {t.n}, средняя {t.average}</span>
          </p>
        ))
      )}
    </>
  )
}

/* ---------- Модерация ---------- */
function Moderation() {
  const toast = useToast()
  const [items, setItems] = useState(null)

  useEffect(() => {
    getLatestReviews(0, 25)
      .then(setItems)
      .catch((e) => {
        toast(e.message, 'error')
        setItems([])
      })
  }, [])

  async function remove(r) {
    if (!window.confirm(`Удалить сообщение пользователя ${r.author_name}?`)) return
    try {
      await devDeleteReview(r.id)
      setItems((list) => list.filter((x) => x.id !== r.id))
      toast('Сообщение удалено')
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  if (items === null) return <Loader />
  if (items.length === 0) return <p className="muted">Сообщений пока нет.</p>

  return (
    <>
      <p className="muted">Последние публичные сообщения. Закрытые чаты комнат разработчик не видит.</p>
      {items.map((r) => (
        <article key={r.id} className="review">
          {r.movies && (
            <Link to={`/movie/${r.movies.movie_id}`} className="review-movie">
              <Poster movie={r.movies} className="rm-poster" />
            </Link>
          )}
          <div className="review-main">
            <div className="review-head">
              <Avatar userId={r.user_id} name={r.author_name} size={30} />
              <b>{r.author_name}</b>
              <span className="muted">{timeAgo(r.created_at)}</span>
              {r.spoiler && <span className="tag">спойлер</span>}
            </div>
            {r.movies && (
              <Link to={`/movie/${r.movies.movie_id}`} className="review-movie-title">
                {displayTitle(r.movies)}
              </Link>
            )}
            <p className="review-body">{r.body}</p>
            <div className="review-actions">
              <button className="remove" onClick={() => remove(r)}>Удалить как разработчик</button>
            </div>
          </div>
        </article>
      ))}
    </>
  )
}

/* ---------- Редактор фильмов ---------- */
function MoviesEditor() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [sel, setSel] = useState(null)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const text = q.trim()
    if (text.length < 2) {
      setResults([])
      return
    }
    let cancelled = false
    const t = setTimeout(() => {
      searchMovies({ q: text, sort: 'popular', pageSize: 8 })
        .then((r) => !cancelled && setResults(r.movies))
        .catch(() => !cancelled && setResults([]))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q])

  function pick(m) {
    setSel(m)
    setForm({
      title_ru: m.title_ru ?? '',
      overview_ru: m.overview_ru ?? '',
      poster_url: m.poster_url ?? '',
      trailer: m.trailer_youtube_id ?? '',
    })
    setResults([])
    setQ('')
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await devUpdateMovie(sel.movie_id, { ...form, trailer: youtubeIdFrom(form.trailer) })
      pick(await getMovieById(sel.movie_id))
      toast('Фильм обновлён')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const trailerId = form ? youtubeIdFrom(form.trailer) : ''

  return (
    <>
      <input placeholder="Найти фильм для правки…" value={q} onChange={(e) => setQ(e.target.value)} />
      {results.length > 0 && (
        <div className="pick-list">
          {results.map((m) => (
            <button key={m.movie_id} className="pick-item" onClick={() => pick(m)}>
              <Poster movie={m} className="sug-poster" />
              <span>{displayTitle(m)}<small>{m.release_year ?? ''}</small></span>
            </button>
          ))}
        </div>
      )}

      {!sel && <p className="muted">Выберите фильм через поиск выше.</p>}

      {sel && form && (
        <section className="panel">
          <h3>
            {displayTitle(sel)} <span className="muted">· id {sel.movie_id}</span>
          </h3>
          <div className="edit-grid">
            <Poster key={form.poster_url} className="dev-preview"
                    movie={{ ...sel, poster_url: form.poster_url.trim() || null }} />
            <form className="dev-form" onSubmit={save}>
              <label>Русское название
                <input value={form.title_ru} onChange={set('title_ru')} />
              </label>
              <label>Описание
                <textarea value={form.overview_ru} onChange={set('overview_ru')} />
              </label>
              <label>Ссылка на постер (https://…)
                <input value={form.poster_url} onChange={set('poster_url')} />
              </label>
              <label>Трейлер: ссылка YouTube или ID
                <input value={form.trailer} onChange={set('trailer')} />
              </label>
              {/^[A-Za-z0-9_-]{11}$/.test(trailerId) && (
                <a className="link" target="_blank" rel="noreferrer"
                   href={`https://www.youtube.com/watch?v=${trailerId}`}>
                  Проверить ролик на YouTube
                </a>
              )}
              <div><button disabled={busy}>{busy ? 'Сохраняю…' : 'Сохранить'}</button></div>
            </form>
          </div>
        </section>
      )}
    </>
  )
}

/* ---------- Журнал ---------- */
function Log() {
  const [rows, setRows] = useState(null)

  useEffect(() => {
    devRecentLog().then(setRows).catch(() => setRows([]))
  }, [])

  const describe = (r) => {
    const d = r.details ?? {}
    if (r.action === 'update_movie') return `фильм №${d.movie_id}`
    if (r.action === 'delete_review') return `автор ${d.author}: «${d.text}»`
    return ''
  }

  if (rows === null) return <Loader />
  if (rows.length === 0) return <p className="muted">Действий пока не было.</p>

  return (
    <div>
      {rows.map((r) => (
        <div key={r.id} className="log-row">
          <span className="muted">{timeAgo(r.created_at)}</span>
          <b>{ACTIONS[r.action] ?? r.action}</b>
          <span>{r.dev_name ? `${r.dev_name}: ` : ''}{describe(r)}</span>
        </div>
      ))}
    </div>
  )
}

/* ---------- Страница ---------- */
export default function DevPanel() {
  const { user, profile, loading } = useAuth()
  const { isDev, ready } = useDev()
  const [tab, setTab] = useState('overview')

  if (loading || !ready) return <Loader />
  if (!user) return <Navigate to="/login" replace />
  if (!isDev) {
    return (
      <div className="banner">
        Этот раздел доступен только разработчику сайта.{' '}
        <Link to="/" className="link">На главную</Link>
      </div>
    )
  }

  const name = profile?.username || user.email

  return (
    <>
      <h1>Панель разработчика</h1>

      <section className="dev-card">
        <Avatar userId={user.id} name={name} version={profile?.avatar_version} size={64} />
        <div>
          <h2>{name}<DevBadge userId={user.id} /></h2>
          <p className="muted">
            Автор сайта «{APP_NAME}»: интерфейс, база данных, интеграция с сервисом рекомендаций.
            Учебный проект по дисциплине «Большие данные».
          </p>
          <div className="chip-row">
            {['React', 'Vite', 'Supabase', 'PostgreSQL', 'Realtime', 'Vercel'].map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </div>
      </section>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'tab active' : 'tab'}
                  onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <Overview />}
      {tab === 'moderation' && <Moderation />}
      {tab === 'movies' && <MoviesEditor />}
      {tab === 'log' && <Log />}
    </>
  )
}