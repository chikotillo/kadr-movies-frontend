import { supabase } from './supabaseClient'

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data
}

// список разработчиков открыт всем: нужен для значков «Автор»
export async function loadDevelopers() {
  const { data, error } = await supabase.from('developers').select('user_id, title')
  if (error) throw error
  return Object.fromEntries(data.map((d) => [d.user_id, d.title]))
}

export const devStats = () => rpc('dev_stats')
export const devDeleteReview = (rid) => rpc('dev_delete_review', { rid })
export const devRecentLog = () => rpc('dev_recent_log')
export const devUpdateMovie = (mid, f) =>
  rpc('dev_update_movie', {
    mid,
    new_title_ru: f.title_ru,
    new_overview_ru: f.overview_ru,
    new_poster_url: f.poster_url,
    new_trailer: f.trailer,
  })

// из обычной ссылки YouTube достаёт 11-символьный ID
export function youtubeIdFrom(text) {
  const s = (text ?? '').trim()
  if (!s) return ''
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/)
  return m ? m[1] : s
}