'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { 
  MdChevronLeft, 
  MdChevronRight, 
  MdCalendarToday, 
  MdTimer, 
  MdAssignment, 
  MdAccessTime, 
  MdPlayArrow, 
  MdFilterList, 
  MdRefresh,
  MdClass
} from 'react-icons/md'
import { useAuth } from '@/app/contexts/authContext'

interface Test {
  id: string
  title: string
  description: string
  duration: number
  totalQuestions: number
  maxAttempts: number
  startDate: string | null
  endDate: string | null
  classroomName: string
  classroomSubject: string
  assignedClassId: string
}

export default function ExamSchedulePage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [tests, setTests] = useState<Test[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date())
  const [activeTab, setActiveTab] = useState<'ongoing' | 'upcoming' | 'overdue'>('ongoing')

  // Verify access
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-100">
        <div className="text-gray-500">Đang tải...</div>
      </div>
    )
  }

  if (user && user.role !== 'student') {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
  }

  // Fetch student exam schedule
  const fetchSchedule = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/student/exam-schedule')
      if (response.ok) {
        const data = await response.json()
        setTests(data.tests || [])
      } else {
        console.error('Failed to fetch exam schedule:', response.statusText)
      }
    } catch (error) {
      console.error('Error fetching exam schedule:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user?.role === 'student') {
      fetchSchedule()
    }
  }, [user])

  // Helper to determine exam status
  const getExamStatus = (test: Test) => {
    const now = new Date()
    const start = test.startDate ? new Date(test.startDate) : null
    const end = test.endDate ? new Date(test.endDate) : null

    if (start && now < start) {
      return 'upcoming'
    }
    if (end && now > end) {
      return 'overdue'
    }
    return 'ongoing'
  }

  // Group tests by status
  const categorizedTests = useMemo(() => {
    const ongoing: Test[] = []
    const upcoming: Test[] = []
    const overdue: Test[] = []

    tests.forEach(test => {
      const status = getExamStatus(test)
      if (status === 'ongoing') ongoing.push(test)
      else if (status === 'upcoming') upcoming.push(test)
      else overdue.push(test)
    })

    return { ongoing, upcoming, overdue }
  }, [tests])

  // Filter tests by selected date
  const filteredTestsByDate = useMemo(() => {
    if (!selectedDate) return null
    return tests.filter(test => {
      if (!test.startDate) return false
      const startDateObj = new Date(test.startDate)
      return startDateObj.getDate() === selectedDate.getDate() &&
             startDateObj.getMonth() === selectedDate.getMonth() &&
             startDateObj.getFullYear() === selectedDate.getFullYear()
    })
  }, [tests, selectedDate])

  // Calendar dates computation
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth()
    
    // First day of current month
    const firstDayOfMonth = new Date(year, month, 1)
    // Day of the week of first day (0=Sun, 1=Mon, ..., 6=Sat). Map Monday to 0
    let firstDayIndex = (firstDayOfMonth.getDay() + 6) % 7

    const days = []

    // Previous month padding
    const prevMonth = new Date(year, month, 0)
    const prevMonthDays = prevMonth.getDate()
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthDays - i),
        isCurrentMonth: false
      })
    }

    // Current month days
    const currentMonthDays = new Date(year, month + 1, 0).getDate()
    for (let i = 1; i <= currentMonthDays; i++) {
      days.push({
        date: new Date(year, month, i),
        isCurrentMonth: true
      })
    }

    // Next month padding to fill grid (42 cells = 6 weeks)
    const totalCells = 42
    const nextPadding = totalCells - days.length
    for (let i = 1; i <= nextPadding; i++) {
      days.push({
        date: new Date(year, month + 1, i),
        isCurrentMonth: false
      })
    }

    return days
  }, [currentMonth])

  // Get tests starting on a specific day
  const getTestsForDay = (date: Date) => {
    return tests.filter(test => {
      if (!test.startDate) return false
      const start = new Date(test.startDate)
      return start.getDate() === date.getDate() &&
             start.getMonth() === date.getMonth() &&
             start.getFullYear() === date.getFullYear()
    })
  }

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
  }

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
  }

  const handleToday = () => {
    setCurrentMonth(new Date())
    setSelectedDate(new Date())
  }

  const clearDateFilter = () => {
    setSelectedDate(null)
  }

  const formatTime = (dateStr: string | null) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const isSameDay = (d1: Date, d2: Date | null) => {
    if (!d2) return false
    return d1.getDate() === d2.getDate() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getFullYear() === d2.getFullYear()
  }

  if (!user || user.role !== 'student') {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
  }

  return (
    <div className="min-h-screen lg:h-screen lg:min-h-0 lg:overflow-hidden bg-gradient-to-br from-slate-100 to-blue-50 p-4 md:p-6 lg:p-8 flex flex-col">
      <div className="max-w-7xl mx-auto w-full lg:flex-1 lg:flex lg:flex-col lg:min-h-0">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 flex-shrink-0">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">
              Lịch thi cá nhân
            </h1>
            <p className="text-slate-600 mt-1">
              Xem và tham gia các kỳ kiểm tra được sắp xếp theo thời gian biểu của lớp học
            </p>
          </div>
          
          <button
            onClick={fetchSchedule}
            className="flex items-center gap-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl shadow-sm transition font-medium self-start md:self-auto"
          >
            <MdRefresh size={18} className={loading ? 'animate-spin' : ''} />
            Làm mới
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20 bg-white/50 backdrop-blur-sm rounded-3xl border shadow-sm">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <span className="ml-4 text-slate-600 font-medium">Đang tải lịch thi...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 lg:flex-1 lg:min-h-0">
            
            {/* Left Side: Calendar View (Takes 5 columns on desktop) */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-6 flex flex-col h-fit flex-shrink-0">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <MdCalendarToday className="text-blue-600" size={22} />
                  {currentMonth.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}
                </h2>
                
                <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                  <button
                    onClick={handlePrevMonth}
                    className="p-2 hover:bg-white rounded-lg text-slate-700 hover:shadow-sm transition"
                    title="Tháng trước"
                  >
                    <MdChevronLeft size={20} />
                  </button>
                  <button
                    onClick={handleToday}
                    className="px-3 py-1 hover:bg-white rounded-lg text-xs font-semibold text-slate-700 hover:shadow-sm transition"
                  >
                    Hôm nay
                  </button>
                  <button
                    onClick={handleNextMonth}
                    className="p-2 hover:bg-white rounded-lg text-slate-700 hover:shadow-sm transition"
                    title="Tháng sau"
                  >
                    <MdChevronRight size={20} />
                  </button>
                </div>
              </div>

              {/* Days header */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-400 mb-2">
                <span>T2</span>
                <span>T3</span>
                <span>T4</span>
                <span>T5</span>
                <span>T6</span>
                <span>T7</span>
                <span className="text-red-500">CN</span>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((day, idx) => {
                  const testsOnDay = getTestsForDay(day.date)
                  const isSelected = isSameDay(day.date, selectedDate)
                  const isCurrent = isSameDay(day.date, new Date())
                  
                  // Color dot matching exam urgency
                  let dotColor = null
                  if (testsOnDay.length > 0) {
                    const statuses = testsOnDay.map(t => getExamStatus(t))
                    if (statuses.includes('ongoing')) {
                      dotColor = 'bg-green-500' // Green for active exam
                    } else if (statuses.includes('upcoming')) {
                      dotColor = 'bg-blue-500'  // Blue for upcoming
                    } else {
                      dotColor = 'bg-slate-400'  // Grey/Red for expired
                    }
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedDate(day.date)}
                      className={`
                        aspect-square flex flex-col justify-between items-center p-1.5 rounded-2xl relative transition-all group
                        ${day.isCurrentMonth ? 'text-slate-800' : 'text-slate-300'}
                        ${isSelected 
                          ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 scale-105 z-10' 
                          : 'hover:bg-slate-50'
                        }
                        ${isCurrent && !isSelected ? 'border border-blue-500 font-semibold' : ''}
                      `}
                    >
                      <span className="text-sm mt-0.5">{day.date.getDate()}</span>
                      
                      {/* Exam dot indicator */}
                      {dotColor && (
                        <span className={`
                          w-1.5 h-1.5 rounded-full mb-1 transition-transform group-hover:scale-125
                          ${isSelected ? 'bg-white' : dotColor}
                        `} />
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Status explanation legend */}
              <div className="mt-6 pt-6 border-t border-slate-100 flex justify-around text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                  <span>Đang diễn ra</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <span>Sắp diễn ra</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                  <span>Đã hết hạn</span>
                </div>
              </div>
            </div>

            {/* Right Side: Status & List View (Takes 7 columns on desktop) */}
            <div className="lg:col-span-7 flex flex-col gap-6 lg:h-full lg:min-h-0">
              
              {/* Header inside List side */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-6 flex flex-col lg:h-full lg:min-h-0 flex-1">
                
                {selectedDate ? (
                  /* Date-filtered header */
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-800">
                        Lịch thi ngày {formatDate(selectedDate.toISOString())}
                      </h3>
                      <p className="text-sm text-slate-500 mt-0.5">
                        Có {filteredTestsByDate?.length || 0} bài thi được lên lịch ngày này
                      </p>
                    </div>
                    <button
                      onClick={clearDateFilter}
                      className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-blue-600 px-3.5 py-2 rounded-xl transition"
                    >
                      Xem tất cả
                    </button>
                  </div>
                ) : (
                  /* Status Tabs selector */
                  <div className="border-b border-slate-200 pb-1 mb-4 flex-shrink-0">
                    <div className="flex gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-1">
                      {[
                        { id: 'ongoing', label: 'Đang diễn ra', count: categorizedTests.ongoing.length, color: 'green' },
                        { id: 'upcoming', label: 'Sắp diễn ra', count: categorizedTests.upcoming.length, color: 'blue' },
                        { id: 'overdue', label: 'Đã quá hạn', count: categorizedTests.overdue.length, color: 'slate' }
                      ].map(tab => (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id as any)}
                          className={`
                            pb-3 text-sm font-semibold border-b-2 transition relative flex items-center gap-2
                            ${activeTab === tab.id 
                              ? 'border-blue-600 text-blue-600 font-bold' 
                              : 'border-transparent text-slate-500 hover:text-slate-800'
                            }
                          `}
                        >
                          {tab.label}
                          <span className={`
                            px-2 py-0.5 rounded-full text-xxs font-bold
                            ${activeTab === tab.id
                              ? `bg-blue-100 text-blue-700`
                              : `bg-slate-100 text-slate-500`
                            }
                          `}>
                            {tab.count}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Exams List */}
                <div className="space-y-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-1">
                  {(() => {
                    const listToRender = selectedDate 
                      ? filteredTestsByDate || []
                      : categorizedTests[activeTab]

                    if (listToRender.length === 0) {
                      return (
                        <div className="text-center py-12 text-slate-400 flex flex-col items-center justify-center">
                          <MdAssignment size={48} className="text-slate-200 mb-3" />
                          <p className="font-semibold text-slate-500">Không có bài kiểm tra nào</p>
                          <p className="text-xs text-slate-400 mt-1">
                            {selectedDate 
                              ? 'Chọn một ngày khác trên lịch hoặc nhấp "Xem tất cả" để xem thêm'
                              : 'Các bài thi mới sẽ hiển thị tại đây khi giáo viên chỉ định'
                            }
                          </p>
                        </div>
                      )
                    }

                    return listToRender.map(test => {
                      const examStatus = getExamStatus(test)
                      const isOngoing = examStatus === 'ongoing'
                      const isUpcoming = examStatus === 'upcoming'
                      const isOverdue = examStatus === 'overdue'

                      return (
                        <div 
                          key={test.id} 
                          className="bg-slate-50 hover:bg-slate-100/70 border border-slate-100 hover:border-slate-200 rounded-2xl p-5 transition flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              <h4 className="font-bold text-slate-800 text-base">
                                {test.title}
                              </h4>
                              <span className={`
                                px-2 py-0.5 rounded-full text-xxs font-bold uppercase
                                ${isOngoing ? 'bg-green-100 text-green-700' : ''}
                                ${isUpcoming ? 'bg-blue-100 text-blue-700' : ''}
                                ${isOverdue ? 'bg-slate-200 text-slate-700' : ''}
                              `}>
                                {isOngoing ? 'Đang mở' : isUpcoming ? 'Sắp mở' : 'Đã quá hạn'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-3">
                              <MdClass className="text-slate-400" />
                              <span>Lớp: {test.classroomName}</span>
                              {test.classroomSubject && (
                                <span className="text-slate-300">| Môn: {test.classroomSubject}</span>
                              )}
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs text-slate-500 bg-white p-3 rounded-xl border border-slate-100">
                              <div className="flex items-center gap-1.5">
                                <MdTimer className="text-blue-500" size={16} />
                                <span>{test.duration} phút</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <MdAssignment className="text-green-500" size={16} />
                                <span>{test.totalQuestions} câu hỏi</span>
                              </div>
                              {test.startDate && (
                                <div className="col-span-2 md:col-span-1 flex items-center gap-1.5">
                                  <MdAccessTime className="text-purple-500" size={16} />
                                  <span>{formatTime(test.startDate)} - {formatDate(test.startDate)}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end">
                            {isOngoing ? (
                              <button
                                onClick={() => router.push(`/take-test/${test.id}`)}
                                className="w-full md:w-auto bg-green-600 hover:bg-green-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-lg shadow-green-100 hover:shadow-xl transition flex items-center justify-center gap-1.5"
                              >
                                <MdPlayArrow size={18} />
                                Vào thi
                              </button>
                            ) : isUpcoming ? (
                              <button
                                disabled
                                className="w-full md:w-auto bg-blue-100 text-blue-500 font-semibold px-5 py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                              >
                                Chưa đến giờ
                              </button>
                            ) : (
                              <button
                                disabled
                                className="w-full md:w-auto bg-slate-200 text-slate-500 font-semibold px-5 py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                              >
                                Đã khóa đề
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })
                  })()}
                </div>
              </div>
            </div>
            
          </div>
        )}
      </div>
    </div>
  )
}
