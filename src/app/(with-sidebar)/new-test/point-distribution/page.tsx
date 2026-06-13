'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import BackButton from '@/app/components/layout/backButton'
import { Question } from '@/app/types'

function PointDistributionContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [questions, setQuestions] = useState<Question[]>([])
  const [multipleChoicePoint, setMultipleChoicePoint] = useState<string>('0.25')
  const [writingFormPoints, setWritingFormPoints] = useState<{ [key: number]: string }>({})
  const [totalPoints, setTotalPoints] = useState(10)
  const [currentTotal, setCurrentTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  // Load questions from sessionStorage
  useEffect(() => {
    const questionsData = sessionStorage.getItem('questionsForPointDistribution')
    if (questionsData) {
      const parsed = JSON.parse(questionsData)
      setQuestions(parsed)

      // Initialize writing/form points
      const initialWritingPoints: { [key: number]: string } = {}
      parsed.forEach((q: Question, index: number) => {
        if (q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM') {
          initialWritingPoints[index] = '1.00'
        }
      })
      setWritingFormPoints(initialWritingPoints)
      setIsLoading(false)
    } else {
      // No questions found, redirect back
      router.push('/new-test')
    }
  }, [router])

  // Calculate statistics
  const multipleChoiceQuestions = questions.filter(q =>
    q.type?.toUpperCase() === '1A' || q.type?.toUpperCase() === '2A'
  )
  const writingFormQuestions = questions.filter(q =>
    q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM'
  )

  // Calculate current total whenever points change
  useEffect(() => {
    const mcTotal = multipleChoiceQuestions.length * parseFloat(multipleChoicePoint || '0')
    const wfTotal = Object.values(writingFormPoints).reduce((sum, p) => sum + parseFloat(p || '0'), 0)
    // Avoid floating point errors
    const total = Math.round((mcTotal + wfTotal) * 100) / 100
    setCurrentTotal(total)
  }, [multipleChoicePoint, writingFormPoints, multipleChoiceQuestions.length])

  // Auto-distribute points
  const handleAutoDistribute = () => {
    if (questions.length === 0) return

    const mcCount = multipleChoiceQuestions.length
    const wfCount = writingFormQuestions.length

    if (wfCount === 0) {
      // Only MC questions
      const pointPerMC = totalPoints / mcCount
      setMultipleChoicePoint(pointPerMC.toFixed(2))
    } else {
      // Has writing questions - MC gets smaller points, Writing gets larger
      const mcPointsTotal = Math.min(totalPoints * 0.6, mcCount * 0.25)
      const pointPerMC = mcCount > 0 ? (mcPointsTotal / mcCount) : 0
      
      const roundedPointPerMC = Math.round(pointPerMC * 100) / 100
      setMultipleChoicePoint(roundedPointPerMC.toFixed(2))

      const remainingForWF = totalPoints - (roundedPointPerMC * mcCount)
      const pointPerWF = wfCount > 0 ? (remainingForWF / wfCount) : 0
      const roundedPointPerWF = Math.floor(pointPerWF * 100) / 100
      
      let leftover = remainingForWF - (roundedPointPerWF * wfCount)
      leftover = Math.round(leftover * 100) / 100

      const newWFPoints: { [key: number]: string } = {}
      let wfProcessed = 0
      questions.forEach((q, index) => {
        if (q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM') {
          wfProcessed++
          let pts = roundedPointPerWF
          if (wfProcessed === wfCount) {
             pts += leftover
          }
          newWFPoints[index] = pts.toFixed(2)
        }
      })
      setWritingFormPoints(newWFPoints)
    }
  }

  const handleWritingPointChange = (index: number, value: string) => {
    setWritingFormPoints(prev => ({
      ...prev,
      [index]: value
    }))
  }

  const isValid = currentTotal === totalPoints

  const handleSaveAndContinue = () => {
    if (!isValid) {
      alert(`Tổng điểm hiện tại (${currentTotal.toFixed(2)}) không bằng ${totalPoints} điểm. Vui lòng điều chỉnh.`)
      return
    }

    // Assign points to questions
    const questionsWithPoints = questions.map((q, index) => {
      if (q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM') {
        return { ...q, points: parseFloat(writingFormPoints[index] || '0') }
      } else {
        return { ...q, points: parseFloat(multipleChoicePoint || '0') }
      }
    })

    // Save to sessionStorage and navigate to config
    sessionStorage.setItem('questionsWithPoints', JSON.stringify(questionsWithPoints))
    sessionStorage.removeItem('questionsForPointDistribution')

    // Navigate back to new-test with config step
    const configType = sessionStorage.getItem('configType') || 'simple'
    router.push(`/new-test?step=config&configType=${configType}`)
  }

  const handleCancel = () => {
    sessionStorage.removeItem('questionsForPointDistribution')
    router.push('/new-test')
  }

  if (isLoading) {
    return (
      <div className="h-screen flex">
        <main className="flex-1 bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Đang tải...</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="h-screen flex">
      <main className="flex-1 bg-gradient-to-r from-slate-100 to-blue-100 p-6 mt-3 mb-3 mr-3 overflow-auto rounded-4xl shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8">
            
            {/* Header / Title Section */}
            <div className="relative flex items-center justify-center mb-6 border-b border-gray-100 pb-5">
              <div className="absolute left-0">
                <BackButton />
              </div>
              <div className="text-center">
                <h1 className="text-2xl font-bold text-blue-800 flex items-center justify-center gap-2">
                  📊 Phân bố điểm số
                </h1>
                <p className="text-sm text-gray-500 mt-0.5">
                  Thiết lập điểm số cho từng loại câu hỏi (Tổng điểm: {totalPoints} điểm)
                </p>
              </div>
            </div>

            {/* Two-Column Grid Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              
              {/* Left Column: Stats & Actions Dashboard */}
              <div className="lg:col-span-1">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 shadow-sm sticky top-4">
                  <h3 className="text-base font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <span>📋</span> Trạng thái điểm số
                  </h3>
                  
                  <div className={`rounded-xl p-4 text-center mb-4 border ${
                    isValid 
                      ? 'bg-green-50 border-green-200 text-green-800' 
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}>
                    <div className="text-xs uppercase tracking-wider font-semibold opacity-75">
                      Tổng điểm phân bố
                    </div>
                    <div className="text-3xl font-extrabold my-1">
                      {currentTotal.toFixed(2)} / {totalPoints}
                    </div>
                    <div className="text-xs flex items-center justify-center gap-1 mt-1 font-semibold">
                      {isValid ? (
                        <>
                          <span className="text-green-600">✓</span> Điểm số đã hợp lệ
                        </>
                      ) : (
                        <>
                          <span className="text-red-600">⚠️</span> Chưa đủ {totalPoints} điểm
                        </>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 text-sm text-slate-600 mb-4">
                    <div className="flex justify-between items-center bg-white px-3 py-2 rounded-lg border border-slate-100 shadow-sm">
                      <span className="font-medium">Trắc nghiệm:</span>
                      <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full text-xs">
                        {multipleChoiceQuestions.length} câu
                      </span>
                    </div>
                    <div className="flex justify-between items-center bg-white px-3 py-2 rounded-lg border border-slate-100 shadow-sm">
                      <span className="font-medium">Tự luận/Điền khuyết:</span>
                      <span className="font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full text-xs">
                        {writingFormQuestions.length} câu
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={handleAutoDistribute}
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white py-2.5 rounded-lg font-semibold transition text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    🔄 Tự động phân bổ điểm
                  </button>
                  
                  <div className="h-px bg-slate-200 my-4" />

                  <div className="space-y-2">
                    <button
                      onClick={handleSaveAndContinue}
                      disabled={!isValid}
                      className={`w-full py-2.5 rounded-lg font-semibold transition text-sm flex items-center justify-center gap-2 shadow-sm ${
                        isValid
                          ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      Lưu và tiếp tục →
                    </button>

                    <button
                      onClick={handleCancel}
                      className="w-full py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-600 rounded-lg transition text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      ❌ Hủy bỏ
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Question Points Configuration */}
              <div className="lg:col-span-3 space-y-6">
                {/* Multiple Choice Section */}
                {multipleChoiceQuestions.length > 0 && (
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 p-5 rounded-xl shadow-sm">
                    <h3 className="text-lg font-bold text-blue-800 mb-2 flex items-center gap-2">
                      ✏️ Câu trắc nghiệm ({multipleChoiceQuestions.length} câu)
                    </h3>
                    <p className="text-xs text-blue-600 mb-4">
                      Tất cả câu trắc nghiệm sẽ có cùng số điểm
                    </p>

                    <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-lg border border-blue-100 shadow-sm">
                      <label className="text-blue-800 font-semibold text-sm">Điểm mỗi câu:</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={multipleChoicePoint}
                        onChange={(e) => {
                          const value = e.target.value
                          if (value === '') {
                            setMultipleChoicePoint('')
                            return
                          }
                          const cleanValue = value.replace(',', '.')
                          if (/^\d*\.?\d*$/.test(cleanValue)) {
                            setMultipleChoicePoint(cleanValue)
                          }
                        }}
                        onBlur={(e) => {
                          const value = e.target.value.replace(',', '.')
                          const numValue = parseFloat(value)
                          if (isNaN(numValue) || numValue < 0) {
                            setMultipleChoicePoint('0')
                          } else if (numValue > totalPoints) {
                            setMultipleChoicePoint(totalPoints.toString())
                          } else {
                            setMultipleChoicePoint(numValue.toFixed(2))
                          }
                        }}
                        className="w-24 px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base font-bold text-center"
                        placeholder="0.00"
                      />
                      <span className="text-sm text-gray-500">
                        = {(multipleChoiceQuestions.length * parseFloat(multipleChoicePoint || '0')).toFixed(2)} điểm tổng
                      </span>
                    </div>

                    {/* Show sample questions */}
                    <div className="mt-4 bg-white/70 rounded-lg p-4 border border-blue-100">
                      <p className="text-xs font-semibold text-gray-600 mb-2">Ví dụ câu trắc nghiệm:</p>
                      <div className="space-y-2">
                        {multipleChoiceQuestions.slice(0, 2).map((q, idx) => (
                          <div key={idx} className="text-xs text-gray-600 border-l border-blue-300 pl-2.5 truncate">
                            <span className="font-semibold text-blue-700">Câu {idx + 1}:</span> {q.question || q.questionText}
                          </div>
                        ))}
                        {multipleChoiceQuestions.length > 2 && (
                          <p className="text-[10px] text-gray-400 italic">
                            ...và {multipleChoiceQuestions.length - 2} câu trắc nghiệm khác
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Writing/Form Section */}
                {writingFormQuestions.length > 0 && (
                  <div className="bg-gradient-to-r from-purple-50 to-fuchsia-50 border border-purple-200 p-5 rounded-xl shadow-sm">
                    <h3 className="text-lg font-bold text-purple-800 mb-2 flex items-center gap-2">
                      ✍️ Câu tự luận / Điền khuyết ({writingFormQuestions.length} câu)
                    </h3>
                    <p className="text-xs text-purple-600 mb-4">
                      Thiết lập điểm chi tiết cho từng câu hỏi tự luận
                    </p>

                    <div className="space-y-3">
                      {questions.map((q, index) => {
                        if (q.type?.toUpperCase() !== 'WRITING' && q.type?.toUpperCase() !== 'FORM') {
                          return null
                        }

                        const typeLabel = q.type?.toUpperCase() === 'WRITING' ? 'Tự luận' : 'Điền khuyết'
                        const sequenceNum = writingFormQuestions.findIndex(wfq =>
                          wfq.question === q.question
                        ) + 1

                        return (
                          <div key={index} className="bg-white rounded-lg p-3 border border-purple-100 hover:border-purple-300 transition shadow-sm">
                            <div className="flex items-start gap-4">
                              <div className="flex-shrink-0 w-16 text-center">
                                <div className="bg-purple-600 text-white rounded-lg px-2 py-0.5 font-bold text-sm">
                                  #{sequenceNum}
                                </div>
                                <div className="text-[10px] text-purple-600 mt-1 font-semibold">{typeLabel}</div>
                              </div>

                              <div className="flex-grow">
                                <p className="text-sm text-gray-800 mb-2 line-clamp-3">
                                  {q.question || q.questionText}
                                </p>
                                {q.difficulty && (
                                  <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-semibold ${
                                    q.difficulty === 'easy' ? 'bg-green-50 text-green-700 border border-green-200' :
                                    q.difficulty === 'medium' ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' :
                                    'bg-red-50 text-red-700 border border-red-200'
                                  }`}>
                                    {q.difficulty === 'easy' ? 'Dễ' : q.difficulty === 'medium' ? 'Trung bình' : 'Khó'}
                                  </span>
                                )}
                              </div>

                              <div className="flex-shrink-0">
                                <label className="text-xs text-gray-500 block mb-1">Điểm:</label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={writingFormPoints[index] ?? ''}
                                  onChange={(e) => {
                                    const value = e.target.value
                                    if (value === '') {
                                      handleWritingPointChange(index, '')
                                      return
                                    }
                                    const cleanValue = value.replace(',', '.')
                                    if (/^\d*\.?\d*$/.test(cleanValue)) {
                                      handleWritingPointChange(index, cleanValue)
                                    }
                                  }}
                                  onBlur={(e) => {
                                    const value = e.target.value.replace(',', '.')
                                    const numValue = parseFloat(value)
                                    if (isNaN(numValue) || numValue < 0) {
                                      handleWritingPointChange(index, '0')
                                    } else if (numValue > totalPoints) {
                                      handleWritingPointChange(index, totalPoints.toString())
                                    } else {
                                      handleWritingPointChange(index, numValue.toString())
                                    }
                                  }}
                                  className="w-20 px-2.5 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-base font-bold text-center"
                                  placeholder="0.00"
                                />
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>
      </main>
    </div>
  )
}

export default function PointDistributionPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><div className="text-gray-600">Đang tải...</div></div>}>
      <PointDistributionContent />
    </Suspense>
  )
}
