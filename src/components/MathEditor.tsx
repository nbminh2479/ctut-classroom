import React, { useState, useRef } from 'react'

interface MathEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

const MathEditor: React.FC<MathEditorProps> = ({ value, onChange, placeholder }) => {
  const [showMathPanel, setShowMathPanel] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Math symbols - NO formula suggestions to ensure fairness
  const mathSymbols = [
    // Powers and roots
    { label: '²', insert: '²', display: 'Bình phương' },
    { label: '³', insert: '³', display: 'Lập phương' },
    { label: '⁴', insert: '⁴', display: 'Lũy thừa 4' },
    { label: 'ⁿ', insert: 'ⁿ', display: 'Lũy thừa n' },
    { label: '√', insert: '√', display: 'Căn bậc hai' },
    { label: '∛', insert: '∛', display: 'Căn bậc ba' },
    { label: '∜', insert: '∜', display: 'Căn bậc bốn' },
    
    // Calculus symbols
    { label: '∫', insert: '∫', display: 'Tích phân' },
    { label: '∬', insert: '∬', display: 'Tích phân kép' },
    { label: '∭', insert: '∭', display: 'Tích phân bội ba' },
    { label: '∮', insert: '∮', display: 'Tích phân đường tròn' },
    { label: '∂', insert: '∂', display: 'Đạo hàm riêng' },
    { label: '∇', insert: '∇', display: 'Gradient/Del' },
    { label: 'Δ', insert: 'Δ', display: 'Delta' },
    { label: 'δ', insert: 'δ', display: 'Delta nhỏ' },
    
    // Summation and products
    { label: 'Σ', insert: 'Σ', display: 'Tổng' },
    { label: 'Π', insert: 'Π', display: 'Tích' },
    { label: '∏', insert: '∏', display: 'Ký hiệu tích' },
    
    // Greek letters
    { label: 'α', insert: 'α', display: 'Alpha' },
    { label: 'β', insert: 'β', display: 'Beta' },
    { label: 'γ', insert: 'γ', display: 'Gamma' },
    { label: 'θ', insert: 'θ', display: 'Theta' },
    { label: 'λ', insert: 'λ', display: 'Lambda' },
    { label: 'μ', insert: 'μ', display: 'Mu' },
    { label: 'π', insert: 'π', display: 'Pi' },
    { label: 'ρ', insert: 'ρ', display: 'Rho' },
    { label: 'σ', insert: 'σ', display: 'Sigma' },
    { label: 'φ', insert: 'φ', display: 'Phi' },
    { label: 'ω', insert: 'ω', display: 'Omega' },
    
    // Mathematical operators
    { label: '≤', insert: '≤', display: 'Nhỏ hơn hoặc bằng' },
    { label: '≥', insert: '≥', display: 'Lớn hơn hoặc bằng' },
    { label: '≠', insert: '≠', display: 'Không bằng' },
    { label: '≈', insert: '≈', display: 'Xấp xỉ bằng' },
    { label: '≡', insert: '≡', display: 'Đồng nhất' },
    { label: '±', insert: '±', display: 'Cộng trừ' },
    { label: '∓', insert: '∓', display: 'Trừ cộng' },
    { label: '÷', insert: '÷', display: 'Chia' },
    { label: '×', insert: '×', display: 'Nhân' },
    { label: '·', insert: '·', display: 'Dot nhân' },
    
    // Set theory
    { label: '∈', insert: '∈', display: 'Thuộc về' },
    { label: '∉', insert: '∉', display: 'Không thuộc' },
    { label: '⊂', insert: '⊂', display: 'Tập con' },
    { label: '⊃', insert: '⊃', display: 'Tập cha' },
    { label: '∪', insert: '∪', display: 'Hợp' },
    { label: '∩', insert: '∩', display: 'Giao' },
    { label: '∅', insert: '∅', display: 'Tập rỗng' },
    
    // Infinity and limits
    { label: '∞', insert: '∞', display: 'Vô cùng' },
    { label: '∟', insert: '∟', display: 'Góc vuông' },
    { label: '°', insert: '°', display: 'Độ' },
    
    // Complex numbers
    { label: 'ℂ', insert: 'ℂ', display: 'Số phức' },
    { label: 'ℝ', insert: 'ℝ', display: 'Số thực' },
    { label: 'ℕ', insert: 'ℕ', display: 'Số tự nhiên' },
    { label: 'ℤ', insert: 'ℤ', display: 'Số nguyên' },
    { label: 'ℚ', insert: 'ℚ', display: 'Số hữu tỉ' },
    
    // Fractions
    { label: '¼', insert: '¼', display: 'Một phần tư' },
    { label: '½', insert: '½', display: 'Một nửa' },
    { label: '¾', insert: '¾', display: 'Ba phần tư' },
    { label: '⅓', insert: '⅓', display: 'Một phần ba' },
    { label: '⅔', insert: '⅔', display: 'Hai phần ba' },
    
    // Arrows
    { label: '→', insert: '→', display: 'Mũi tên phải' },
    { label: '←', insert: '←', display: 'Mũi tên trái' },
    { label: '↑', insert: '↑', display: 'Mũi tên lên' },
    { label: '↓', insert: '↓', display: 'Mũi tên xuống' },
    { label: '⇒', insert: '⇒', display: 'Suy ra' },
    { label: '⇔', insert: '⇔', display: 'Tương đương' },
  ]

  const insertSymbol = (symbol: string) => {
    if (!textareaRef.current) return

    const textarea = textareaRef.current
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const text = textarea.value
    
    const before = text.substring(0, start)
    const after = text.substring(end)
    const newValue = before + symbol + after
    
    onChange(newValue)
    
    // Set cursor position after insertion
    setTimeout(() => {
      const newPosition = start + symbol.length
      textarea.selectionStart = newPosition
      textarea.selectionEnd = newPosition
      textarea.focus()
    }, 0)
  }

  const insertFormula = (formula: string) => {
    insertSymbol(formula)
  }

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value)
  }

  // Simple preview - just show the text with better formatting
  const renderPreview = () => {
    if (!value.trim()) return null
    
    return (
      <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
        <div className="text-sm font-medium text-gray-700 mb-2">Xem trước:</div>
        <div className="text-gray-800 whitespace-pre-wrap break-words font-serif text-lg leading-relaxed">
          {value}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleTextChange}
          placeholder={placeholder || "Nhập nội dung bài làm... Sử dụng $công thức$ cho toán học"}
          className="w-full h-40 px-3 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 resize-vertical font-mono text-sm"
        />
        
        {/* Math button */}
        <button
          type="button"
          onClick={() => setShowMathPanel(!showMathPanel)}
          className="absolute top-2 right-2 p-2 text-purple-600 hover:text-purple-800 hover:bg-purple-50 rounded-lg transition-colors"
          title="Chèn công thức toán học"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" />
          </svg>
        </button>
      </div>

      {/* Math symbols panel */}
      {showMathPanel && (
        <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg max-h-80 overflow-y-auto">
          <div className="text-sm font-medium text-purple-800 mb-3">Chèn ký hiệu toán học:</div>
          <div className="grid grid-cols-6 sm:grid-cols-10 gap-1">
            {mathSymbols.map((symbol, index) => (
              <button
                key={index}
                type="button"
                onClick={() => insertSymbol(symbol.insert)}
                className="p-2 text-lg bg-white border border-purple-200 rounded hover:bg-purple-100 hover:border-purple-300 transition-colors min-h-[40px] flex items-center justify-center"
                title={symbol.display}
              >
                {symbol.label}
              </button>
            ))}
          </div>
          
          {/* Quick patterns - not specific formulas */}
          <div className="mt-4 pt-3 border-t border-purple-200">
            <div className="text-sm font-medium text-purple-800 mb-2">Patterns thường dùng:</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => insertSymbol('∫ᵃᵇ')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Tích phân từ a đến b"
              >
                ∫ᵃᵇ
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('lim[x→]')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Giới hạn"
              >
                lim[x→]
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('Σᵢ₌₁ⁿ')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Tổng từ i=1 đến n"
              >
                Σᵢ₌₁ⁿ
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('f\'(x)')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Đạo hàm"
              >
                f\'(x)
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('√[n]')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Căn bậc n"
              >
                √[n]
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('z = a + bi')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Số phức"
              >
                z = a + bi
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('e^x')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Hàm mũ"
              >
                eˣ
              </button>
              <button
                type="button"
                onClick={() => insertSymbol('log[a]')}
                className="px-2 py-1 text-sm bg-white border border-purple-200 rounded hover:bg-purple-100"
                title="Logarit cơ số a"
              >
                log[a]
              </button>
            </div>
          </div>

          <div className="mt-3 text-xs text-purple-600">
            <div>💡 <strong>Hướng dẫn:</strong> Click vào ký hiệu để chèn vào vị trí con trở trong văn bản</div>
          </div>
        </div>
      )}

      {/* Preview */}
      {renderPreview()}
    </div>
  )
}

export default MathEditor