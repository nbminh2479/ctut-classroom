'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

interface SearchParamsHandlerProps {
  onClassroomIdChange: (classroomId: string | null) => void
}

function SearchParamsHandler({ onClassroomIdChange }: SearchParamsHandlerProps) {
  const searchParams = useSearchParams()
  
  useEffect(() => {
    const classroomId = searchParams.get('classroomId')
    onClassroomIdChange(classroomId)
  }, [searchParams, onClassroomIdChange])

  return null
}

export default SearchParamsHandler