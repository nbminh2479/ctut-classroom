import Link from 'next/link'
import { MdQuiz } from 'react-icons/md'

export default function CreateTestButton() {
  return (
    <Link href="/new-test" prefetch>
      <div className="w-full max-w-xs h-20 md:w-60 md:h-28 flex flex-col items-center justify-center 
                      bg-amber-500 shadow-lg shadow-amber-800 rounded-xl text-white 
                      hover:bg-amber-600 transition cursor-pointer">
        <MdQuiz size={40} color="white" />
        <span className="mt-2 text-lg font-semibold">Tạo bài kiểm tra</span>
      </div>
    </Link>
  )
}
