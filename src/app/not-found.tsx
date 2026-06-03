import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full text-center border border-gray-100">
        <div className="text-7xl mb-6">🚫</div>
        <h1 className="text-3xl font-bold text-red-600 mb-4">404</h1>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Không tìm thấy trang</h2>
        <p className="text-gray-600 mb-8 leading-relaxed">
          Trang bạn đang tìm kiếm không tồn tại hoặc bạn không có quyền truy cập vào trang này.
        </p>
        <Link 
          href="/"
          className="inline-block w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold shadow-md hover:shadow-lg active:scale-95"
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  )
}
