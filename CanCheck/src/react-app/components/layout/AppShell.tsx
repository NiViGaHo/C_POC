import React from 'react'
import { Button } from '@/react-app/components/ui/button'
import { cn } from '@/lib/utils'

interface AppShellProps {
  children: React.ReactNode
  className?: string
}

export const AppShell: React.FC<AppShellProps> = ({ children, className }) => {
  return (
    <div className="min-h-screen bg-background">
      {/* Mobile-Optimized Top Navigation Bar */}
      <header className="border-b border-border bg-card shadow-sm sticky top-0 z-40 pt-safe">
        <div className="px-lg md:px-xl lg:px-3xl">
          <div className="flex h-16 items-center justify-between">
            {/* Product Name */}
            <div className="flex items-center">
              <h1 className="text-lg font-semibold text-foreground truncate">
                Factory QA Scanner
              </h1>
            </div>

            {/* Right Side - Simplified for Mobile */}
            <div className="flex items-center gap-sm">
              {/* User Avatar */}
              <Button 
                variant="ghost" 
                size="icon"
                className="rounded-full"
                data-testid="user-menu"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
                  LH
                </div>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Mobile Optimized Padding */}
      <main className={cn("pb-safe px-lg md:px-xl lg:px-3xl", className)}>
        {children}
      </main>
    </div>
  )
}


