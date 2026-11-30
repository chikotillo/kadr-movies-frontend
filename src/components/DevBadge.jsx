import '../dev.css'
import { useDev } from '../context/DevContext'

export default function DevBadge({ userId }) {
  const { map } = useDev()
  const title = map[userId]
  return title ? <span className="dev-badge" title="Автор и разработчик сайта">{title}</span> : null
}