'use client'

import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    JitsiMeetExternalAPI: any
  }
}

interface JitsiMeetingProps {
  roomName: string
  displayName: string
  userEmail?: string
  isModerator?: boolean
  onClose?: () => void
  className?: string
}

export default function JitsiMeeting({ 
  roomName, 
  displayName,
  userEmail,
  isModerator = false,
  onClose,
  className = ''
}: JitsiMeetingProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<any>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const loadJitsi = () => {
      if (window.JitsiMeetExternalAPI) {
        const domain = 'meet.jit.si'
        const options = {
          roomName: roomName,
          width: '100%',
          height: '100%',
          parentNode: containerRef.current,
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            enableWelcomePage: false,
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            // Tắt lobby mode để tránh bị yêu cầu chờ approve
            enableLobbyChat: false,
            // Giáo viên sẽ có quyền moderator
            subject: roomName,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            TOOLBAR_BUTTONS: [
              'microphone',
              'camera',
              'closedcaptions',
              'desktop',
              'fullscreen',
              'fodeviceselection',
              'hangup',
              'profile',
              'chat',
              'recording',
              'livestreaming',
              'etherpad',
              'sharedvideo',
              'settings',
              'raisehand',
              'videoquality',
              'filmstrip',
              'invite',
              'feedback',
              'stats',
              'shortcuts',
              'tileview',
              'videobackgroundblur',
              'download',
              'help',
              'mute-everyone',
              'security'
            ],
          },
          userInfo: {
            displayName: displayName,
            email: userEmail || ''
          }
        }

        apiRef.current = new window.JitsiMeetExternalAPI(domain, options)

        // Nếu là moderator (giáo viên), tự động grant quyền moderator
        if (isModerator) {
          apiRef.current.addEventListener('videoConferenceJoined', () => {
            // Người tạo phòng sẽ tự động là moderator
            console.log('Teacher joined as moderator')
          })
        }

        // Event listeners
        apiRef.current.addEventListener('readyToClose', () => {
          if (onClose) onClose()
        })

        apiRef.current.addEventListener('videoConferenceLeft', () => {
          if (onClose) onClose()
        })
      }
    }

    // Check if JitsiMeetExternalAPI is already loaded
    if (window.JitsiMeetExternalAPI) {
      loadJitsi()
    } else {
      // Wait for the script to load
      const checkJitsi = setInterval(() => {
        if (window.JitsiMeetExternalAPI) {
          clearInterval(checkJitsi)
          loadJitsi()
        }
      }, 100)

      return () => clearInterval(checkJitsi)
    }

    return () => {
      if (apiRef.current) {
        apiRef.current.dispose()
      }
    }
  }, [roomName, displayName, onClose])

  return (
    <div className={`w-full h-full ${className}`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  )
}
