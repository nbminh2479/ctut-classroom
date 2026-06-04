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
  const [writingFormPoints, setWritingFormPoints] = useState<{ [key: number]: number }>({})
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
      const initialWritingPoints: { [key: number]: number } = {}
      parsed.forEach((q: Question, index: number) => {
        if (q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM') {
          initialWritingPoints[index] = 1.0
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
    const wfTotal = Object.values(writingFormPoints).reduce((sum, p) => sum + p, 0)
    setCurrentTotal(mcTotal + wfTotal)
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
      const wfPointsTotal = totalPoints - mcPointsTotal

      const pointPerMC = mcCount > 0 ? mcPointsTotal / mcCount : 0
      const pointPerWF = wfCount > 0 ? wfPointsTotal / wfCount : 0

      setMultipleChoicePoint(pointPerMC.toFixed(2))

      const newWFPoints: { [key: number]: number } = {}
      questions.forEach((q, index) => {
        if (q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM') {
          newWFPoints[index] = parseFloat(pointPerWF.toFixed(2))
        }
      })
      setWritingFormPoints(newWFPoints)
    }
  }

  const handleWritingPointChange = (index: number, value: string) => {
    const numValue = parseFloat(value) || 0
    setWritingFormPoints(prev => ({
      ...prev,
      [index]: parseFloat(numValue.toFixed(2))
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
        return { ...q, points: writingFormPoints[index] || 0 }
      } else {
        return { ...q, points: parseFloat(multipleChoicePoint) }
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
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <BackButton />
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-8">
            {/* Title */}
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-blue-800 mb-2">
                📊 Phân bố điểm số
              </h1>
              <p className="text-gray-600">
                Thiết lập điểm số cho từng loại câu hỏi (Tổng điểm: {totalPoints} điểm)
              </p>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="bg-blue-50 border-2 border-blue-300 rounded-xl p-4 text-center">
                <div className="text-sm text-blue-600 font-semibold mb-1">Câu trắc nghiệm</div>
                <div className="text-3xl font-bold text-blue-700">{multipleChoiceQuestions.length}</div>
              </div>
              <div className="bg-purple-50 border-2 border-purple-300 rounded-xl p-4 text-center">
                <div className="text-sm text-purple-600 font-semibold mb-1">Câu tự luận/điền khuyết</div>
                <div className="text-3xl font-bold text-purple-700">{writingFormQuestions.length}</div>
              </div>
              <div className={`border-2 rounded-xl p-4 text-center ${isValid ? 'bg-green-50 border-green-300' : 'bg-red-50 border-red-300'
                }`}>
                <div className={`text-sm font-semibold mb-1 ${isValid ? 'text-green-600' : 'text-red-600'
                  }`}>
                  Tổng điểm hiện tại
                </div>
                <div className={`text-3xl font-bold ${isValid ? 'text-green-700' : 'text-red-700'
                  }`}>
                  {currentTotal.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Auto Distribute Button */}
            <div className="text-center mb-8">
              <button
                onClick={handleAutoDistribute}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-3 rounded-lg font-semibold transition shadow-lg hover:shadow-xl"
              >
                🔄 Tự động phân bố điểm
              </button>
            </div>

            {/* Multiple Choice Section */}
            {multipleChoiceQuestions.length > 0 && (
              <div className="mb-8">
                <div className="bg-gradient-to-r from-blue-100 to-blue-50 border-l-4 border-blue-500 p-6 rounded-lg">
                  <h3 className="text-xl font-bold text-blue-800 mb-4 flex items-center gap-2">
                    Câu trắc nghiệm ({multipleChoiceQuestions.length} câu)
                  </h3>
                  <p className="text-sm text-blue-700 mb-4">
                    Tất cả câu trắc nghiệm sẽ có cùng số điểm
                  </p>

                  <div className="flex items-center gap-4">
                    <label className="text-blue-800 font-semibold">Điểm mỗi câu:</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={multipleChoicePoint}
                      onChange={(e) => {
                        const value = e.target.value
                        if (value === '') {
                          setMultipleChoicePoint('0')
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
                      className="w-32 px-4 py-2 border-2 border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg font-bold text-center"
                      placeholder="0.00"
                    />
                    <span className="text-gray-600">
                      = {(multipleChoiceQuestions.length * parseFloat(multipleChoicePoint || '0')).toFixed(2)} điểm tổng
                    </span>
                  </div>

                  {/* Show sample questions */}
                  <div className="mt-4 bg-white rounded-lg p-4">
                    <p className="text-sm font-semibold text-gray-700 mb-2">Ví dụ câu trắc nghiệm:</p>
                    <div className="space-y-2">
                      {multipleChoiceQuestions.slice(0, 3).map((q, idx) => (
                        <div key={idx} className="text-sm text-gray-600 border-l-2 border-blue-300 pl-3">
                          <span className="font-medium">Câu {idx + 1}:</span> {q.question?.substring(0, 80)}...
                        </div>
                      ))}
                      {multipleChoiceQuestions.length > 3 && (
                        <p className="text-xs text-gray-500 italic">
                          ...và {multipleChoiceQuestions.length - 3} câu khác
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Writing/Form Section */}
            {writingFormQuestions.length > 0 && (
              <div className="mb-8">
                <div className="bg-gradient-to-r from-purple-100 to-purple-50 border-l-4 border-purple-500 p-6 rounded-lg">
                  <h3 className="text-xl font-bold text-purple-800 mb-4 flex items-center gap-2">
                    ✍️ Câu tự luận / Điền khuyết ({writingFormQuestions.length} câu)
                  </h3>
                  <p className="text-sm text-purple-700 mb-4">
                    Điều chỉnh điểm cho từng câu tự luận
                  </p>

                  <div className="space-y-4">
                    {questions.map((q, index) => {
                      if (q.type?.toUpperCase() !== 'WRITING' && q.type?.toUpperCase() !== 'FORM') {
                        return null
                      }

                      const typeLabel = q.type?.toUpperCase() === 'WRITING' ? 'Tự luận' : 'Điền khuyết'
                      const sequenceNum = writingFormQuestions.findIndex(wfq =>
                        wfq.question === q.question
                      ) + 1

                      return (
                        <div key={index} className="bg-white rounded-lg p-4 border-2 border-purple-200 hover:border-purple-400 transition">
                          <div className="flex items-start gap-4">
                            <div className="flex-shrink-0 w-16 text-center">
                              <div className="bg-purple-600 text-white rounded-lg px-3 py-1 font-bold">
                                #{sequenceNum}
                              </div>
                              <div className="text-xs text-purple-600 mt-1">{typeLabel}</div>
                            </div>

                            <div className="flex-grow">
                              <p className="text-gray-800 mb-2">
                                {q.question || q.questionText}
                              </p>
                              {q.difficulty && (
                                <span className={`inline-block text-xs px-2 py-1 rounded ${q.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                                    q.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                      'bg-red-100 text-red-700'
                                  }`}>
                                  {q.difficulty === 'easy' ? 'Dễ' : q.difficulty === 'medium' ? 'Trung bình' : 'Khó'}
                                </span>
                              )}
                            </div>

                            <div className="flex-shrink-0">
                              <label className="text-sm text-gray-600 block mb-1">Điểm số:</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={writingFormPoints[index] ?? ''}
                                onChange={(e) => {
                                  const value = e.target.value
                                  if (value === '') {
                                    handleWritingPointChange(index, '0')
                                    return
                                  }
                                  const cleanValue = value.replace(',', '.')
                                  if (/^\d*\.?\d*$/.test(cleanValue)) {
                                    setWritingFormPoints(prev => ({
                                      ...prev,
                                      [index]: parseFloat(cleanValue) || 0
                                    }))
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
                                className="w-24 px-3 py-2 border-2 border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-lg font-bold text-center"
                                placeholder="0.00"
                              />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-8 flex gap-4 justify-center">
              <button
                onClick={handleAutoDistribute}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-3 rounded-lg font-semibold transition shadow-lg hover:shadow-xl"
              >
                🔄 Tự động phân bố điểm
              </button>

              <button
                onClick={handleSaveAndContinue}
                disabled={!isValid}
                className={`px-6 py-3 rounded-lg font-semibold transition shadow-lg ${isValid
                    ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
              >
                Lưu và tiếp tục
              </button>

              <button
                onClick={handleCancel}
                className="px-6 py-3 border-2 border-gray-300 bg-white rounded-lg hover:bg-gray-100 transition text-gray-700 font-semibold"
              >
                ❌ Hủy
              </button>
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
