'use client'

import React, { createContext, useContext, useState, ReactNode } from 'react'

export type Question = {
  question: string
  answer: string[]
  image?: string
}

type QuestionContextType = {
  questions: Question[]
  setQuestions: (q: Question[]) => void
  categorized: {
    understand: Question[]
    apply: Question[]
    analyze: Question[]
  }
  addToCategory: (category: 'understand' | 'apply' | 'analyze', q: Question) => void
}

const QuestionContext = createContext<QuestionContextType | undefined>(undefined)

export function QuestionProvider({ children }: { children: ReactNode }) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [categorized, setCategorized] = useState({
    understand: [],
    apply: [],
    analyze: [],
  })

  const addToCategory = (category: 'understand' | 'apply' | 'analyze', q: Question) => {
    setCategorized((prev) => ({
      ...prev,
      [category]: [...prev[category], q],
    }))
  }

  return (
    <QuestionContext.Provider value={{ questions, setQuestions, categorized, addToCategory }}>
      {children}
    </QuestionContext.Provider>
  )
}

export const useQuestionContext = () => {
  const context = useContext(QuestionContext)
  if (!context) throw new Error('useQuestionContext must be used within QuestionProvider')
  return context
}
