'use client'

import { useState, useCallback, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import ExcelUploader from './excelUploader'
import SlideNavigator from '../layout/slideNav'
import QuestionEditor from '../question/questionEditor'
import AdvancedTestConfig from '../test/advancedTestConfig'
import SimpleTestConfig from '../test/simpleTestConfig'
import QuestionBankManager from '../question/questionBankManager'
import TestLinkModal from '../test/testLinkModal'
import type { Question, TestConfig, QuestionSet } from '../../types'
import { useAuth } from '../../contexts/authContext'
import AuthModal from '../auth/authModal'
import GlassModal from '../common/GlassModal'

interface Props {
}

function ExcelReaderContent() {
  const { user } = useAuth()
  const searchParams = useSearchParams()
  
  // Debug: Log user state changes
  useEffect(() => {
    if (user) {
      // User đã đăng nhập
    }
  }, [user])
  
  // Xử lý import question set từ URL
  useEffect(() => {
    const importQuestionSetId = searchParams.get('importQuestionSet')
    if (importQuestionSetId && user) {
      console.log('Import question set ID:', importQuestionSetId)
      // Fetch question set data và chuyển sang bước phân loại
      fetchQuestionSetById(importQuestionSetId)
    }
  }, [searchParams, user])
  
  const fetchQuestionSetById = async (questionSetId: string) => {
    try {
      console.log('Fetching question set with ID:', questionSetId)
      // *** LƯU sourceQuestionSetId NGAY KHI IMPORT ***
      setSourceQuestionSetId(questionSetId)
      
      const response = await fetch(`/api/question-set/${questionSetId}`)
      if (response.ok) {
        const questionSetData = await response.json()
        console.log('Fetched question set data:', questionSetData)
        console.log('Raw questions from API:', questionSetData.questions)
        
        // Transform MongoDB data to Question[] format - sử dụng cấu trúc đúng
        const transformedQuestions: Question[] = (questionSetData.questions || []).map((q: any, index: number) => {
          console.log(`Processing question ${index + 1}:`, q)
          
          // Đọc đúng cấu trúc từ MongoDB (answer1, answer2, answer3, answer4)
          let answerArray: string[] = [];
          if (q.answer && Array.isArray(q.answer)) {
            answerArray = q.answer;
          } else {
            answerArray = [
              q.answer1 || q.answerA || '',
              q.answer2 || q.answerB || '',
              q.answer3 || q.answerC || '',
              q.answer4 || q.answerD || ''
            ].filter(Boolean); // Loại bỏ các đáp án rỗng
          }
          
          // correctAnswerText đã được xử lý sẵn trong API
          const correctAnswer = q.correctAnswerText || q.correctAnswer || ''
          
          const transformedQuestion = {
            id: q._id || q.id || `q-${index}`,
            question: q.questionText || q.question || '',
            answer: answerArray,
            correctAnswer: correctAnswer,
            image: q.image || '', // Add image field from database
            level: q.level === 'remember' ? 'understand' : 
                   q.level === 'apply' ? 'apply' : 
                   q.level === 'analyze' ? 'analyze' : 'understand',
            subject: q.subject || questionSetData.subject,
            difficulty: q.difficulty || 'medium'
          } as Question;
          
          console.log(`Transformed question ${index + 1}:`, transformedQuestion)
          return transformedQuestion;
        }).filter((q: Question) => q.question && q.answer && q.answer.length > 0) // Lọc câu hỏi hợp lệ
        
        console.log('Final transformed questions:', transformedQuestions)
        console.log('Number of valid questions:', transformedQuestions.length)
        
        if (transformedQuestions.length === 0) {
          console.error('No valid questions found after transformation!')
          setModal({
            isOpen: true,
            type: 'warning',
            title: 'Không có câu hỏi',
            message: 'Bộ câu hỏi không có câu hỏi hợp lệ nào. Vui lòng kiểm tra dữ liệu.'
          })
          return
        }
        
        // Set questions và chuyển sang classify step (bước 2 - phân loại)
        setQuestions(transformedQuestions)
        setCurrentSlide(0) // Reset slide về 0 khi có questions mới
        setCurrentStep('classify')
        setShowQuestionBank(false)
      } else {
        console.error('Failed to fetch question set, status:', response.status)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi tải dữ liệu',
          message: 'Không thể tải bộ câu hỏi. Vui lòng thử lại.'
        })
      }
    } catch (error) {
      console.error('Error fetching question set:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tải bộ câu hỏi.'
      })
    }
  }
  
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showTestLinkModal, setShowTestLinkModal] = useState(false)
  const [createdTest, setCreatedTest] = useState<{testId: string, password: string, title: string} | null>(null)
  
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentSlide, setCurrentSlide] = useState(0)
  const [imageLoading, setImageLoading] = useState(false)
  const [showReview, setShowReview] = useState(true)
  const [bulkCount, setBulkCount] = useState<number>(0)
  const [searchQuery, setSearchQuery] = useState('')
  
  // States for new features
  const [currentStep, setCurrentStep] = useState<'upload' | 'classify' | 'config' | 'questionBank'>('upload')
  const [showQuestionBank, setShowQuestionBank] = useState(false)
  const [useSimpleConfig, setUseSimpleConfig] = useState(true) // Default to simple config

  const [understand, setUnderstand] = useState<Question[]>([])
  const [apply, setApply] = useState<Question[]>([])
  const [analyze, setAnalyze] = useState<Question[]>([])
  
  // *** NEW: Track sourceQuestionSetId khi import từ QuestionSet ***
  const [sourceQuestionSetId, setSourceQuestionSetId] = useState<string | null>(null)
  
  // Modal state
  const [modal, setModal] = useState<{
    isOpen: boolean
    type: 'success' | 'error' | 'warning' | 'info' | 'confirm'
    title: string
    message: string
    onConfirm?: () => void
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  })

  // Function to reset all state when going back to upload
  const resetToUpload = () => {
    setCurrentStep('upload')
    setCurrentSlide(0)
    setQuestions([])
    setUnderstand([])
    setApply([])
    setAnalyze([])
    setBulkCount(0)
    setSearchQuery('')
    setShowReview(true)
    setUseSimpleConfig(true)
    setSourceQuestionSetId(null) // *** RESET sourceQuestionSetId ***
  }

  // Handlers for QuestionBankManager
  const handleQuestionSetSelect = async (questionSet: any) => {
    console.log('Selected question set for import:', questionSet)
    
    try {
      // Set sourceQuestionSetId để track nguồn gốc
      setSourceQuestionSetId(questionSet._id || questionSet.id)
      
      // Import questions từ questionSet
      const transformedQuestions: Question[] = (questionSet.questions || []).map((q: any, index: number) => {
        // Transform theo format chuẩn
        let answerArray: string[] = [];
        if (q.answer && Array.isArray(q.answer)) {
          answerArray = q.answer;
        } else {
          answerArray = [
            q.answer1 || q.answerA || '',
            q.answer2 || q.answerB || '',
            q.answer3 || q.answerC || '',
            q.answer4 || q.answerD || ''
          ].filter(Boolean);
        }
        
        return {
          id: q._id || q.id || `q-${index}`,
          question: q.questionText || q.question || '',
          answer: answerArray,
          correctAnswer: q.correctAnswerText || q.correctAnswer || '',
          image: q.image || '',
          type: q.type || '1A',
          level: q.level === 'remember' ? 'understand' : 
                 q.level === 'apply' ? 'apply' : 
                 q.level === 'analyze' ? 'analyze' : 'understand',
          subject: q.subject || questionSet.subject,
          difficulty: q.difficulty || 'medium'
        } as Question;
      }).filter((q: Question) => q.question && q.answer && q.answer.length > 0);
      
      if (transformedQuestions.length === 0) {
        setModal({
          isOpen: true,
          type: 'warning',
          title: 'Không có câu hỏi',
          message: 'Bộ câu hỏi không có câu hỏi hợp lệ nào.'
        })
        return;
      }
      
      // Set questions và chuyển sang classify
      setQuestions(transformedQuestions)
      setCurrentStep('classify')
      setShowQuestionBank(false)
      
      console.log(`Imported ${transformedQuestions.length} questions from question set`)
      
    } catch (error) {
      console.error('Error importing question set:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi import',
        message: 'Có lỗi xảy ra khi import bộ câu hỏi.'
      })
    }
  }

  const handleQuestionSetImport = async (questionSet: any) => {
    // Redirect to new-test page với questionSet ID
    if (questionSet._id || questionSet.id) {
      const questionSetId = questionSet._id || questionSet.id
      window.location.href = `/new-test?importQuestionSet=${questionSetId}`
    }
  }

  const highlight = (text: string) => {
    if (!searchQuery.trim()) return text
    const pattern = new RegExp(`(${searchQuery})`, 'gi')
    return text.replace(pattern, '<mark>$1</mark>')
  }

  const handleAddToLevel = useCallback(
    (level: 'understand' | 'apply' | 'analyze') => {
      const current = questions[currentSlide]
      if (!current) return

      const remaining = [...questions]
      remaining.splice(currentSlide, 1)
      setQuestions(remaining)

      // Reset currentSlide if it's out of bounds
      if (currentSlide >= remaining.length && remaining.length > 0) {
        setCurrentSlide(remaining.length - 1)
      } else if (remaining.length === 0) {
        setCurrentSlide(0)
      }

      if (level === 'understand') setUnderstand(p => [...p, current])
      if (level === 'apply') setApply(p => [...p, current])
      if (level === 'analyze') setAnalyze(p => [...p, current])

      setCurrentSlide(remaining.length === 0 ? 0 : Math.min(currentSlide, remaining.length - 1))
    },
    [questions, currentSlide]
  )

  const handleBulkAdd = (level: 'understand' | 'apply' | 'analyze') => {
    const count = Math.min(bulkCount, questions.length)
    if (count <= 0) return

    // Tối ưu cho bộ câu hỏi lớn - lấy ngẫu nhiên thay vì lấy theo thứ tự
    let selected: Question[]
    if (questions.length > 1000) {
      // Với bộ câu hỏi lớn, lấy ngẫu nhiên để đảm bảo đa dạng
      const shuffled = [...questions].sort(() => Math.random() - 0.5)
      selected = shuffled.slice(0, count)
    } else {
      selected = questions.slice(0, count)
    }
    
    const remaining = questions.filter(q => !selected.includes(q))
    setQuestions(remaining)

    if (level === 'understand') setUnderstand(p => [...p, ...selected])
    if (level === 'apply') setApply(p => [...p, ...selected])
    if (level === 'analyze') setAnalyze(p => [...p, ...selected])

    setCurrentSlide(Math.min(currentSlide, remaining.length - 1))
    setBulkCount(0)
  }

  const handleUndo = (level: 'understand' | 'apply' | 'analyze', idx: number) => {
    let item: Question | undefined
    if (level === 'understand') {
      item = understand[idx]
      setUnderstand(p => p.filter((_, i) => i !== idx))
    } else if (level === 'apply') {
      item = apply[idx]
      setApply(p => p.filter((_, i) => i !== idx))
    } else {
      item = analyze[idx]
      setAnalyze(p => p.filter((_, i) => i !== idx))
    }

    if (item) {
      setQuestions(prev => [...prev, item])
      setCurrentSlide(questions.length)
    }
  }

  const handleUndoAll = (level: 'understand' | 'apply' | 'analyze') => {
    if (level === 'understand') {
      setQuestions(prev => [...prev, ...understand])
      setUnderstand([])
    } else if (level === 'apply') {
      setQuestions(prev => [...prev, ...apply])
      setApply([])
    } else {
      setQuestions(prev => [...prev, ...analyze])
      setAnalyze([])
    }
    setCurrentSlide(questions.length)
  }

  const handleFileUpload = (uploadedQuestions: Question[]) => {
    setQuestions(uploadedQuestions.map(q => ({ ...q, level: 'understand' })))
    setCurrentStep('classify')
  }

  const proceedToConfig = () => {
    if (!user) {
      setShowAuthModal(true)
      return
    }
    // Cho phép tiếp tục cấu hình ngay cả khi chưa phân loại câu hỏi
    // Nếu không có câu hỏi đã phân loại, sẽ sử dụng tất cả câu hỏi chưa phân loại
    setCurrentStep('config')
    setUseSimpleConfig(false) // Use advanced config when classifying
  }

  const proceedToConfigDirectly = () => {
    if (!user) {
      setShowAuthModal(true)
      return
    }
    // Bỏ qua bước phân loại, đi thẳng đến cấu hình
    setCurrentStep('config')
    setUseSimpleConfig(true) // Use simple config when skipping classification
  }

  const handleSimpleConfigSave = async (config: TestConfig, selectedQuestions: Question[]) => {
    if (!user) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Yêu cầu đăng nhập',
        message: 'Vui lòng đăng nhập để tạo bài kiểm tra'
      })
      return
    }
    
    // Kiểm tra cả id và _id
    const userId = user.id || (user as any)._id?.toString()
    
    if (!userId) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi người dùng',
        message: 'Lỗi: Thông tin người dùng không hợp lệ. Vui lòng đăng nhập lại.'
      })
      return
    }
    console.log('Test config:', config)
    console.log('Selected questions:', selectedQuestions)

    try {
      // *** NEW FEATURE: Tạo questionSet trước khi tạo test ***
      let finalQuestionSetId = sourceQuestionSetId // *** SỬ DỤNG sourceQuestionSetId NẾU IMPORT TỪ QUESTIONSET ***
      
      // Tổng hợp tất cả câu hỏi có sẵn (đã phân loại + chưa phân loại + đã chọn)
      const allAvailableQuestions = [
        ...understand,
        ...apply, 
        ...analyze,
        ...questions // Câu hỏi chưa phân loại
      ]
      
      console.log('All available questions for questionSet:', allAvailableQuestions.length)
      console.log('Selected questions for test:', selectedQuestions.length)
      console.log('Source QuestionSet ID:', sourceQuestionSetId)
      
      // CHỈ TẠO QUESTIONSET MỚI NẾU KHÔNG PHẢI IMPORT TỪ QUESTIONSET VÀ CÓ ĐỦ CÂU HỎI
      if (!sourceQuestionSetId && allAvailableQuestions.length > selectedQuestions.length) {
        console.log('Creating questionSet with all available questions...')
        
        const questionSetData = {
          title: `Bộ câu hỏi - ${config.title}`,
          description: `Bộ câu hỏi tự động tạo từ file Excel cho bài kiểm tra "${config.title}"`,
          subject: 'Chung', // Default subject
          createdBy: userId,
          questions: allAvailableQuestions.map(q => ({
            questionText: q.question,
            answer1: q.answer[0] || '',
            answer2: q.answer[1] || '',
            answer3: q.answer[2] || '',
            answer4: q.answer[3] || '',
            correctAnswerText: q.correctAnswer,
            level: q.level || 'understand',
            subject: q.subject || 'Chung', // Default subject
            difficulty: q.difficulty || 'medium'
          }))
        }
        
        const questionSetResponse = await fetch('/api/question-set', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(questionSetData)
        })
        
        const questionSetResult = await questionSetResponse.json()
        
        if (questionSetResponse.ok) {
          finalQuestionSetId = questionSetResult.questionSetId
          console.log('Created questionSet with ID:', finalQuestionSetId)
        } else {
          console.warn('Failed to create questionSet, proceeding without it:', questionSetResult)
        }
      } else if (sourceQuestionSetId) {
        console.log('Using existing QuestionSet ID from import:', sourceQuestionSetId)
      } else {
        console.log('Skipping questionSet creation - not enough questions for retake functionality')
      }

      // *** LUÔN LƯU TẤT CẢ CÂU HỎI VÀO TEST COLLECTION ĐỂ CÓ THỂ RANDOM RETAKE ***
      console.log('📦 Chuẩn bị lưu TẤT CẢ câu hỏi vào test collection')
      console.log(`- Tổng câu hỏi từ Excel: ${allAvailableQuestions.length}`)
      console.log(`- Câu hỏi được phân loại: ${selectedQuestions.length}`)
      console.log(`- Số câu hỏi sẽ lưu vào test: ${allAvailableQuestions.length} (TẤT CẢ)`)

      // Chuẩn bị dữ liệu để gửi - LƯU TẤT CẢ CÂU HỎI
      const testData = {
        ...config,
        createdBy: userId,
        questions: allAvailableQuestions, // *** QUAN TRỌNG: Lưu TẤT CẢ câu hỏi ***
        // *** NEW: Liên kết với questionSet nếu có ***
        sourceQuestionSetId: finalQuestionSetId
      }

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
        setQuestions([])
        setUnderstand([])
        setApply([])
        setAnalyze([])
        setCurrentStep('upload')
      } else {
        console.error('Server error (simple config):', result)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi tạo bài kiểm tra',
          message: `Lỗi tạo bài kiểm tra: ${result.message}${result.details ? '\nChi tiết: ' + JSON.stringify(result.details, null, 2) : ''}`
        })
      }
    } catch (error) {
      console.error('Error saving test:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tạo bài kiểm tra'
      })
    }
  }

  const handleAdvancedConfigSave = async (config: TestConfig, classifiedQuestions: Question[]) => {
    if (!user) {
      setModal({
        isOpen: true,
        type: 'warning',
        title: 'Yêu cầu đăng nhập',
        message: 'Vui lòng đăng nhập để tạo bài kiểm tra'
      })
      return
    }
    
    // Kiểm tra cả id và _id
    const userId = user.id || (user as any)._id?.toString()
    
    if (!userId) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi người dùng',
        message: 'Lỗi: Thông tin người dùng không hợp lệ. Vui lòng đăng nhập lại.'
      })
      return
    }
    console.log('Classified questions:', classifiedQuestions)

    try {
      // *** NEW FEATURE: Tạo questionSet trước khi tạo test ***
      let finalQuestionSetId = sourceQuestionSetId // *** SỬ DỤNG sourceQuestionSetId NẾU IMPORT TỪ QUESTIONSET ***
      
      // Tổng hợp tất cả câu hỏi có sẵn (đã phân loại + chưa phân loại)
      const allAvailableQuestions = [
        ...understand,
        ...apply, 
        ...analyze,
        ...questions // Câu hỏi chưa phân loại
      ]
      
      console.log('All available questions for questionSet:', allAvailableQuestions.length)
      console.log('Classified questions for test:', classifiedQuestions.length)
      console.log('Source QuestionSet ID:', sourceQuestionSetId)
      
      // CHỈ TẠO QUESTIONSET MỚI NẾU KHÔNG PHẢI IMPORT TỪ QUESTIONSET VÀ CÓ ĐỦ CÂU HỎI
      if (!sourceQuestionSetId && allAvailableQuestions.length > classifiedQuestions.length) {
        console.log('Creating questionSet with all available questions...')
        
        const questionSetData = {
          title: `Bộ câu hỏi - ${config.title}`,
          description: `Bộ câu hỏi tự động tạo từ file Excel cho bài kiểm tra "${config.title}"`,
          subject: 'Chung', // Default subject
          createdBy: userId,
          questions: allAvailableQuestions.map(q => ({
            questionText: q.question,
            answer1: q.answer[0] || '',
            answer2: q.answer[1] || '',
            answer3: q.answer[2] || '',
            answer4: q.answer[3] || '',
            correctAnswerText: q.correctAnswer,
            level: q.level || 'understand',
            subject: q.subject || 'Chung', // Default subject
            difficulty: q.difficulty || 'medium'
          }))
        }
        
        const questionSetResponse = await fetch('/api/question-set', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(questionSetData)
        })
        
        const questionSetResult = await questionSetResponse.json()
        
        if (questionSetResponse.ok) {
          finalQuestionSetId = questionSetResult.questionSetId
          console.log('Created questionSet with ID:', finalQuestionSetId)
        } else {
          console.warn('Failed to create questionSet, proceeding without it:', questionSetResult)
        }
      } else if (sourceQuestionSetId) {
        console.log('Using existing QuestionSet ID from import:', sourceQuestionSetId)
      } else {
        console.log('Skipping questionSet creation - not enough questions for retake functionality')
      }

      // Chuẩn bị dữ liệu để gửi - LƯU TẤT CẢ CÂU HỎI
      const testData = {
        ...config,
        createdBy: userId,
        questions: allAvailableQuestions, // *** QUAN TRỌNG: Lưu TẤT CẢ câu hỏi thay vì chỉ classifiedQuestions ***
        // *** NEW: Liên kết với questionSet nếu có ***
        sourceQuestionSetId: finalQuestionSetId
      }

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
        setQuestions([])
        setUnderstand([])
        setApply([])
        setAnalyze([])
        setCurrentStep('upload')
      } else {
        console.error('Server error (advanced config):', result)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi tạo bài kiểm tra',
          message: `Lỗi tạo bài kiểm tra: ${result.message}${result.details ? '\nChi tiết: ' + JSON.stringify(result.details, null, 2) : ''}`
        })
      }
    } catch (error) {
      console.error('Error saving test:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tạo bài kiểm tra'
      })
    }
  }

  useEffect(() => {
    const handler = (e: Event) => {
      const evt = e as CustomEvent<'understand' | 'apply' | 'analyze'>
      handleAddToLevel(evt.detail)
    }
    window.addEventListener('add-to-level', handler)
    return () => window.removeEventListener('add-to-level', handler)
  }, [handleAddToLevel])

  // Tất cả câu hỏi có sẵn (đã phân loại + chưa phân loại)
  const allClassifiedQuestions = [...understand, ...apply, ...analyze]

  return (
    <div className="w-full max-w-6xl mx-auto bg-white shadow-md rounded-xl p-3 sm:p-6">
      {/* Navigation Steps - Responsive */}
      <div className="flex items-center justify-center mb-6 px-2">
        <div className="flex items-center space-x-2 sm:space-x-4 overflow-x-auto">
          {[
            { key: 'upload', label: 'Tải file', step: 1 },
            { key: 'classify', label: 'Phân loại (tùy chọn)', step: 2 },
            { key: 'config', label: 'Cấu hình', step: 3 }
          ].map(({ key, label, step }, index) => (
            <div key={key} className="flex items-center flex-shrink-0">
              <div 
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-medium ${
                  currentStep === key 
                    ? 'bg-blue-600 text-white' 
                    : step <= (currentStep === 'upload' ? 1 : currentStep === 'classify' ? 2 : 3)
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-300 text-gray-600'
                }`}
              >
                {step}
              </div>
              <span className={`ml-1 sm:ml-2 text-xs sm:text-sm whitespace-nowrap ${
                currentStep === key ? 'text-blue-600 font-medium' : 'text-gray-600'
              }`}>
                {label}
              </span>
              {index < 2 && <div className="w-4 sm:w-8 h-0.5 bg-gray-300 ml-2 sm:ml-4 flex-shrink-0" />}
            </div>
          ))}
        </div>
      </div>

      {/* Nút ngân hàng câu hỏi (tùy chọn) */}
      {!showQuestionBank && currentStep === 'upload' && (
        <div className="text-center mb-4">
          <button
            onClick={() => setShowQuestionBank(true)}
            className="text-blue-600 hover:text-blue-800 underline text-sm"
          >
            Hoặc chọn từ ngân hàng câu hỏi có sẵn
          </button>
        </div>
      )}

      {/* Step Content */}
      {showQuestionBank && currentStep === 'upload' && (
        <div>
          <QuestionBankManager
            onQuestionSetSelect={handleQuestionSetSelect}
            onQuestionSetImport={handleQuestionSetImport}
          />
          <div className="flex justify-end mt-6">
            <button
              onClick={() => setShowQuestionBank(false)}
              className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600 transition"
            >
              Đóng ngân hàng câu hỏi
            </button>
          </div>
        </div>
      )}

      {currentStep === 'upload' && !showQuestionBank && (
        <div>
          <div className="mb-6 flex justify-center">
            <ExcelUploader setQuestions={handleFileUpload} />
          </div>
          {questions.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="font-semibold text-blue-800">Đã tải lên thành công</span>
              </div>
              <p className="text-blue-700">
                <span className="font-bold text-lg">{questions.length.toLocaleString()}</span> câu hỏi 
                {questions.length >= 1000 && <span className="text-green-600 font-semibold"> (Bộ câu hỏi lớn)</span>}
                {questions.length >= 10000 && <span className="text-purple-600 font-semibold"> (Siêu lớn!)</span>}
              </p>
              <p className="text-sm text-blue-600 mt-1">
                Bạn có thể phân loại câu hỏi để tạo bài kiểm tra có cấu trúc, hoặc bỏ qua để hệ thống tự động lấy ngẫu nhiên
                {questions.length >= 1000 && " từ bộ câu hỏi lớn này"}.
              </p>
            </div>
          )}
          
          <div className="flex flex-col sm:flex-row justify-between gap-3">
            <div></div>
            {questions.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <button
                  onClick={() => setCurrentStep('classify')}
                  className="bg-blue-600 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.023.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a.997.997 0 01-1.414 0l-7-7A1.997 1.997 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  <span className="whitespace-nowrap">Phân loại câu hỏi →</span>
                </button>
                <button
                  onClick={proceedToConfigDirectly}
                  className="bg-green-600 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span className="whitespace-nowrap">Bỏ qua - Tạo bài kiểm tra →</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {currentStep === 'classify' && (
        <>
          {(() => {
            console.log('=== CLASSIFY STEP DEBUG ===')
            console.log('currentStep:', currentStep)
            console.log('questions state:', questions)
            console.log('questions length:', questions?.length)
            console.log('questions && questions.length > 0:', questions && questions.length > 0)
            return null
          })()}
          
          {questions && questions.length > 0 ? (
            <>
              <SlideNavigator total={questions.length} current={currentSlide} setCurrent={setCurrentSlide} />

              {questions[currentSlide] && questions[currentSlide].answer && (
                <QuestionEditor
                  question={questions[currentSlide]}
                  onChange={(q) => {
                    const updated = [...questions]
                    updated[currentSlide] = q
                    setQuestions(updated)
                  }}
                  imageLoading={imageLoading}
                  setImageLoading={setImageLoading}
                />
              )}

              {questions[currentSlide] && (
                <div className="flex flex-wrap gap-2 justify-center my-4">
                  <button onClick={() => handleAddToLevel('understand')} className="bg-blue-600 text-white px-2 sm:px-3 py-1 rounded text-xs sm:text-sm whitespace-nowrap">+ Thông hiểu</button>
                  <button onClick={() => handleAddToLevel('apply')} className="bg-green-600 text-white px-2 sm:px-3 py-1 rounded text-xs sm:text-sm whitespace-nowrap">+ Vận dụng</button>
                  <button onClick={() => handleAddToLevel('analyze')} className="bg-red-600 text-white px-2 sm:px-3 py-1 rounded text-xs sm:text-sm whitespace-nowrap">+ Vận dụng cao</button>
                </div>
              )}

              <div className="flex flex-col items-center space-y-2 my-6">
                <p className="font-semibold text-gray-700">Thêm nhiều câu vào một mức độ:</p>
                <input
                  type="number"
                  min={1}
                  max={Math.min(questions.length, questions.length >= 1000 ? 100 : questions.length)}
                  value={bulkCount === 0 ? '' : bulkCount}
                  onChange={(e) => {
                    const val = e.target.value.replace(/^0+/, '')
                    const maxVal = questions.length >= 1000 ? 100 : questions.length
                    setBulkCount(val === '' ? 0 : Math.min(Number(val), maxVal))
                  }}
                  placeholder={`Số lượng (1 - ${questions.length >= 1000 ? 100 : questions.length})`}
                  className="border px-3 py-1 rounded w-60 text-center"
                />
                {questions.length >= 1000 && (
                  <p className="text-xs text-orange-600 mt-1">
                    Khuyến nghị: Tối đa 100 câu/lần với bộ câu hỏi lớn để đảm bảo hiệu suất
                  </p>
                )}
                <div className="flex flex-wrap gap-2 justify-center">
                  <button onClick={() => handleBulkAdd('understand')} className="bg-blue-600 text-white px-2 sm:px-3 py-1 rounded text-xs sm:text-sm whitespace-nowrap">+ Thêm vào Thông hiểu</button>
                  <button onClick={() => handleBulkAdd('apply')} className="bg-green-600 text-white px-2 sm:px-3 py-1 rounded text-xs sm:text-sm whitespace-nowrap">+ Thêm vào Vận dụng</button>
                  <button onClick={() => handleBulkAdd('analyze')} className="bg-red-600 text-white px-2 sm:px-3 py-1 rounded text-xs sm:text-sm whitespace-nowrap">+ Thêm vào Vận dụng cao</button>
                </div>
              </div>

              <button onClick={() => setShowReview(!showReview)} className="mt-6 mb-2 text-blue-700 font-semibold underline hover:text-blue-900">
                {showReview ? 'Ẩn danh sách câu đã phân loại' : 'Xem lại danh sách câu đã phân loại'}
              </button>

              {showReview && (
                <div className="mt-4 bg-gray-100 p-4 rounded">
                  <p className="font-semibold mb-4 text-blue-800">Danh sách câu đã phân loại:</p>

                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm kiếm câu hỏi..."
                    className="border border-gray-300 rounded px-3 py-1 w-full mb-4"
                  />

                  {[
                    { label: 'Thông hiểu', list: understand, color: 'text-blue-600', level: 'understand' },
                    { label: 'Vận dụng', list: apply, color: 'text-green-600', level: 'apply' },
                    { label: 'Vận dụng cao', list: analyze, color: 'text-red-600', level: 'analyze' }
                  ].map(({ label, list, color, level }) => (
                    <div className="mb-5" key={level}>
                      <div className="flex justify-between items-center">
                        <strong className={`${color} block mb-1`}>{label} ({list.length}):</strong>
                        {list.length > 0 && (
                          <button
                            onClick={() => handleUndoAll(level as 'understand' | 'apply' | 'analyze')}
                            className="text-xs text-red-600 hover:underline"
                          >
                            Hoàn tác tất cả
                          </button>
                        )}
                      </div>
                      {list.length === 0 ? (
                        <p className="text-gray-500 italic ml-4">Chưa có câu hỏi</p>
                      ) : (
                        <ul className="ml-4 list-disc space-y-1">
                          {list
                            .filter((q) => q.question.toLowerCase().includes(searchQuery.toLowerCase()))
                            .map((q, idx) => (
                              <li key={idx} className="flex flex-col md:flex-row md:items-start md:justify-between">
                                <div className="text-sm space-y-1 md:max-w-[75%]">
                                  <p className="text-red-500" dangerouslySetInnerHTML={{ __html: `<strong>*Câu hỏi:</strong> ${highlight(q.question.slice(0, 150))}...` }} />
                                  <p className="text-gray-900" dangerouslySetInnerHTML={{ __html: `<strong class='underline'>Đáp án:</strong> ${highlight(q.answer.join(', '))}` }} />
                                </div>
                                <button
                                  onClick={() => handleUndo(level as 'understand' | 'apply' | 'analyze', idx)}
                                  className="text-xs text-red-500 hover:underline mt-1 md:mt-0 md:ml-4"
                                >
                                  Hoàn tác
                                </button>
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-600">Không có câu hỏi nào để phân loại</p>
              <button
                onClick={() => setCurrentStep('upload')}
                className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
              >
                Quay lại tải file
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-between gap-3 mt-6">
            <button
              onClick={resetToUpload}
              className="bg-gray-500 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-gray-600 transition text-sm sm:text-base"
            >
              ← Quay lại
            </button>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <button
                onClick={proceedToConfig}
                className="bg-blue-600 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-blue-700 transition text-sm sm:text-base whitespace-nowrap"
              >
                Tiếp tục cấu hình →
              </button>
              {questions.length > 0 && (
                <button
                  onClick={proceedToConfigDirectly}
                  className="bg-green-600 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-green-700 transition text-sm sm:text-base whitespace-nowrap"
                >
                  Bỏ qua - Tạo bài kiểm tra →
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {currentStep === 'config' && (
        <div>
          {useSimpleConfig ? (
            <SimpleTestConfig
              questions={[...allClassifiedQuestions, ...questions]}
              onConfigSave={handleSimpleConfigSave}
              currentUser={user || undefined}
            />
          ) : (
            <AdvancedTestConfig
              understandQuestions={understand}
              applyQuestions={apply}
              analyzeQuestions={analyze}
              unclassifiedQuestions={questions}
              onConfigSave={handleAdvancedConfigSave}
            />
          )}
          <div className="flex justify-between mt-6">
            <button
              onClick={() => setCurrentStep(useSimpleConfig ? 'upload' : 'classify')}
              className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600 transition"
            >
              ← Quay lại {useSimpleConfig ? 'tải file' : 'phân loại'}
            </button>
            {!useSimpleConfig && questions.length > 0 && (
              <button
                onClick={() => setUseSimpleConfig(true)}
                className="bg-blue-100 text-blue-800 px-6 py-2 rounded-lg hover:bg-blue-200 transition"
              >
                Chuyển sang cấu hình đơn giản
              </button>
            )}
          </div>
        </div>
      )}

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => setShowAuthModal(false)}
      />

      {/* Test Link Modal */}
      {createdTest && (
        <TestLinkModal
          isOpen={showTestLinkModal}
          onClose={() => {
            setShowTestLinkModal(false)
            setCreatedTest(null)
          }}
          testId={createdTest.testId}
          password={createdTest.password}
          title={createdTest.title}
        />
      )}

      <GlassModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.onConfirm}
      />
    </div>
  )
}

// Wrapper component với Suspense
export default function ExcelReader() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải...</p>
        </div>
      </div>
    }>
      <ExcelReaderContent />
    </Suspense>
  )
}
