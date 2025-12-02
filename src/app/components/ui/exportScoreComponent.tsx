'use client'

import React, { useState } from 'react'
import { MdFileDownload, MdDescription, MdTableChart } from 'react-icons/md'
import * as XLSX from 'xlsx'
import { Document, Packer, Paragraph, Table, TableCell, TableRow, WidthType, AlignmentType, TextRun } from 'docx'
import GlassModal from '../common/GlassModal'

interface ExportDataItem {
  stt: number
  studentName: string
  studentId: string
  attemptNumber: number
  score: number
  startTime: string
  endTime?: string
  status: string
}

interface ExportData {
  test: {
    title: string
    description: string
    totalQuestions: number
    duration: number
    createdAt: string
  }
  students: ExportDataItem[]
}

interface Props {
  testId: string
  teacherId: string
  testTitle: string
  onClose?: () => void
}

export default function ExportScoreComponent({ testId, teacherId, testTitle, onClose }: Props) {
  const [loading, setLoading] = useState(false)
  const [exportData, setExportData] = useState<ExportData | null>(null)
  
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

  const fetchExportData = async () => {
    if (exportData) return exportData

    setLoading(true)
    try {
      console.log('Fetching export data for:', { testId, teacherId })
      const response = await fetch(`/api/teacher/tests/${testId}/export?teacherId=${teacherId}`)
      
      console.log('Export API response status:', response.status)
      
      if (response.ok) {
        const data = await response.json()
        console.log('Export data received:', data)
        setExportData(data)
        return data
      } else {
        const errorText = await response.text()
        console.error('Export API error:', errorText)
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Lỗi tải dữ liệu',
          message: `Không thể tải dữ liệu xuất khẩu: ${response.status} - ${errorText}`
        })
        return null
      }
    } catch (error) {
      console.error('Error fetching export data:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi',
        message: 'Có lỗi xảy ra khi tải dữ liệu: ' + (error as Error).message
      })
      return null
    } finally {
      setLoading(false)
    }
  }

  const exportToExcel = async () => {
    const data = await fetchExportData()
    if (!data) return

    try {
      const workbook = XLSX.utils.book_new()

      // Sheet 1: Thông tin bài kiểm tra
      const testInfoData = [
        ['THÔNG TIN BÀI KIỂM TRA'],
        [''],
        ['Tên bài kiểm tra:', data.test.title],
        ['Mô tả:', data.test.description || 'Không có'],
        ['Số câu hỏi:', data.test.totalQuestions],
        ['Thời gian làm bài:', `${data.test.duration} phút`],
        ['Ngày tạo:', new Date(data.test.createdAt).toLocaleString('vi-VN')],
        [''],
        ['DANH SÁCH ĐIỂM'],
        [''],
        ['Tổng số học sinh đã làm bài:', `${new Set(data.students.map((s: ExportDataItem) => s.studentId)).size} (không bao gồm giáo viên)`],
        ['Tổng số lượt làm bài:', `${data.students.length}`]
      ]

      const testInfoSheet = XLSX.utils.aoa_to_sheet(testInfoData)
      XLSX.utils.book_append_sheet(workbook, testInfoSheet, 'Thông tin')

      // Sheet 2: Điểm chi tiết - hiển thị tất cả lần làm bài
      const headers = [
        'STT',
        'Tên học sinh',
        'ID học sinh',
        'Lần làm',
        'Điểm số (0-10)',
        'Thời gian bắt đầu',
        'Thời gian kết thúc',
        'Trạng thái'
      ]

      const rows = data.students.map((student: ExportDataItem) => [
        student.stt,
        student.studentName,
        student.studentId,
        student.attemptNumber,
        student.score,
        new Date(student.startTime).toLocaleString('vi-VN'),
        student.endTime ? new Date(student.endTime).toLocaleString('vi-VN') : 'Chưa hoàn thành',
        student.status === 'completed' ? 'Hoàn thành' : 
        student.status === 'in-progress' ? 'Đang làm bài' : 'Hết thời gian'
      ])

      const scoresData = [headers, ...rows]
      const scoresSheet = XLSX.utils.aoa_to_sheet(scoresData)

      // Set column widths
      const columnWidths = [
        { wch: 5 },   // STT
        { wch: 25 },  // Tên học sinh
        { wch: 15 },  // ID học sinh
        { wch: 10 },  // Lần làm
        { wch: 15 },  // Điểm số
        { wch: 20 },  // Thời gian bắt đầu
        { wch: 20 },  // Thời gian kết thúc
        { wch: 15 }   // Trạng thái
      ]
      scoresSheet['!cols'] = columnWidths

      XLSX.utils.book_append_sheet(workbook, scoresSheet, 'Điểm chi tiết')

      // Generate filename
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')
      const filename = `Diem_${testTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.xlsx`

      // Export file
      XLSX.writeFile(workbook, filename)

      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: 'Xuất file Excel thành công!'
      })
    } catch (error) {
      console.error('Error exporting to Excel:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi xuất file',
        message: 'Có lỗi xảy ra khi xuất file Excel'
      })
    }
  }

  const exportToWord = async () => {
    const data = await fetchExportData()
    if (!data) return

    try {
      // Tạo header rows cho bảng
      const tableRows = [
        // Header row
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ 
                children: [new TextRun({ text: "STT", bold: true })],
                alignment: AlignmentType.CENTER
              })],
              width: { size: 800, type: WidthType.DXA }
            }),
            new TableCell({
              children: [new Paragraph({ 
                children: [new TextRun({ text: "Tên học sinh", bold: true })],
                alignment: AlignmentType.CENTER
              })],
              width: { size: 3000, type: WidthType.DXA }
            }),
            new TableCell({
              children: [new Paragraph({ 
                children: [new TextRun({ text: "ID học sinh", bold: true })],
                alignment: AlignmentType.CENTER
              })],
              width: { size: 1500, type: WidthType.DXA }
            }),
            new TableCell({
              children: [new Paragraph({ 
                children: [new TextRun({ text: "Lần làm", bold: true })],
                alignment: AlignmentType.CENTER
              })],
              width: { size: 1000, type: WidthType.DXA }
            }),
            new TableCell({
              children: [new Paragraph({ 
                children: [new TextRun({ text: "Điểm số", bold: true })],
                alignment: AlignmentType.CENTER
              })],
              width: { size: 1200, type: WidthType.DXA }
            }),
            new TableCell({
              children: [new Paragraph({ 
                children: [new TextRun({ text: "Trạng thái", bold: true })],
                alignment: AlignmentType.CENTER
              })],
              width: { size: 1500, type: WidthType.DXA }
            }),
          ],
        }),
        // Data rows
        ...data.students.map((student: ExportDataItem) => 
          new TableRow({
            children: [
              new TableCell({
                children: [new Paragraph({ 
                  children: [new TextRun(student.stt.toString())],
                  alignment: AlignmentType.CENTER
                })],
              }),
              new TableCell({
                children: [new Paragraph({ 
                  children: [new TextRun(student.studentName)],
                  alignment: AlignmentType.LEFT
                })],
              }),
              new TableCell({
                children: [new Paragraph({ 
                  children: [new TextRun(student.studentId)],
                  alignment: AlignmentType.CENTER
                })],
              }),
              new TableCell({
                children: [new Paragraph({ 
                  children: [new TextRun(student.attemptNumber.toString())],
                  alignment: AlignmentType.CENTER
                })],
              }),
              new TableCell({
                children: [new Paragraph({ 
                  children: [new TextRun(student.score.toString())],
                  alignment: AlignmentType.CENTER
                })],
              }),
              new TableCell({
                children: [new Paragraph({ 
                  children: [new TextRun(
                    student.status === 'completed' ? 'Hoàn thành' : 
                    student.status === 'in-progress' ? 'Đang làm bài' : 'Hết thời gian'
                  )],
                  alignment: AlignmentType.CENTER
                })],
              }),
            ],
          })
        )
      ]

      // Tạo document Word
      const doc = new Document({
        sections: [{
          children: [
            // Title
            new Paragraph({
              children: [new TextRun({ 
                text: "BẢNG ĐIỂM BÀI KIỂM TRA",
                bold: true,
                size: 32
              })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 400 }
            }),
            
            // Test info
            new Paragraph({
              children: [new TextRun({ 
                text: `Tên bài kiểm tra: ${data.test.title}`,
                size: 24
              })],
              spacing: { after: 200 }
            }),
            
            new Paragraph({
              children: [new TextRun({ 
                text: `Số câu hỏi: ${data.test.totalQuestions} | Thời gian: ${data.test.duration} phút`,
                size: 24
              })],
              spacing: { after: 200 }
            }),
            
            new Paragraph({
              children: [new TextRun({ 
                text: `Ngày tạo: ${new Date(data.test.createdAt).toLocaleString('vi-VN')}`,
                size: 24
              })],
              spacing: { after: 200 }
            }),
            
            new Paragraph({
              children: [new TextRun({ 
                text: `Tổng số học sinh đã làm bài: ${data.students.length} (không bao gồm giáo viên)`,
                size: 24
              })],
              spacing: { after: 400 }
            }),

            // Table
            new Table({
              rows: tableRows,
              width: {
                size: 8000,
                type: WidthType.DXA,
              },
            }),
          ],
        }],
      })

      // Generate filename
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')
      const filename = `Diem_${testTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.docx`

      // Export file
      const buffer = await Packer.toBuffer(doc)
      const blob = new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      setModal({
        isOpen: true,
        type: 'success',
        title: 'Thành công',
        message: 'Xuất file Word thành công!'
      })
    } catch (error) {
      console.error('Error exporting to Word:', error)
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Lỗi xuất file',
        message: 'Có lỗi xảy ra khi xuất file Word'
      })
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-800">Xuất điểm</h3>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        )}
      </div>

      <div className="mb-4">
        <p className="text-sm text-gray-600 mb-4">
          Xuất bảng điểm của bài kiểm tra: <strong>{testTitle}</strong>
        </p>
        <p className="text-xs text-gray-500">
          Chọn định dạng file muốn xuất:
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border-2 border-gray-200 rounded-lg p-4 hover:border-green-300 transition">
          <div className="text-center mb-3">
            <MdTableChart size={32} className="mx-auto text-green-600 mb-2" />
            <h4 className="font-medium text-gray-800">Microsoft Excel</h4>
            <p className="text-xs text-gray-500">Định dạng .xlsx, có thể chỉnh sửa</p>
          </div>
          <button
            onClick={exportToExcel}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
          >
            <MdTableChart size={16} />
            <span>Xuất Excel</span>
            {loading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
          </button>
        </div>

        <div className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-300 transition">
          <div className="text-center mb-3">
            <MdDescription size={32} className="mx-auto text-blue-600 mb-2" />
            <h4 className="font-medium text-gray-800">Word Document</h4>
            <p className="text-xs text-gray-500">Định dạng .docx, có thể chỉnh sửa</p>
          </div>
          <button
            onClick={exportToWord}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
          >
            <MdDescription size={16} />
            <span>Xuất Word</span>
            {loading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
          </button>
        </div>
      </div>

      {exportData && (
        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <h4 className="font-medium text-gray-800 mb-2">Thông tin xuất khẩu:</h4>
          <div className="text-sm text-gray-600 space-y-1">
            <p>• Tổng số học sinh đã làm bài: {exportData.students.length} (không bao gồm giáo viên)</p>
            <p>• Bài kiểm tra: {exportData.test.title}</p>
            <p>• Số câu hỏi: {exportData.test.totalQuestions}</p>
          </div>
        </div>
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
