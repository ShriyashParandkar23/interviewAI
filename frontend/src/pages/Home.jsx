import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import './Home.css'

function Icon({ d, className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  )
}

function BrandMark() {
  return (
    <svg
      className="mono-brand-mark"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M7.5 10v4M12 7v10M16.5 10v4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

const ICONS = {
  target:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  resume:
    'M7.5 3.75h6.19c.4 0 .78.16 1.06.44l2.56 2.56c.28.28.44.66.44 1.06V19.5a1.5 1.5 0 0 1-1.5 1.5H7.5a1.5 1.5 0 0 1-1.5-1.5V5.25a1.5 1.5 0 0 1 1.5-1.5Zm1.5 8.25h6m-6 3.75h6M13.5 4.5v3a1.5 1.5 0 0 0 1.5 1.5h3',
  mic: 'M12 14.25a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5.25a3 3 0 0 0 3 3Zm-6-3a6 6 0 0 0 12 0M12 17.25v3m-3 0h6',
  sparkle:
    'M12 2.5c.3 0 .57.2.65.5l1.2 4.16a4.5 4.5 0 0 0 3.06 3.06l4.16 1.2c.3.08.5.35.5.65s-.2.57-.5.65l-4.16 1.2a4.5 4.5 0 0 0-3.06 3.06l-1.2 4.16a.68.68 0 0 1-1.3 0l-1.2-4.16a4.5 4.5 0 0 0-3.06-3.06l-4.16-1.2a.68.68 0 0 1 0-1.3l4.16-1.2a4.5 4.5 0 0 0 3.06-3.06l1.2-4.16c.08-.3.35-.5.65-.5Z',
  history:
    'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4.5h4.5M12 8.25V12l2.5 1.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  chevron: 'm9 6 6 6-6 6',
}

const SERVICES = [
  {
    icon: 'target',
    title: 'Role-tailored questions',
    body: 'Practice curated roles, or paste any job title — the AI builds the interview around it.',
  },
  {
    icon: 'resume',
    title: 'Resume-aware interviewer',
    body: 'Upload your resume once and it references your real projects, employers, and skills.',
  },
  {
    icon: 'mic',
    title: 'Live voice & video',
    body: 'Talk over camera and mic — speech-to-text and voice replies, like a real call.',
  },
  {
    icon: 'sparkle',
    title: 'AI scorecard',
    body: 'Eight competencies rated after every session: technical depth, communication, and more.',
  },
  {
    icon: 'history',
    title: 'Session history',
    body: 'Every interview is saved to your profile with its transcript and score.',
  },
]

const EXPERTISE = [
  {
    title: 'Technical',
    body: 'Coding, system design, and deep technical rounds, tailored to the role you pick.',
  },
  {
    title: 'Behavioral',
    body: 'Teamwork, conflict, and ownership — the questions that catch people off guard.',
  },
  {
    title: 'Any role',
    body: 'Paste a job title from any listing and the AI builds the interview around it.',
  },
]

const DIFFERENTIATORS = [
  {
    title: 'Free to start',
    body: 'No credit card, no commitment — your first interview costs nothing.',
  },
  {
    title: 'Scored like a real interview',
    body: 'Eight competencies, rated by AI the moment your session ends.',
  },
  {
    title: 'Built from your resume',
    body: 'Every question grounded in the experience you actually have.',
  },
  {
    title: 'Done in ten minutes',
    body: 'One focused question at a time — no rambling, no repeats.',
  },
]

const REPORT_BARS = [
  ['Technical knowledge', 85],
  ['Problem solving', 75],
  ['Communication skills', 80],
  ['Answer relevance', 90],
  ['Depth of knowledge', 70],
  ['Confidence & clarity', 82],
]

const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'What you get', href: '#services' },
      { label: 'Interview types', href: '#expertise' },
      { label: 'Feedback report', href: '#feedback' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', to: '/login' },
      { label: 'Create account', to: '/signup' },
      { label: 'Profile', to: '/profile' },
    ],
  },
  {
    title: 'Practice',
    links: [
      { label: 'Browse roles', to: '/landing' },
      { label: 'Start an interview', to: '/signup' },
    ],
  },
]

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
}

const staggerParent = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
}

