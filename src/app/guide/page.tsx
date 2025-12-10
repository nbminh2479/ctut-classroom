'use client'

import Link from 'next/link'
import { FaArrowLeft, FaUser, FaGraduationCap, FaChalkboardTeacher, FaBook, FaClipboardList, FaHistory, FaUserCog, FaCog, FaShieldAlt, FaEye, FaEdit, FaPlus, FaDownload, FaUpload } from 'react-icons/fa'
import { MdQuiz, MdAssignment, MdDashboard, MdPeople, MdBook, MdVisibility, MdEdit, MdDelete, MdPublic, MdLock } from 'react-icons/md'

export default function GuidePage() {
  return (
    <div className="min-h-screen font-sans bg-gradient-to-br from-indigo-100 via-sky-200 to-white">
      {/* Header */}
      <div className="bg-white/20 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/">
                <button className="flex items-center gap-2 text-gray-600 hover:text-indigo-600 transition-colors">
                  <FaArrowLeft size={16} />
                  <span>Trang chủ</span>
                </button>
              </Link>
              <div className="w-px h-6 bg-gray-300"></div>
              <h1 className="text-xl font-bold text-gray-800">Hướng dẫn sử dụng</h1>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        {/* Giới thiệu */}
        <div className="bg-white rounded-lg shadow-md p-8 mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Chào mừng đến với CTUT-CLASSROOM</h2>
          <p className="text-gray-600 text-lg leading-relaxed">
            CTUT-CLASSROOM là hệ thống tạo và quản lý bài kiểm tra trắc nghiệm trực tuyến dành cho giáo viên và học sinh.
            Hệ thống cung cấp các công cụ mạnh mẽ để tạo đề thi, quản lý ngân hàng câu hỏi và theo dõi kết quả học tập.
          </p>
          
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-6 bg-blue-50 rounded-lg">
              <FaChalkboardTeacher className="text-blue-600 text-4xl mx-auto mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">Dành cho Giáo viên</h3>
              <p className="text-gray-600 text-sm">Tạo đề thi, quản lý câu hỏi, theo dõi kết quả</p>
            </div>
            <div className="text-center p-6 bg-green-50 rounded-lg">
              <FaGraduationCap className="text-green-600 text-4xl mx-auto mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">Dành cho Học sinh</h3>
              <p className="text-gray-600 text-sm">Làm bài kiểm tra, xem kết quả, theo dõi lịch sử</p>
            </div>
            <div className="text-center p-6 bg-purple-50 rounded-lg">
              <FaShieldAlt className="text-purple-600 text-4xl mx-auto mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">Bảo mật cao</h3>
              <p className="text-gray-600 text-sm">Chống gian lận, giám sát trong quá trình thi</p>
            </div>
          </div>
        </div>

        {/* File mẫu Excel */}
        <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg shadow-md p-8 mb-8 border border-green-200">
          <div className="flex items-center gap-3 mb-4">
            <FaDownload className="text-green-600 text-3xl" />
            <h2 className="text-2xl font-bold text-gray-900">Tải file mẫu Excel cải tiến</h2>
          </div>
          <p className="text-gray-700 mb-6 leading-relaxed">
            Hệ thống đã được cải tiến để hỗ trợ <strong>3 loại câu hỏi</strong>: 1A (một đáp án), 2A (nhiều đáp án), và Form (điền khuyết). 
            Sử dụng ký hiệu <code className="bg-gray-100 px-1 rounded">[#]</code> để phân tách đáp án trong cột CorrectAnswer.
          </p>
          
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 mb-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <FaBook className="text-blue-600" />
                  File mẫu Excel cải tiến (Hỗ trợ 1A, 2A, Form)
                </h3>
                <p className="text-gray-600 text-sm mb-2">
                  File Excel với format mới hỗ trợ đầy đủ 3 loại câu hỏi và tự động nhận diện loại câu hỏi
                </p>
                <ul className="text-gray-500 text-xs space-y-1">
                  <li>• Định dạng: .xlsx (Excel 2007+)</li>
                  <li>• <strong>1A:</strong> Một đáp án đúng (trắc nghiệm thông thường)</li>
                  <li>• <strong>2A:</strong> Nhiều đáp án đúng (sử dụng [#] phân tách)</li>
                  <li>• <strong>Form:</strong> Điền khuyết (sử dụng [#] cho nhiều đáp án)</li>
                  <li>• Tự động nhận diện loại câu nếu không có cột Type</li>
                </ul>
              </div>
              <div className="flex-shrink-0">
                <a 
                  href="/sample-questions-enhanced.xlsx"
                  download="sample-questions-enhanced.xlsx"
                  className="inline-flex items-center gap-3 bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white px-6 py-3 rounded-lg transition-all duration-300 shadow-lg hover:shadow-xl font-medium"
                >
                  <FaDownload className="text-lg" />
                  <span>Tải file mẫu mới</span>
                </a>
              </div>
            </div>
          </div>

          {/* Format examples */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-200 mb-6">
            <h3 className="font-semibold text-blue-800 mb-4 flex items-center gap-2">
              📊 Ví dụ format các loại câu hỏi
            </h3>
            
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg p-4 border border-orange-200">
                <h4 className="font-medium text-orange-700 mb-2 flex items-center gap-1">
                  🔸 Loại 1A - Một đáp án
                </h4>
                <div className="text-xs space-y-1">
                  <div><strong>Question:</strong> Thủ đô của Việt Nam?</div>
                  <div><strong>Answer1:</strong> Hà Nội</div>
                  <div><strong>Answer2:</strong> TP.HCM</div>
                  <div><strong>Answer3:</strong> Đà Nẵng</div>
                  <div><strong>Answer4:</strong> Huế</div>
                  <div className="text-green-600"><strong>CorrectAnswer:</strong> Hà Nội</div>
                  <div><strong>Type:</strong> 1A</div>
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-purple-200">
                <h4 className="font-medium text-purple-700 mb-2 flex items-center gap-1">
                  🔸 Loại 2A - Nhiều đáp án
                </h4>
                <div className="text-xs space-y-1">
                  <div><strong>Question:</strong> Phép tính nào = 10?</div>
                  <div><strong>Answer1:</strong> 2 + 8</div>
                  <div><strong>Answer2:</strong> 5 + 3</div>
                  <div><strong>Answer3:</strong> 6 + 4</div>
                  <div><strong>Answer4:</strong> 4 + 2</div>
                  <div className="text-green-600"><strong>CorrectAnswer:</strong> 2 + 8<span className="text-red-500">[#]</span>6 + 4</div>
                  <div><strong>Type:</strong> 2A</div>
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-green-200">
                <h4 className="font-medium text-green-700 mb-2 flex items-center gap-1">
                  🔸 Loại Form - Điền khuyết
                </h4>
                <div className="text-xs space-y-1">
                  <div><strong>Question:</strong> VN có ___ tỉnh thành?</div>
                  <div><strong>Answer1-4:</strong> (để trống)</div>
                  <div className="text-green-600"><strong>CorrectAnswer:</strong> 63<span className="text-red-500">[#]</span>sáu mười ba</div>
                  <div><strong>Type:</strong> Form</div>
                </div>
              </div>
            </div>
            
            <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
              <p className="text-sm text-yellow-800">
                <strong>💡 Lưu ý:</strong> Sử dụng <code className="bg-yellow-100 px-1 rounded">[#]</code> để phân tách nhiều đáp án đúng. 
                Cột Type có thể để trống, hệ thống sẽ tự nhận diện.
              </p>
            </div>
          </div>

          <div className="mt-6 grid md:grid-cols-3 gap-4">
            <div className="bg-white/50 rounded-lg p-4 text-center">
              <div className="text-green-600 text-2xl mb-2">1</div>
              <h4 className="font-semibold text-gray-800 text-sm mb-1">Tải file mẫu</h4>
              <p className="text-gray-600 text-xs">Nhấn nút tải về phía trên</p>
            </div>
            <div className="bg-white/50 rounded-lg p-4 text-center">
              <div className="text-blue-600 text-2xl mb-2">2</div>
              <h4 className="font-semibold text-gray-800 text-sm mb-1">Điền câu hỏi</h4>
              <p className="text-gray-600 text-xs">Thay thế bằng câu hỏi của bạn</p>
            </div>
            <div className="bg-white/50 rounded-lg p-4 text-center">
              <div className="text-purple-600 text-2xl mb-2">3</div>
              <h4 className="font-semibold text-gray-800 text-sm mb-1">Upload lên hệ thống</h4>
              <p className="text-gray-600 text-xs">Tạo bộ câu hỏi hoặc bài kiểm tra</p>
            </div>
          </div>
        </div>

        {/* Hướng dẫn cho Giáo viên */}
        <div className="bg-white rounded-lg shadow-md p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <FaChalkboardTeacher className="text-blue-600 text-3xl" />
            <h2 className="text-2xl font-bold text-gray-900">Hướng dẫn cho Giáo viên</h2>
          </div>

          <div className="space-y-8">
            {/* Quản lý bộ câu hỏi */}
            <div className="border-l-4 border-blue-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <MdBook className="text-blue-600" />
                Quản lý Bộ câu hỏi
              </h3>
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaPlus className="text-green-600" />
                    Tạo bộ câu hỏi mới
                  </h4>
                  <p className="text-gray-600 mb-3 text-sm">
                    <strong>Phương pháp khuyến nghị:</strong> Sử dụng file Excel để tạo bộ câu hỏi nhanh chóng và hiệu quả.
                  </p>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Vào menu "Bộ câu hỏi" trên sidebar</li>
                    <li>Nhấn nút "Tạo bộ câu hỏi mới"</li>
                    <li>Điền thông tin: Tiêu đề, mô tả, môn học</li>
                    <li><strong>Nhấn nút "Tải lên từ Excel"</strong> để import câu hỏi từ file</li>
                    <li>Hoặc thêm câu hỏi thủ công với 4 đáp án (A, B, C, D)</li>
                    <li>Chọn đáp án đúng và có thể thêm hình ảnh</li>
                    <li>Chọn chế độ công khai hoặc riêng tư</li>
                  </ol>
                </div>
                
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaEdit className="text-blue-600" />
                    Chỉnh sửa bộ câu hỏi
                  </h4>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Tìm bộ câu hỏi cần chỉnh sửa</li>
                    <li>Nhấn nút "Chi tiết" để xem và chỉnh sửa</li>
                    <li>Sử dụng tab "Chỉnh sửa" để cập nhật thông tin</li>
                    <li>Chỉnh sửa từng câu hỏi hoặc thêm câu hỏi mới</li>
                  </ol>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaUpload className="text-purple-600" />
                    Import từ Excel (Khuyến nghị)
                  </h4>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                    <h5 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                      <FaDownload className="text-blue-600" />
                      Tải file mẫu Excel
                    </h5>
                    <p className="text-blue-700 text-sm mb-3">
                      Để tạo bộ câu hỏi nhanh chóng, hãy tải về file mẫu Excel và điền thông tin theo đúng định dạng:
                    </p>
                    <a 
                      href="/api/download/sample-questions"
                      download="sample-questions.xlsx"
                      className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors text-sm font-medium"
                    >
                      <FaDownload />
                      Tải file mẫu Excel
                    </a>
                  </div>
                  
                  <h5 className="font-semibold text-gray-800 mb-2">Cấu trúc file Excel:</h5>
                  <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-100">
                          <th className="border border-gray-300 px-3 py-2 text-left">Question</th>
                          <th className="border border-gray-300 px-3 py-2 text-left">Answer1</th>
                          <th className="border border-gray-300 px-3 py-2 text-left">Answer2</th>
                          <th className="border border-gray-300 px-3 py-2 text-left">Answer3</th>
                          <th className="border border-gray-300 px-3 py-2 text-left">Answer4</th>
                          <th className="border border-gray-300 px-3 py-2 text-left">CorrectAnswer</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-gray-300 px-3 py-2">Việt Nam hiện nay có bao nhiêu tỉnh thành?</td>
                          <td className="border border-gray-300 px-3 py-2">63</td>
                          <td className="border border-gray-300 px-3 py-2">34</td>
                          <td className="border border-gray-300 px-3 py-2">64</td>
                          <td className="border border-gray-300 px-3 py-2">35</td>
                          <td className="border border-gray-300 px-3 py-2">34</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <h5 className="font-semibold text-gray-800 mb-2">Các bước thực hiện:</h5>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Tải file mẫu Excel từ nút phía trên</li>
                    <li>Mở file bằng Microsoft Excel hoặc Google Sheets</li>
                    <li>Điền thông tin câu hỏi theo đúng cột:</li>
                    <ul className="list-disc list-inside ml-6 mt-2 space-y-1 text-sm">
                      <li><strong>Câu hỏi:</strong> Nội dung câu hỏi</li>
                      <li><strong>Đáp án A, B, C, D:</strong> 4 lựa chọn trả lời</li>
                      <li><strong>Đáp án đúng:</strong> Chỉ điền A, B, C hoặc D</li>
                      <li><strong>Mức độ:</strong> Dễ, Trung bình hoặc Khó</li>
                    </ul>
                    <li>Lưu file Excel (.xlsx)</li>
                    <li>Trong trang tạo bộ câu hỏi, nhấn "Tải lên từ Excel"</li>
                    <li>Chọn file vừa tạo và nhấn "Upload"</li>
                    <li>Kiểm tra dữ liệu preview và nhấn "Xác nhận"</li>
                  </ol>

                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mt-4">
                    <h6 className="font-semibold text-yellow-800 text-sm mb-1">💡 Lưu ý quan trọng:</h6>
                    <ul className="text-yellow-700 text-sm space-y-1">
                      <li>• Đáp án đúng chỉ được điền A, B, C hoặc D (không viết hoa thường)</li>
                      <li>• Mức độ chỉ được điền: "Dễ", "Trung bình" hoặc "Khó"</li>
                      <li>• Không để trống các ô bắt buộc</li>
                      <li>• File Excel phải có đúng 8 cột như mẫu</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Quản lý bài kiểm tra */}
            <div className="border-l-4 border-green-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <MdQuiz className="text-green-600" />
                Quản lý Bài kiểm tra
              </h3>
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaPlus className="text-green-600" />
                    Tạo bài kiểm tra mới
                  </h4>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                    <p className="text-blue-700 text-sm">
                      <strong>💡 Mẹo:</strong> Tạo bộ câu hỏi từ Excel trước, sau đó sử dụng bộ câu hỏi đó để tạo bài kiểm tra sẽ nhanh hơn nhiều!
                    </p>
                  </div>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Vào menu "Tạo bài kiểm tra"</li>
                    <li>Điền thông tin cơ bản: Tiêu đề, mô tả, thời gian làm bài</li>
                    <li><strong>Chọn bộ câu hỏi đã tạo từ Excel</strong> để tạo đề thi</li>
                    <li>Hoặc tải lên file Excel trực tiếp để tạo đề thi</li>
                    <li>Cấu hình số câu hỏi cho mỗi mức độ (Dễ, Trung bình, Khó)</li>
                    <li>Thiết lập thời gian bắt đầu và kết thúc (tùy chọn)</li>
                    <li>Cấu hình điểm đạt, cho phép xem lại, số lần làm tối đa</li>
                  </ol>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <MdVisibility className="text-blue-600" />
                    Theo dõi kết quả
                  </h4>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Vào menu "Quản lý bài kiểm tra"</li>
                    <li>Chọn bài kiểm tra cần xem kết quả</li>
                    <li>Xem danh sách học sinh đã làm bài và điểm số</li>
                    <li>Xem chi tiết bài làm của từng học sinh</li>
                    <li>Xuất kết quả ra file Excel</li>
                  </ol>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaDownload className="text-orange-600" />
                    Xuất kết quả
                  </h4>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Trong trang chi tiết bài kiểm tra</li>
                    <li>Nhấn nút "Xuất kết quả"</li>
                    <li>File Excel sẽ được tải về với danh sách điểm</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Dashboard và thống kê */}
            <div className="border-l-4 border-purple-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <MdDashboard className="text-purple-600" />
                Dashboard và Thống kê
              </h3>
              <div className="bg-gray-50 p-4 rounded-lg">
                <ul className="list-disc list-inside text-gray-600 space-y-2 ml-4">
                  <li>Xem tổng quan số bài kiểm tra đã tạo</li>
                  <li>Theo dõi số bộ câu hỏi đã tạo</li>
                  <li>Truy cập nhanh các chức năng chính</li>
                  <li>Xem lịch sử hoạt động gần đây</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Hướng dẫn cho Học sinh */}
        <div className="bg-white rounded-lg shadow-md p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <FaGraduationCap className="text-green-600 text-3xl" />
            <h2 className="text-2xl font-bold text-gray-900">Hướng dẫn cho Học sinh</h2>
          </div>

          <div className="space-y-8">
            {/* Làm bài kiểm tra */}
            <div className="border-l-4 border-green-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <MdQuiz className="text-green-600" />
                Làm bài kiểm tra
              </h3>
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaClipboardList className="text-blue-600" />
                    Tham gia bài kiểm tra
                  </h4>
                  <ol className="list-decimal list-inside text-gray-600 space-y-1 ml-4">
                    <li>Nhận mã bài kiểm tra từ giáo viên</li>
                    <li>Vào trang chủ và nhấn "Làm bài kiểm tra"</li>
                    <li>Nhập mã bài kiểm tra</li>
                    <li>Điền thông tin cá nhân (họ tên, mã sinh viên)</li>
                    <li>Nhấn "Bắt đầu làm bài"</li>
                  </ol>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaCog className="text-orange-600" />
                    Trong quá trình làm bài
                  </h4>
                  <ul className="list-disc list-inside text-gray-600 space-y-2 ml-4">
                    <li>Giữ toàn màn hình trong suốt quá trình thi</li>
                    <li>Không thoát khỏi trình duyệt hoặc chuyển tab</li>
                    <li>Chọn đáp án bằng cách nhấn vào A, B, C, hoặc D</li>
                    <li>Sử dụng nút "Câu trước" và "Câu tiếp" để điều hướng</li>
                    <li>Theo dõi thời gian còn lại ở góc màn hình</li>
                    <li>Bài thi sẽ tự động nộp khi hết thời gian</li>
                  </ul>
                </div>

                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                  <h4 className="font-semibold text-red-800 mb-2 flex items-center gap-2">
                    <FaShieldAlt className="text-red-600" />
                    Lưu ý về chống gian lận
                  </h4>
                  <ul className="list-disc list-inside text-red-700 space-y-1 ml-4">
                    <li>Hệ thống sẽ cảnh báo nếu thoát toàn màn hình</li>
                    <li>Chụp màn hình trong quá trình thi có thể bị phát hiện</li>
                    <li>Tránh sử dụng các phần mềm khác khi đang thi</li>
                    <li>Quá nhiều vi phạm có thể dẫn đến hủy bài thi</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Xem kết quả */}
            <div className="border-l-4 border-blue-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FaEye className="text-blue-600" />
                Xem kết quả và lịch sử
              </h3>
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2">Xem kết quả ngay lập tức</h4>
                  <ul className="list-disc list-inside text-gray-600 space-y-1 ml-4">
                    <li>Sau khi nộp bài, xem điểm số và kết quả</li>
                    <li>Xem đáp án đúng (nếu giáo viên cho phép)</li>
                    <li>So sánh đáp án của bạn với đáp án đúng</li>
                  </ul>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <FaHistory className="text-purple-600" />
                    Lịch sử bài kiểm tra (với tài khoản)
                  </h4>
                  <ul className="list-disc list-inside text-gray-600 space-y-1 ml-4">
                    <li>Đăng nhập vào hệ thống</li>
                    <li>Vào menu "Lịch sử bài kiểm tra"</li>
                    <li>Xem tất cả bài kiểm tra đã hoàn thành</li>
                    <li>Xem lại chi tiết từng bài thi</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Dashboard học sinh */}
            <div className="border-l-4 border-orange-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <MdDashboard className="text-orange-600" />
                Dashboard cá nhân
              </h3>
              <div className="bg-gray-50 p-4 rounded-lg">
                <ul className="list-disc list-inside text-gray-600 space-y-2 ml-4">
                  <li>Xem tổng số bài kiểm tra đã hoàn thành</li>
                  <li>Theo dõi điểm số trung bình</li>
                  <li>Truy cập nhanh vào các bài kiểm tra khả dụng</li>
                  <li>Xem lịch sử hoạt động gần đây</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Tính năng chung */}
        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex items-center gap-3 mb-6">
            <FaCog className="text-gray-600 text-3xl" />
            <h2 className="text-2xl font-bold text-gray-900">Tính năng chung</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="border-l-4 border-indigo-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FaUserCog className="text-indigo-600" />
                Quản lý tài khoản
              </h3>
              <ul className="list-disc list-inside text-gray-600 space-y-2 ml-4">
                <li>Đăng ký tài khoản giáo viên hoặc học sinh</li>
                <li>Đăng nhập để sử dụng đầy đủ tính năng</li>
                <li>Cập nhật thông tin cá nhân</li>
                <li>Đổi mật khẩu bảo mật</li>
              </ul>
            </div>

            <div className="border-l-4 border-red-500 pl-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FaShieldAlt className="text-red-600" />
                Bảo mật và An toàn
              </h3>
              <ul className="list-disc list-inside text-gray-600 space-y-2 ml-4">
                <li>Hệ thống chống gian lận tự động</li>
                <li>Giám sát hoạt động trong quá trình thi</li>
                <li>Mã hóa dữ liệu và bảo mật thông tin</li>
                <li>Khôi phục phiên làm bài khi gián đoạn</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
