import ClientLayout from '@/app/components/layout/clientLayout'
import Providers from './providers'

export default function WithSidebarLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <ClientLayout>{children}</ClientLayout>
    </Providers>
  )
}