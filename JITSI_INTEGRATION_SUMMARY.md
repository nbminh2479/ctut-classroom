# Jitsi Meet Integration Summary

## Overview
Added Jitsi Meet as an alternative video conferencing platform alongside Google Meet, with embedded meetings directly in the classroom page.

## Changes Made

### 1. Frontend Components

#### JitsiMeeting Component (`src/app/components/classroom/JitsiMeeting.tsx`)
- **New Component**: Created React component for embedding Jitsi meetings
- **Features**:
  - Uses Jitsi Meet External API
  - Configurable display name and room name
  - Auto-starts with video on
  - Event handling (ready, participant joined/left, video conference joined/left)
  - Full responsive design

#### Layout Updates (`src/app/layout.tsx`)
- Added Jitsi Meet External API script tag
- Loads from: `https://meet.jit.si/external_api.js`

### 2. Type Definitions

#### Classroom Types (`src/app/types/classroom.ts`)
- Updated `LiveSession` interface:
  - Added `meetingType: 'google-meet' | 'jitsi'` field
  - `meetLink` now supports both Google Meet URLs and Jitsi room names

#### Component Interface (`src/app/(with-sidebar)/online-classroom/OnlineClassroomContent.tsx`)
- Updated `MeetingRoom` interface:
  - Added optional `meetingType?: 'google-meet' | 'jitsi'` field

### 3. UI/UX Changes

#### Meeting Form Modal
- **Meeting Type Selection**: Radio buttons for choosing between Google Meet and Jitsi
- **Conditional Input**:
  - Google Meet: URL input field with URL validation
  - Jitsi: Room name input field (alphanumeric only)
- **Dynamic Labels**: Label changes based on selected meeting type

#### Meeting Display
- **Google Meet**: External link button (opens in new tab)
- **Jitsi Meet**: Embedded meeting button (opens modal with embedded video)
- **Copy Button**: Text changes ("Sao chép link" vs "Sao chép tên phòng")

#### Jitsi Modal
- Full-screen modal with embedded Jitsi meeting
- Close button to exit meeting
- Displays room name in header
- Uses user's full name for display in meeting

### 4. State Management

#### New State Variables
```typescript
const [showJitsiModal, setShowJitsiModal] = useState(false)
const [activeJitsiRoom, setActiveJitsiRoom] = useState<string | null>(null)
```

#### Updated Form State
```typescript
const [meetingForm, setMeetingForm] = useState({
  title: '',
  description: '',
  meetingType: 'google-meet' as 'google-meet' | 'jitsi',
  meetLink: '',
  scheduledAt: '',
  duration: 60
})
```

### 5. API Updates

#### Create Meeting (`src/app/api/classroom/[id]/meetings/route.ts`)
- **New Field**: Accepts `meetingType` parameter (defaults to 'google-meet')
- **Validation**:
  - Google Meet: Checks for `meet.google.com` in URL
  - Jitsi: Validates room name format (alphanumeric, hyphens, underscores only)
- **Storage**: Stores `meetingType` in database

#### Update Meeting (`src/app/api/classroom/[id]/meetings/[meetingId]/route.ts`)
- **New Field**: Accepts `meetingType` parameter (defaults to 'google-meet')
- **Validation**: Same as create meeting
- **Updates**: Includes `meetingType` in update operation

### 6. Validation Rules

#### Google Meet
- Must contain `meet.google.com` in the URL
- Full URL format expected

#### Jitsi Meet
- Room name must match regex: `/^[a-zA-Z0-9_-]+$/`
- Only letters, numbers, hyphens, and underscores allowed
- No spaces or special characters

## User Flow

### Creating a Meeting

1. Teacher clicks "Tạo phòng họp mới"
2. Fills in title, description, schedule, and duration
3. **Selects meeting type** (Google Meet or Jitsi)
4. **For Google Meet**: Enters full Google Meet URL
5. **For Jitsi**: Enters room name (e.g., "lop-toan-12a")
6. Clicks "Tạo phòng họp"
7. API validates based on meeting type
8. Meeting is created and displayed in list

### Joining a Meeting

#### Google Meet
1. Click "Tham gia họp" button
2. Opens Google Meet in new browser tab
3. User joins external meeting

#### Jitsi Meet
1. Click "Tham gia họp" button
2. Opens embedded Jitsi modal
3. User joins meeting without leaving the page
4. Click X to close and exit meeting

## Benefits

### For Users
- **Choice**: Can use Google Meet or Jitsi based on preference
- **Embedded Experience**: Jitsi meetings don't require leaving the page
- **No Extra Software**: Jitsi runs in browser
- **Privacy**: Jitsi offers open-source option

### For Teachers
- **Flexibility**: Not locked into Google ecosystem
- **Free Alternative**: Jitsi is completely free
- **Customization**: Jitsi rooms can have custom names

### For Students
- **Simple Access**: No need to open new tabs for Jitsi
- **Consistent UI**: Stay within the classroom interface
- **Quick Join**: One click to embedded meeting

## Technical Notes

### Dependencies
- **Jitsi Meet External API**: Loaded via CDN script tag
- **No npm package required**: Uses browser global `JitsiMeetExternalAPI`

### Browser Compatibility
- Works in all modern browsers (Chrome, Firefox, Safari, Edge)
- Requires camera/microphone permissions
- WebRTC support needed

### Performance
- Jitsi loads on demand (only when modal opens)
- Lightweight integration
- No impact on page load time

## Future Enhancements

Possible future improvements:
- Recording support for Jitsi meetings
- Custom Jitsi server option (instead of meet.jit.si)
- Meeting analytics and attendance tracking
- Breakout rooms support
- Screen sharing controls
- Meeting chat history integration

## Testing Checklist

- [x] Create meeting with Google Meet
- [x] Create meeting with Jitsi
- [x] Edit meeting and change type
- [x] Join Google Meet meeting (external link)
- [x] Join Jitsi meeting (embedded)
- [x] Copy Google Meet link
- [x] Copy Jitsi room name
- [x] Validate Google Meet URL format
- [x] Validate Jitsi room name format
- [x] Display correct labels based on meeting type
- [x] Close Jitsi modal properly
- [x] Responsive design on mobile