const CURRENT_YEAR = new Date().getFullYear()

export default function Home() {
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30)
    onScroll()
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const fadeTransition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <div className="home-page">
      <header className={`mono-nav${scrolled ? ' is-scrolled' : ''}`}>
        <Link to="/" className="mono-brand">
          <BrandMark />
          INTERVIEWAI
        </Link>

        <nav className="mono-nav-links">
          <a href="#services">What you get</a>
          <a href="#expertise">Interview types</a>
          <a href="#feedback">Feedback</a>
        </nav>

        <div className="mono-nav-actions">
          <Link to="/signup" className="mono-nav-cta">
            Get started
            <Icon d={ICONS.chevron} />
          </Link>
          <Link to="/login" className="mono-link-plain">
            Sign in
          </Link>
        </div>

        <button
          type="button"
          className="mono-menu-btn"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <Icon d={menuOpen ? ICONS.close : ICONS.menu} />
        </button>
      </header>

      {menuOpen && (
        <div className="mono-mobile-menu">
          <a href="#services" onClick={closeMenu}>
            What you get
          </a>
          <a href="#expertise" onClick={closeMenu}>
            Interview types
          </a>
          <a href="#feedback" onClick={closeMenu}>
            Feedback
          </a>
          <Link to="/login" onClick={closeMenu}>
            Sign in
          </Link>
          <Link to="/signup" className="mono-pill mono-pill-light" onClick={closeMenu}>
            Get started
          </Link>
        </div>
      )}

      <main>
        {/* Hero — unchanged */}
        <section className="mono-hero">
          <motion.div
            className="mono-hero-copy"
            initial="hidden"
            animate="visible"
            variants={staggerParent}
          >
            <motion.h1 variants={fadeUp} transition={fadeTransition}>
              Walk into your next interview having already done it.
            </motion.h1>
            <motion.p className="mono-hero-tag" variants={fadeUp} transition={fadeTransition}>
              AI-powered mock interviews, anytime
            </motion.p>
            <motion.div variants={fadeUp} transition={fadeTransition}>
              <Link to="/signup" className="mono-pill mono-pill-light mono-pill-lg">
                Start free interview
              </Link>
            </motion.div>
            <motion.p className="mono-hero-intro" variants={fadeUp} transition={fadeTransition}>
              InterviewAI runs a realistic, voice-driven mock interview tailored to your
              resume and target role, then scores your answers and tells you exactly what
              to improve — before it counts for real.
            </motion.p>
          </motion.div>

          <motion.div
            className="mono-hero-orb-wrap"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
          >
            <motion.div
              className="mono-hero-orb"
              animate={reduceMotion ? {} : { y: [0, -18, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.div>
        </section>

        {/* What you get */}
        <motion.section
          id="services"
          className="mono-section mono-section-light"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerParent}
        >
          <motion.span className="mono-label" variants={fadeUp} transition={fadeTransition}>
            What you get
          </motion.span>
          <motion.p className="mono-section-lede" variants={fadeUp} transition={fadeTransition}>
            Built around real interviews,{' '}
            <span className="mono-dim">not generic quizzes.</span>
          </motion.p>

          <div className="mono-card-grid">
            {SERVICES.map((s) => (
              <motion.article
                className="mono-card"
                key={s.title}
                variants={fadeUp}
                transition={fadeTransition}
                whileHover={reduceMotion ? {} : { y: -4 }}
              >
                <span className="mono-card-icon">
                  <Icon d={ICONS[s.icon]} />
                </span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </motion.article>
            ))}
          </div>
        </motion.section>

        {/* Interview types */}
        <motion.section
          id="expertise"
          className="mono-section mono-section-dark"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerParent}
        >
          <motion.span className="mono-label" variants={fadeUp} transition={fadeTransition}>
            Interview types
          </motion.span>
          <motion.h2 variants={fadeUp} transition={fadeTransition}>
            Practice for every kind{' '}
            <span className="mono-dim">of interview</span>
          </motion.h2>

          <div className="mono-columns">
            {EXPERTISE.map((e) => (
              <motion.div className="mono-column" key={e.title} variants={fadeUp} transition={fadeTransition}>
                <h3>{e.title}</h3>
                <p>{e.body}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* What makes us different */}
        <motion.section
          className="mono-section mono-section-charcoal"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerParent}
        >
          <motion.span className="mono-label" variants={fadeUp} transition={fadeTransition}>
            Why it works
          </motion.span>
          <motion.p className="mono-section-intro" variants={fadeUp} transition={fadeTransition}>
            Four things that make practice{' '}
            <span className="mono-dim">feel like the real thing.</span>
          </motion.p>

          <div className="mono-diff-grid">
            {DIFFERENTIATORS.map((d, i) => (
              <motion.div className="mono-diff-col" key={d.title} variants={fadeUp} transition={fadeTransition}>
                {i > 0 && (
                  <motion.span
                    className="mono-divider"
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    aria-hidden="true"
                  />
                )}
                <span className="mono-diff-index">{String(i + 1).padStart(2, '0')}</span>
                <h3>{d.title}</h3>
                <p>{d.body}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Sample feedback report */}
        <motion.section
          id="feedback"
          className="mono-section mono-section-light"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerParent}
        >
          <motion.span className="mono-label" variants={fadeUp} transition={fadeTransition}>
            After every session
          </motion.span>
          <motion.p className="mono-section-lede" variants={fadeUp} transition={fadeTransition}>
            See exactly{' '}
            <span className="mono-dim">where you stand.</span>
          </motion.p>

          <motion.div className="mono-report" variants={fadeUp} transition={fadeTransition}>
            {REPORT_BARS.map(([label, value]) => (
              <div className="mono-report-row" key={label}>
                <span className="mono-report-label">{label}</span>
                <div className="mono-report-track">
                  <motion.div
                    className="mono-report-fill"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${value}%` }}
                    viewport={{ once: true }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 1, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <span className="mono-report-value">{value}</span>
              </div>
            ))}
          </motion.div>
        </motion.section>

        {/* CTA band */}
        <motion.section
          className="mono-cta-band"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          variants={staggerParent}
        >
          <div className="mono-cta-inner">
            <motion.span className="mono-label" variants={fadeUp} transition={fadeTransition}>
              Begin now
            </motion.span>
            <motion.h2 variants={fadeUp} transition={fadeTransition}>
              Practice before{' '}
              <span className="mono-dim">it counts.</span>
            </motion.h2>
            <motion.p className="mono-cta-sub" variants={fadeUp} transition={fadeTransition}>
              One focused session, scored the moment it ends — so you know exactly what to
              work on next.
            </motion.p>
            <motion.div
              className="mono-btn-row"
              variants={fadeUp}
              transition={fadeTransition}
            >
              <button
                type="button"
                className="mono-pill mono-pill-light mono-pill-lg"
                onClick={() => navigate('/signup')}
              >
                Start free interview
                <Icon d={ICONS.chevron} />
              </button>
              <Link to="/login" className="mono-pill mono-pill-dark mono-pill-lg">
                Sign in
                <Icon d={ICONS.chevron} />
              </Link>
            </motion.div>
          </div>
        </motion.section>
      </main>

      <footer className="mono-footer">
        <div className="mono-footer-top">
          <div>
            <Link to="/" className="mono-brand">
              <BrandMark />
              INTERVIEWAI
            </Link>
            <p className="mono-footer-blurb">
              Realistic, voice-driven mock interviews tailored to your resume and target
              role — scored the moment you finish.
            </p>
          </div>

          <div className="mono-footer-cols">
            {FOOTER_COLUMNS.map((col) => (
              <div className="mono-footer-col" key={col.title}>
                <h3>{col.title.toUpperCase()}</h3>
                <ul>
                  {col.links.map((link) => (
                    <li key={link.label}>
                      {link.to ? (
                        <Link to={link.to}>{link.label}</Link>
                      ) : (
                        <a href={link.href}>{link.label}</a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mono-footer-bottom">
          <div className="mono-footer-meta">
            <span className="mono-footer-copy">© {CURRENT_YEAR} InterviewAI. All rights reserved.</span>
            <span className="mono-status">All systems operational</span>
          </div>
          <nav className="mono-footer-links">
            <Link to="/login">SIGN IN</Link>
            <Link to="/signup">SIGN UP</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
