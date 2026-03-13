'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Image from 'next/image'
import { FaGraduationCap, FaDownload, FaClipboardList, FaChartLine, FaChevronLeft, FaChevronRight } from 'react-icons/fa'

interface Slide {
  icon: React.ReactNode
  title: string
  description: string
  image: string
  gradient: string
  accentColor: string
}

const slides: Slide[] = [
  {
    icon: <FaGraduationCap size={32} />,
    title: 'Chào mừng đến với CTUT-CLASSROOM',
    description: 'Hệ thống tạo và quản lý bài kiểm tra trắc nghiệm trực tuyến dành cho giáo viên và học sinh.',
    image: '/assets/login/slide-welcome.png',
    gradient: 'from-slate-600 to-blue-800/80',
    accentColor: 'text-blue-200',
  },
  {
    icon: <FaDownload size={32} />,
    title: 'Tải file mẫu Excel cải tiến',
    description: 'Hỗ trợ 3 loại câu hỏi: 1A (một đáp án), 2A (nhiều đáp án), và Form (điền khuyết). Import nhanh chóng từ Excel.',
    image: '/assets/login/slide-excel.png',
    gradient: 'from-slate-600 to-emerald-800/80',
    accentColor: 'text-emerald-200',
  },
  {
    icon: <FaClipboardList size={32} />,
    title: 'Tạo bài kiểm tra nhanh chóng',
    description: 'Tạo đề thi từ bộ câu hỏi có sẵn hoặc upload trực tiếp. Cấu hình thời gian, điểm số, và chống gian lận.',
    image: '/assets/login/slide-quiz.png',
    gradient: 'from-slate-600 to-purple-800/80',
    accentColor: 'text-purple-200',
  },
  {
    icon: <FaChartLine size={32} />,
    title: 'Theo dõi kết quả học tập',
    description: 'Xem điểm số, lịch sử bài thi và xuất kết quả ra Excel. Theo dõi tiến độ học tập toàn diện.',
    image: '/assets/login/slide-results.png',
    gradient: 'from-slate-600 to-rose-800/80',
    accentColor: 'text-orange-200',
  },
]

export default function GuideCarousel({ fullscreen = false }: { fullscreen?: boolean }) {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [isTransitioning, setIsTransitioning] = useState(false)

  const goToSlide = useCallback((index: number) => {
    if (isTransitioning) return
    setIsTransitioning(true)
    setTimeout(() => {
      setCurrentSlide(index)
      setTimeout(() => setIsTransitioning(false), 50)
    }, 300)
  }, [isTransitioning])

  const goToPrevSlide = useCallback(() => {
    goToSlide((currentSlide - 1 + slides.length) % slides.length)
  }, [currentSlide, goToSlide])

  const goToNextSlide = useCallback(() => {
    goToSlide((currentSlide + 1) % slides.length)
  }, [currentSlide, goToSlide])

  useEffect(() => {
    const interval = setInterval(() => {
      goToSlide((currentSlide + 1) % slides.length)
    }, 3000)
    return () => clearInterval(interval)
  }, [currentSlide, goToSlide])

  const slide = slides[currentSlide]

  return (
    <div className={`relative w-full h-full overflow-hidden ${fullscreen ? '' : 'rounded-2xl'} bg-gradient-to-br ${slide.gradient} transition-all duration-700`}>
      {/* Background image with overlay */}
      <div className="absolute inset-0">
        <Image
          src={slide.image}
          alt={slide.title}
          fill
          className={`object-cover transition-opacity duration-500 ${isTransitioning ? 'opacity-0' : 'opacity-20'}`}
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
      </div>


      {/* Content */}
      <div className="relative h-full flex flex-col justify-between p-8 lg:p-10">
        {/* Top section */}
        <div>
          <div className="flex items-center gap-0 mb-2 ml-2">
            <Image src="/assets/logo.png" alt="Logo" width={56} height={56} className="rounded-full" />
            <span className="text-white/70 text-sm font-medium">CTUT-CLASSROOM</span>
          </div>
        </div>

        {/* Center content */}
        <div className={`flex-1 flex flex-col justify-center transition-all duration-500 ${isTransitioning ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'}`}>
          <div className={`${slide.accentColor} mb-4`}>
            {slide.icon}
          </div>
          <h2 className="text-2xl lg:text-3xl font-bold text-white mb-4 leading-tight">
            {slide.title}
          </h2>
          <p className="text-white/80 text-sm lg:text-base leading-relaxed max-w-md">
            {slide.description}
          </p>
        </div>

        {/* Bottom: dot indicators and navigation */}
        <div className="flex items-center gap-3">
          <button
            onClick={goToPrevSlide}
            className="bg-white/20 hover:bg-white/40 text-white p-2 rounded-full transition-all duration-300 focus:outline-none hover:scale-110 flex-shrink-0"
            aria-label="Previous slide"
          >
            <FaChevronLeft size={16} />
          </button>

          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className="group relative focus:outline-none"
              aria-label={`Slide ${index + 1}`}
            >
              <div
                className={`h-2 rounded-full transition-all duration-500 ${index === currentSlide
                  ? 'w-8 bg-white'
                  : 'w-2 bg-white/40 group-hover:bg-white/60'
                  }`}
              />
            </button>
          ))}

          <button
            onClick={goToNextSlide}
            className="bg-white/20 hover:bg-white/40 text-white p-2 rounded-full transition-all duration-300 focus:outline-none hover:scale-110 flex-shrink-0"
            aria-label="Next slide"
          >
            <FaChevronRight size={16} />
          </button>

          <span className="ml-auto text-white/50 text-xs">
            {currentSlide + 1} / {slides.length}
          </span>
        </div>
      </div>
    </div>
  )
}
