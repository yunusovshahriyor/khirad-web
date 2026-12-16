import '../styles/Notifications.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileNotifications from './MobileNotifications'

const DesktopNotifications = () => {
  const notifications = [
    {
      id: 1,
      title: 'Сухан дунёро дигар мекунад',
      description: 'Шумо дар даст роҳнамои нав оид ба муоширати воқеан муассир доред. Ҳар кас, к...',
      date: '12.10.2025 10:55',
      banner: '/api/placeholder/400/200',
      isNew: true,
    },
    {
      id: 2,
      title: 'Баъд аз сесолагӣ дер мешавад',
      description: 'Муаллифи ин китоби дилписанд бар ин ақида аст, ки тифлон қобилияти ёд гирифтани ҳама...',
      date: '27.09.2025 01:01',
      banner: '/api/placeholder/400/200',
      isNew: false,
    },
    {
      id: 3,
      title: 'Бемории худро дӯст дор',
      description: '"Бемории худро дӯст дор" нахуст китоби силсилаасарҳои равоншинос ва табиби соҳи...',
      date: '27.09.2025 01:00',
      banner: '/api/placeholder/400/200',
      isNew: false,
    },
  ]

  return (
    <div className="notifications-page">
      <div className="notifications-header">
        <h1>Огоҳиҳо</h1>
      </div>

      <div className="notifications-list">
        {notifications.map((notification) => (
          <div key={notification.id} className="notification-card">
            <div className="notification-banner">
              <img src={notification.banner} alt={notification.title} />
              {notification.isNew && (
                <div className="new-badge">
                  <span className="badge-label">КИТОБИ НАВ</span>
                  <span className="badge-action">ҳоло БИХОНЕД</span>
                </div>
              )}
            </div>
            <div className="notification-content">
              <div className="notification-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                </svg>
              </div>
              <div className="notification-text">
                <h3 className="notification-title">{notification.title}</h3>
                <p className="notification-description">{notification.description}</p>
                <p className="notification-date">{notification.date}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const Notifications = () => (useIsMobile() ? <MobileNotifications /> : <DesktopNotifications />)

export default Notifications


