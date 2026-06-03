import {
  MdHome,
  MdNoteAdd,
  MdAssessment,
  MdPerson,
  MdLibraryBooks,
  MdPeople,
  MdAdminPanelSettings,
  MdQuiz,
  MdHistory,
  MdSchool,
  MdClass,
  MdVideoCall,
  MdCalendarToday
} from 'react-icons/md';


export interface MenuItem {
  icon: any;
  label: string;
  path: string;
}
export const adminMenuItems = [
  { icon: MdHome, label: 'Trang chủ', path: '/admin' },
  { icon: MdPeople, label: 'Quản lý tài khoản', path: '/admin/account-management' },
  { icon: MdSchool, label: 'Quản lý lớp học', path: '/admin/classrooms' },
  { icon: MdLibraryBooks, label: 'Ngân hàng câu hỏi', path: '/admin/question-bank' },
]

// Menu items for teachers (all functions)
export const teacherMenuItems: MenuItem[] = [
  { icon: MdHome, label: 'Trang chủ', path: '/dashboard' },
  { icon: MdNoteAdd, label: 'Tạo bài kiểm tra', path: '/create-test' },
  { icon: MdAssessment, label: 'Quản lý bài kiểm tra', path: '/test-management' },
  { icon: MdLibraryBooks, label: 'Bộ câu hỏi', path: '/question-set' },
  { icon: MdSchool, label: 'Quản lý lớp học', path: '/online-classroom' },
]

// Menu items for students (limited functions)
export const studentMenuItems: MenuItem[] = [
  { icon: MdHome, label: 'Trang chủ', path: '/dashboard' },
  { icon: MdCalendarToday, label: 'Lịch thi', path: '/exam-schedule' },
  { icon: MdQuiz, label: 'Làm bài kiểm tra', path: '/take-test' },
  { icon: MdHistory, label: 'Lịch sử bài kiểm tra', path: '/test-history' },
  { icon: MdClass, label: 'Lớp học của tôi', path: '/online-classroom' },
]

// Legacy export for backward compatibility
export const menuItems: MenuItem[] = teacherMenuItems

export const bottomMenuItems: MenuItem[] = [
  { icon: MdPerson, label: 'Thông tin cá nhân', path: '/profile' },
];
