import React from 'react'
import { useRouter } from 'next/navigation'
import { MdArrowBack } from 'react-icons/md'
function BackButton() {
    const router = useRouter()
    const handleback= () => {
        router.back()
    }
  return (
    <button onClick={handleback} className='flex items-center text-blue-800 hover:text-blue-800 text-lg font-medium'>
        <MdArrowBack className='mr-1 text-xl' />
        Quay lại
    </button>
  )
}

export default BackButton
