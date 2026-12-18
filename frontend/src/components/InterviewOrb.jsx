import { JarvisOrb } from 'jarvis-ai-web-animation'

/**
 * The AI interviewer's orb. One component, three moods, driven by the
 * `status` the room already computes (thinking / speaking / listening).
 *
 * The three targets are hand-tuned rather than using the package's built-in
 * state names, because the brief is specific about how each should read:
 *
 *  - speaking  : breathes, with visible movement inside. Loose shell, fast
 *                particles, bright core — it should look like it is talking.
 *  - listening : NO breathing. Steady rotation and drifting particles only,
 *                so the orb is alive but calm while the candidate talks and
 *                never competes with them for attention.
 *  - thinking  : the mood from the /states page — agitated, wide ring spread,
 *                clearly working on something.
 *
 * `breathing` is only ever on for `speaking`; that prop is what adds the
 * inhale/exhale modulation on top of the state target.
 */

const SPEAKING = {
  energy: 1.55,
  rotationSpeed: 0.52,
  particleSpeed: 1.9,
  shellRadius: 1.1,
  ringSpread: 1.15,
  filamentOpacity: 0.78,
  coreScale: 1.16,
  bloom: 1.15,
}

const LISTENING = {
  energy: 0.62,
  // The rotation is the whole point of this state: a steady, unhurried turn.
  rotationSpeed: 0.34,
  particleSpeed: 0.72,
  // Shell and core sit still — nothing here should read as a breath.
  shellRadius: 0.97,
  ringSpread: 0.8,
  filamentOpacity: 0.42,
  coreScale: 0.95,
  bloom: 0.5,
}

const THINKING = {
  energy: 1.85,
  rotationSpeed: 0.95,
  particleSpeed: 2.3,
  shellRadius: 1.04,
  ringSpread: 1.35,
  filamentOpacity: 0.85,
  coreScale: 1.05,
  bloom: 0.95,
}

const TARGETS = { speaking: SPEAKING, listening: LISTENING, thinking: THINKING }

const LABEL = {
  speaking: 'AI interviewer speaking',
  listening: 'AI interviewer listening',
  thinking: 'AI interviewer thinking',
}

export default function InterviewOrb({ status = 'listening', size = 'panel' }) {
  return (
    <JarvisOrb
      size={size}
      state={TARGETS[status] ?? LISTENING}
      palette="cyan"
      quality="auto"
      // Breathing is reserved for when the AI is talking. While it listens the
      // orb must not pulse — only turn.
      breathing={status === 'speaking'}
      breathingIntensity={1.25}
      // No pointer parallax: this is a status indicator in a live call, not
      // something to play with mid-answer.
      interactive={false}
      ariaLabel={LABEL[status] ?? LABEL.listening}
    />
  )
}
