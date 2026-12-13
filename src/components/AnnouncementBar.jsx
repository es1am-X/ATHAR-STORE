import { useCatalog } from '../lib/catalog'
import { safeLink } from '../lib/util'

export default function AnnouncementBar() {
  const { announcement } = useCatalog()
  if (!announcement || !announcement.enabled || !announcement.text) return null
  const href = safeLink(announcement.link)
  return <div className="ann" role="status">{href ? <a href={href} target={href.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">{announcement.text}</a> : announcement.text}</div>
}
