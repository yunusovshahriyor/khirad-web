import { useState } from 'react'
import '../styles/Contact.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileContact from './MobileContact'
import { addContactMessage } from '../firebase/services/contactService'

const DesktopContact = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    setSubmitStatus(null)

    try {
      // Сапт кардани маълумотҳо дар Firebase Firestore
      await addContactMessage({
        name: formData.name,
        email: formData.email,
        subject: formData.subject,
        message: formData.message
      })
      
      setSubmitStatus('success')
      setFormData({
        name: '',
        email: '',
        subject: '',
        message: ''
      })
    } catch (error) {
      console.error('Хатогии фиристодани паёми тамос:', error)
      setSubmitStatus('error')
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSubmitStatus(null), 5000)
    }
  }

  return (
    <div className="contact-page">
      <div className="contact-page-header">
        <h1 className="contact-page-title">Тамос</h1>
        <p className="contact-page-description">
          Агар саволе дошта бошед ё пешниҳоде дошта бошед, лутфан бо мо тамос гиред
        </p>
      </div>

      <div className="contact-content">
        <div className="contact-info-section">
          <div className="contact-info-card">
            <div className="contact-info-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
            </div>
            <div className="contact-info-content">
              <h3 className="contact-info-title">Email</h3>
              <p className="contact-info-text">info@khirad.tj</p>
            </div>
          </div>

          <div className="contact-info-card">
            <div className="contact-info-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
              </svg>
            </div>
            <div className="contact-info-content">
              <h3 className="contact-info-title">Телефон</h3>
              <p className="contact-info-text">+992 902550290</p>
            </div>
          </div>

          <div className="contact-info-card">
            <div className="contact-info-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
            </div>
            <div className="contact-info-content">
              <h3 className="contact-info-title">Суроға</h3>
              <p className="contact-info-text">
                Ҷумҳурии Тоҷикистон<br />
                ш. Душанбе, кӯчаи Шамси 4Б<br />
                Индекс: 734064
              </p>
            </div>
          </div>
        </div>

        <div className="contact-form-section">
          <div className="contact-form-card">
            <h2 className="contact-form-title">Фиристодани паём</h2>
            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="name" className="form-label">Ном</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Номи худро ворид кунед"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="email" className="form-label">Email</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Email-и худро ворид кунед"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="subject" className="form-label">Мавзӯъ</label>
                <input
                  type="text"
                  id="subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Мавзӯи паём"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="message" className="form-label">Паём</label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  className="form-textarea"
                  rows="6"
                  placeholder="Паёми худро нависед..."
                  required
                ></textarea>
              </div>

              {submitStatus === 'success' && (
                <div className="form-message success">
                  Паёми шумо бо муваффақият фиристода шуд!
                </div>
              )}

              {submitStatus === 'error' && (
                <div className="form-message error">
                  Хатогии фиристодани паём. Лутфан баъдтар такрор кунед.
                </div>
              )}

              <button
                type="submit"
                className="form-submit-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Дар ҳоли фиристодан...' : 'Фиристодан'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

const Contact = () => (useIsMobile() ? <MobileContact /> : <DesktopContact />)

export default Contact

