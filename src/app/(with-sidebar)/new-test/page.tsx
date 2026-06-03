'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import FileUploadModal from '@/app/components/FileUploadModal'
import QuestionClassificationModal from '@/app/components/QuestionClassificationModal'
import BackButton from '@/app/components/layout/backButton'
import { useAuth } from '@/app/contexts/authContext'
import { Question, TestConfig } from '@/app/types'
import { MdCloudUpload } from 'react-icons/md'
import SimpleTestConfig from '@/app/components/test/simpleTestConfig'
import AdvancedTestConfig from '@/app/components/test/advancedTestConfig'
import TestLinkModal from '@/app/components/test/testLinkModal'
import QuestionBankSelector from '@/app/components/test/QuestionBankSelector'

function NewTestContent() {
  const { user, loading: authLoading } = useAuth()
  const searchParams = useSearchParams()
  const router = useRouter()

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Đang tải...</div>
      </div>
    )
  }

  if (user && user.role !== 'teacher') {
    if (typeof window !== 'undefined') {
      window.location.replace('/not-found');
    }
    return null;
  }

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [uploadedQuestions, setUploadedQuestions] = useState<Question[]>([])
  const [currentStep, setCurrentStep] = useState<'upload' | 'points' | 'config'>('upload')
  const [useSimpleConfig, setUseSimpleConfig] = useState(true)
  const [showTestLinkModal, setShowTestLinkModal] = useState(false)
  const [createdTest, setCreatedTest] = useState<{testId: string, password: string, title: string} | null>(null)
  const [configType, setConfigType] = useState<'simple' | 'advanced'>('simple')
  const [hasWritingQuestions, setHasWritingQuestions] = useState(false)
  const [showConfigSelection, setShowConfigSelection] = useState(true)
  
  // State for classification modal when loading from question set
  const [showClassificationFromQuestionSet, setShowClassificationFromQuestionSet] = useState(false)
  const [questionSetData, setQuestionSetData] = useState<Question[] | null>(null)
  
  // Classroom context
  const [classroomContext, setClassroomContext] = useState<{
    classroomId: string | null
    classroomName: string | null
  }>({
    classroomId: null,
    classroomName: null
  })

  // List of classrooms for this teacher
  const [classrooms, setClassrooms] = useState<any[]>([])

  useEffect(() => {
    if (user?.id && user.role === 'teacher') {
      fetch(`/api/classroom?teacherId=${user.id}`)
        .then(res => res.json())
        .then(data => setClassrooms(data.classrooms || []))
        .catch(err => console.error('Error fetching classrooms:', err))
    }
  }, [user])


  // Get classroom info from URL params
  useEffect(() => {
    const classroomId = searchParams.get('classroomId')
    const classroomName = searchParams.get('classroomName')
    
    console.log('🔍 URL Params:', {
      classroomId,
      classroomName,
      hasClassroomId: !!classroomId
    })
    
    if (classroomId) {
      const newContext = {
        classroomId,
        classroomName: classroomName ? decodeURIComponent(classroomName) : null
      }
      console.log('✅ Setting classroomContext from URL:', newContext)
      setClassroomContext(newContext)
      // Save to sessionStorage as backup
      sessionStorage.setItem('classroomContext', JSON.stringify(newContext))
    } else {
      // Try to restore from sessionStorage if URL params are lost
      const savedContext = sessionStorage.getItem('classroomContext')
      if (savedContext) {
        try {
          const parsedContext = JSON.parse(savedContext)
          console.log('✅ Restoring classroomContext from sessionStorage:', parsedContext)
          setClassroomContext(parsedContext)
        } catch (error) {
          console.error('Failed to parse saved classroomContext:', error)
        }
      } else {
        console.log('⚠️ No classroomId in URL params or sessionStorage')
      }
    }
  }, [searchParams])

  // Check for selected question set from QuestionSetList
  useEffect(() => {
    const selectedQuestionSetJson = sessionStorage.getItem('selectedQuestionSet')
    if (selectedQuestionSetJson) {
      try {
        const questionSet = JSON.parse(selectedQuestionSetJson)
        if (questionSet.questions && Array.isArray(questionSet.questions)) {
          // Store questions and show classification modal
          setQuestionSetData(questionSet.questions)
          setShowClassificationFromQuestionSet(true)
          
          // Clear sessionStorage after loading
          sessionStorage.removeItem('selectedQuestionSet')
        }
      } catch (error) {
        console.error('Error loading question set:', error)
      }
    }
  }, [])

  // Check if returning from point distribution page
  useEffect(() => {
    const questionsWithPoints = sessionStorage.getItem('questionsWithPoints')
    const step = searchParams.get('step')
    const savedConfigType = searchParams.get('configType')
    
    if (questionsWithPoints && step === 'config') {
      try {
        const questions = JSON.parse(questionsWithPoints)
        setUploadedQuestions(questions)
        setCurrentStep('config')
        
        if (savedConfigType) {
          setConfigType(savedConfigType as 'simple' | 'advanced')
          setUseSimpleConfig(savedConfigType === 'simple')
          setShowConfigSelection(savedConfigType === 'advanced')
        }
        
        // Clear sessionStorage
        sessionStorage.removeItem('questionsWithPoints')
      } catch (error) {
        console.error('Error loading questions with points:', error)
      }
    }
  }, [searchParams])

  const handleQuestionsUploaded = (questions: Question[], configType: 'simple' | 'advanced', hasWritingQuestions: boolean) => {
    setUploadedQuestions(questions)
    
    // Set config info
    setConfigType(configType)
    setHasWritingQuestions(hasWritingQuestions)
    
    // Check if need to show point distribution for WRITING/FORM questions
    const needsPointDistribution = questions.some(q => 
      q.type?.toUpperCase() === 'WRITING' || q.type?.toUpperCase() === 'FORM'
    )
    
    if (needsPointDistribution) {
      // Navigate to point distribution page
      sessionStorage.setItem('questionsForPointDistribution', JSON.stringify(questions))
      sessionStorage.setItem('configType', configType)
      
      // Preserve classroomContext in sessionStorage
      if (classroomContext?.classroomId) {
        sessionStorage.setItem('classroomContext', JSON.stringify(classroomContext))
      }
      
      // Preserve classroomId in URL params
      const params = new URLSearchParams()
      if (classroomContext?.classroomId) {
        params.set('classroomId', classroomContext.classroomId)
        if (classroomContext.classroomName) {
          params.set('classroomName', classroomContext.classroomName)
        }
      }
      
      const url = params.toString() 
        ? `/new-test/point-distribution?${params.toString()}`
        : '/new-test/point-distribution'
      
      console.log('🔍 Navigating to point-distribution with classroomId:', classroomContext?.classroomId)
      router.push(url)
    } else {
      // No WRITING/FORM questions, go straight to config
      setCurrentStep('config')
    }
    
    // If skipped classification (simple), hide selection UI and go straight to simple config
    if (configType === 'simple') {
      setUseSimpleConfig(true)
      setShowConfigSelection(false)
    } else {
      // If advanced, show selection UI defaulting to advanced
      setUseSimpleConfig(false)
      setShowConfigSelection(true)
    }
    
    console.log('Questions uploaded:', {
      count: questions.length,
      configType,
      hasWritingQuestions,
      needsPointDistribution,
      questions: questions.slice(0, 2) // Log first 2 questions for debugging
    })
  }

  const handleClassificationFromQuestionSet = (
    classifiedQuestions: {
      easy: Question[]
      medium: Question[]
      hard: Question[]
    },
    configType: 'simple' | 'advanced',
    hasWritingQuestions: boolean
  ) => {
    // Combine all classified questions with difficulty levels
    const allClassified = [
      ...classifiedQuestions.easy.map(q => ({ ...q, difficulty: 'easy' as const })),
      ...classifiedQuestions.medium.map(q => ({ ...q, difficulty: 'medium' as const })),
      ...classifiedQuestions.hard.map(q => ({ ...q, difficulty: 'hard' as const }))
    ]

    // Process as if uploaded normally (this will check for WRITING/FORM and navigate to point distribution if needed)
    handleQuestionsUploaded(allClassified, configType, hasWritingQuestions)
    setShowClassificationFromQuestionSet(false)
    setQuestionSetData(null)
  }

  const handleBackToUpload = () => {
    setCurrentStep('upload')
  }

  const proceedToConfig = () => {
    setCurrentStep('config')
  }

  const handleSimpleConfigSave = async (config: TestConfig) => {
    if (!user) {
      alert('Vui lòng đăng nhập để tạo bài kiểm tra')
      return
    }
    
    const userId = user.id || (user as any)._id?.toString()
    
    if (!userId) {
      alert('Lỗi: Thông tin người dùng không hợp lệ. Vui lòng đăng nhập lại.')
      return
    }

    try {
      const testData = {
        ...config,
        createdBy: userId,
        questions: uploadedQuestions
      }

      console.log('📑 Creating test with data:', {
        title: testData.title,
        classroomId: (testData as any).classroomId,
        classroomIdType: typeof (testData as any).classroomId,
        hasClassroomId: !!(testData as any).classroomId,
        createdBy: userId
      })

      const response = await fetch('/api/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testData)
      })

      const result = await response.json()

      if (response.ok) {
        setCreatedTest({
          testId: result.testId,
          password: result.password,
          title: config.title
        })
        setShowTestLinkModal(true)
        
        // Reset form
        setUploadedQuestions([])
        setCurrentStep('upload')
        
        // Clear sessionStorage
        sessionStorage.removeItem('classroomContext')
        sessionStorage.removeItem('questionsForPointDistribution')
        sessionStorage.removeItem('configType')
        
        // If created from classroom context, redirect back after showing success
        if (classroomContext && classroomContext.classroomId) {
          setTimeout(() => {
            router.push(`/online-classroom?classroomId=${classroomContext.classroomId}&tab=tests`)
          }, 3000) // Give time to see success modal
        }
      } else {
        console.error('Server error (simple config):', result)
        alert(`Lỗi tạo bài kiểm tra: ${result.message}`)
      }
    } catch (error) {
      console.error('Error saving test:', error)
      alert('Có lỗi xảy ra khi tạo bài kiểm tra')
    }
  }

  const handleAdvancedConfigSave = async (config: TestConfig, classifiedQuestions: Question[]) => {
    if (!user) {
      alert('Vui lòng đăng nhập để tạo bài kiểm tra')
      return
    }
    
    const userId = user.id || (user as any)._id?.toString()
    
    if (!userId) {
      alert('Lỗi: Thông tin người dùng không hợp lệ. Vui lòng đăng nhập lại.')
      return
    }

    try {
      const testData = {
        ...config,
        createdBy: userId,
        questions: uploadedQuestions
      }

      console.log('📑 Creating test (advanced) with data:', {
        title: testData.title,
        classroomId: (testData as any).classroomId,
        classroomIdType: typeof (testData as any).classroomId,
        hasClassroomId: !!(testData as any).classroomId,
        createdBy: userId
      })

      const response = await fetch('/api/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testData)
      })

      const result = await response.json()

      if (response.ok) {
        setCreatedTest({
          testId: result.testId,
          password: result.password,
          title: config.title
        })
        setShowTestLinkModal(true)
        
        // Reset form
        setUploadedQuestions([])
        setCurrentStep('upload')
        
        // Clear sessionStorage
        sessionStorage.removeItem('classroomContext')
        sessionStorage.removeItem('questionsForPointDistribution')
        sessionStorage.removeItem('configType')
        
        // If created from classroom context, redirect back after showing success
        if (classroomContext && classroomContext.classroomId) {
          setTimeout(() => {
            router.push(`/online-classroom?classroomId=${classroomContext.classroomId}&tab=tests`)
          }, 3000) // Give time to see success modal
        }
      } else {
        console.error('Server error (advanced config):', result)
        alert(`Lỗi tạo bài kiểm tra: ${result.message}`)
      }
    } catch (error) {
      console.error('Error saving test:', error)
      alert('Có lỗi xảy ra khi tạo bài kiểm tra')
    }
  }

  return (
    <div className='h-screen bg-blue-800 flex items-center justify-center p-4'>
      <div className='flex w-full h-full rounded-4xl overflow-hidden shadow-lg'>
        <main className='flex-grow bg-gradient-to-r from-slate-100 to-blue-100 p-10 overflow-auto'>
          <div className='mb-6 flex justify-between items-center'>
            <BackButton />
            <div className="flex items-center gap-4">
              {classroomContext.classroomId && (
                <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2">
                  <span className="text-sm text-green-600">Tạo cho lớp: </span>
                  <span className="font-medium text-green-800">{classroomContext.classroomName}</span>
                </div>
              )}
              {user && (
                <div className="bg-white rounded-lg px-4 py-2 shadow-sm">
                  <span className="text-sm text-gray-600">Xin chào, </span>
                  <span className="font-medium text-blue-800">{user.fullName}</span>
                  <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                    {user.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className='max-w-6xl mx-auto'>
            <div className='text-center mb-8'>
              <h1 className='text-3xl font-bold text-blue-800'>
                Tạo bài kiểm tra
              </h1>
              <p className='text-lg text-gray-600'>
                {user 
                  ? 'Tạo bài kiểm tra nhanh chóng với cấu hình đơn giản hoặc nâng cao'
                  : 'Vui lòng đăng nhập để tạo bài kiểm tra'
                }
              </p>
              {!user && (
                <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-yellow-800 text-sm">
                    <strong>Lưu ý:</strong> Bạn cần đăng nhập với vai trò <strong>Giáo viên</strong> để tạo bài kiểm tra.
                    Học sinh chỉ có thể làm bài kiểm tra.
                  </p>
                </div>
              )}
            </div>

            {/* Main Content - Steps Flow */}
            {currentStep === 'upload' ? (
              /* Upload Section */
              <div className='flex flex-col items-center mt-10 space-y-6'>
                {/* Upload Button */}
                <button
                  onClick={() => setIsUploadModalOpen(true)}
                  className="group bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8 py-4 rounded-2xl font-semibold transition-all duration-300 shadow-xl hover:shadow-2xl transform hover:scale-105 flex items-center space-x-3"
                >
                  <MdCloudUpload size={24} className="group-hover:scale-110 transition-transform" />
                  <span>📁 Tải lên file câu hỏi</span>
                </button>

                <div className="text-center text-gray-500 max-w-md">
                  <p className="text-sm">
                    Tải lên file Excel hoặc Word chứa câu hỏi của bạn để bắt đầu tạo bài kiểm tra
                  </p>
                </div>

                {/* Hiển thị thống kê questions nếu có */}
                {uploadedQuestions.length > 0 && (
                  <div className="bg-white/90 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6 w-full max-w-2xl">
                    <div className="text-center">
                      <h3 className="text-xl font-bold text-gray-800 mb-2">
                        ✅ Đã tải lên thành công
                      </h3>
                      <p className="text-gray-600 mb-4">
                        {uploadedQuestions.length} câu hỏi đã được phân loại và sẵn sàng tạo bài kiểm tra
                      </p>
                      
                      {/* Questions Stats */}
                      <div className="grid grid-cols-3 gap-4 mt-4">
                        <div className="bg-green-100 rounded-xl p-3">
                          <div className="text-2xl font-bold text-green-600">
                            {uploadedQuestions.filter(q => q.difficulty === 'easy').length}
                          </div>
                          <div className="text-sm text-green-700">Dễ</div>
                        </div>
                        <div className="bg-yellow-100 rounded-xl p-3">
                          <div className="text-2xl font-bold text-yellow-600">
                            {uploadedQuestions.filter(q => q.difficulty === 'medium').length}
                          </div>
                          <div className="text-sm text-yellow-700">Trung bình</div>
                        </div>
                        <div className="bg-red-100 rounded-xl p-3">
                          <div className="text-2xl font-bold text-red-600">
                            {uploadedQuestions.filter(q => q.difficulty === 'hard').length}
                          </div>
                          <div className="text-sm text-red-700">Khó</div>
                        </div>
                      </div>

                      <div className="flex gap-3 mt-4 justify-center">
                        <button
                          onClick={proceedToConfig}
                          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
                        >
                          Tiếp tục cấu hình →
                        </button>
                        <button
                          onClick={() => setUploadedQuestions([])}
                          className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg transition"
                        >
                          🔄 Tải file khác
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Question Bank Selector - Show when user is teacher and no questions uploaded */}
                {user && user.role === 'teacher' && uploadedQuestions.length === 0 && (
                  <QuestionBankSelector
                    teacherId={user.id || (user as any)._id?.toString() || ''}
                    teacherName={user.fullName || ''}
                    onSelectQuestionSet={() => {
                      // Reload page to trigger the useEffect that loads from sessionStorage
                      window.location.reload()
                    }}
                  />
                )}
              </div>
            ) : (
              /* Test Configuration Section */
              <div className='mt-10'>
                <div className="mb-6">
                  <button
                    onClick={handleBackToUpload}
                    className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition mb-4"
                  >
                    ← Quay lại
                  </button>
                  
                  <div className="bg-white/90 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6 w-full max-w-4xl mx-auto">
                    <div className="text-center mb-6">
                      <h3 className="text-xl font-bold text-gray-800 mb-2">
                        📋 Cấu hình bài kiểm tra
                      </h3>
                      <p className="text-gray-600">
                        {uploadedQuestions.length} câu hỏi đã sẵn sàng
                      </p>
                    </div>

                    {/* Configuration Type Selection - Only show if classification was completed */}
                    {showConfigSelection && (
                      <div className="flex justify-center space-x-4 mb-6">
                        <button
                          onClick={() => setUseSimpleConfig(true)}
                          className={`px-6 py-3 rounded-lg font-medium transition-colors ${
                            useSimpleConfig
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                          }`}
                        >
                          Cấu hình đơn giản
                        </button>
                        <button
                          onClick={() => setUseSimpleConfig(false)}
                          className={`px-6 py-3 rounded-lg font-medium transition-colors ${
                            !useSimpleConfig
                              ? 'bg-purple-600 text-white'
                              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                          }`}
                        >
                          Cấu hình nâng cao
                        </button>
                      </div>
                    )}

                    {/* Notification if config was auto-selected */}
                    {!showConfigSelection && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 text-center">
                        <p className="text-blue-800">
                          <span className="font-medium">📋 Cấu hình đơn giản</span>
                          <br />
                          <span className="text-sm">Vì bạn đã bỏ qua phân loại câu hỏi, hệ thống sẽ sử dụng cấu hình đơn giản</span>
                        </p>
                      </div>
                    )}

                    {/* Writing questions warning */}
                    {hasWritingQuestions && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
                        <div className="flex items-start space-x-3">
                          <span className="text-amber-500 text-xl">⚠️</span>
                          <div>
                            <p className="text-amber-800 font-medium">Phát hiện câu hỏi tự luận</p>
                            <p className="text-amber-700 text-sm mt-1">
                              Bài kiểm tra này có câu hỏi tự luận, chức năng tự chấm điểm sẽ được tự động tắt. 
                              Bạn sẽ cần chấm điểm thủ công cho các câu tự luận.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Configuration Forms */}
                    {useSimpleConfig ? (
                      <>
                        {console.log('🔍 Rendering SimpleTestConfig with:', {
                          classroomContext,
                          hasClassroomId: !!classroomContext?.classroomId
                        })}
                        <SimpleTestConfig
                          questions={uploadedQuestions}
                          onConfigSave={handleSimpleConfigSave}
                          currentUser={user ? { id: user.id || (user as any)._id?.toString() || '', fullName: user.fullName || '' } : undefined}
                          hasWritingQuestions={hasWritingQuestions}
                          classroomContext={classroomContext}
                          classrooms={classrooms}
                        />
                      </>
                    ) : (
                      <>
                        {console.log('🔍 Rendering AdvancedTestConfig with:', {
                          classroomContext,
                          hasClassroomId: !!classroomContext?.classroomId
                        })}
                        <AdvancedTestConfig
                          understandQuestions={uploadedQuestions.filter(q => q.difficulty === 'easy')}
                          applyQuestions={uploadedQuestions.filter(q => q.difficulty === 'medium')}
                          analyzeQuestions={uploadedQuestions.filter(q => q.difficulty === 'hard')}
                          unclassifiedQuestions={uploadedQuestions.filter(q => !q.difficulty)}
                          onConfigSave={handleAdvancedConfigSave}
                          hasWritingQuestions={hasWritingQuestions}
                          classroomContext={classroomContext}
                          classrooms={classrooms}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* File Upload Modal */}
          <FileUploadModal
            isOpen={isUploadModalOpen}
            onClose={() => setIsUploadModalOpen(false)}
            onQuestionsUploaded={handleQuestionsUploaded}
          />

          {/* Test Link Modal */}
          <TestLinkModal
            isOpen={showTestLinkModal}
            onClose={() => setShowTestLinkModal(false)}
            testId={createdTest?.testId || ''}
            password={createdTest?.password || ''}
            title={createdTest?.title || ''}
          />

          {/* Classification Modal for Question Set */}
          {showClassificationFromQuestionSet && questionSetData && (
            <QuestionClassificationModal
              isOpen={showClassificationFromQuestionSet}
              questions={questionSetData}
              onClose={() => {
                setShowClassificationFromQuestionSet(false)
                setQuestionSetData(null)
              }}
              onSave={handleClassificationFromQuestionSet}
            />
          )}
        </main>
      </div>
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải...</p>
        </div>
      </div>
    }>
      <NewTestContent />
    </Suspense>
  )
}
