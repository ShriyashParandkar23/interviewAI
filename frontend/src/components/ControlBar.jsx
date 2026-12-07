import {
  CallEndIcon,
  CameraIcon,
  CameraOffIcon,
  MicIcon,
  MicOffIcon,
} from './CallIcons.jsx'

export default function ControlBar({
  isMicOn,
  isCameraOn,
  onToggleMic,
  onToggleCamera,
  onEnd,
}) {
  return (
    <div className="control-bar">
      <button
        type="button"
        className={`control-btn ${isMicOn ? '' : 'control-btn-off'}`}
        onClick={onToggleMic}
        aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
        title={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
        aria-pressed={!isMicOn}
      >
        {isMicOn ? <MicIcon /> : <MicOffIcon />}
      </button>

      <button
        type="button"
        className={`control-btn ${isCameraOn ? '' : 'control-btn-off'}`}
        onClick={onToggleCamera}
        aria-label={isCameraOn ? 'Turn off camera' : 'Turn on camera'}
        title={isCameraOn ? 'Turn off camera' : 'Turn on camera'}
        aria-pressed={!isCameraOn}
      >
        {isCameraOn ? <CameraIcon /> : <CameraOffIcon />}
      </button>

      <span className="control-bar-divider" aria-hidden="true" />

      <button
        type="button"
        className="control-btn control-btn-end"
        onClick={onEnd}
        aria-label="End interview"
        title="End interview"
      >
        <CallEndIcon />
      </button>
    </div>
  )
}
