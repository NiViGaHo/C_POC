import React from 'react'
import { Clock, CheckCircle, Settings } from 'lucide-react'
import { Button } from '@/react-app/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/react-app/components/ui/card'
import { Badge } from '@/react-app/components/ui/badge'
import { Banner } from '@/react-app/components/ui/banner'
import { Skeleton } from '@/react-app/components/ui/skeleton'

interface DashboardScreenProps {
  loading?: boolean
  hasMissedRuns?: boolean
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ 
  loading = false, 
  hasMissedRuns = false 
}) => {
  if (loading) {
    return (
      <div className="space-y-xl">
        <div className="space-y-lg">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <div className="flex h-8 w-8 rounded-full bg-muted"></div>
                    <div>
                      <div className="h-5 bg-muted rounded w-32 mb-2"></div>
                      <div className="h-4 bg-muted rounded w-24"></div>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-lg">
                  <div className="text-center space-y-md">
                    <div className="h-8 bg-muted rounded w-20 mx-auto"></div>
                    <div className="h-4 bg-muted rounded w-16 mx-auto"></div>
                    <div className="h-6 bg-muted rounded w-12 mx-auto"></div>
                  </div>
                  <div className="h-12 bg-muted rounded"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-xl">
      <div className="space-y-lg">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-2">Oversigt over QA-tjek og status</p>
        </div>

        {hasMissedRuns && (
          <Banner 
            variant="warning" 
            title="Der er manglende tjek"
            dismissible
            onDismiss={() => {}}
          >
            Flere planlagte kvalitetssikringer er blevet overset.{' '}
            <Button variant="link" className="p-0 h-auto text-warning underline">
              Se detaljer
            </Button>
          </Banner>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
          <Card className="border-l-4 border-l-primary">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                  <Clock className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <div className="text-lg font-semibold">Næste QA-tjek</div>
                  <div className="text-sm text-muted-foreground">Planlagt kvalitetssikring</div>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-lg">
              <div className="text-center space-y-md">
                <div className="text-3xl font-bold text-foreground">14:30</div>
                <div className="text-sm text-muted-foreground">Om 2t 15min</div>
                <Badge variant="warning" className="text-xs">Pending</Badge>
              </div>
              <Button 
                size="lg"
                className="w-full" 
                variant="primary"
                data-testid="start-check-button"
              >
                <Clock className="h-4 w-4 mr-2" />
                Start tjek nu
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-success/10">
                  <CheckCircle className="h-4 w-4 text-success" />
                </div>
                <div>
                  <div className="text-lg font-semibold">Seneste verificering</div>
                  <div className="text-sm text-muted-foreground">Sidste bekræftede dato</div>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-lg">
              <div className="text-center space-y-md">
                <div className="text-2xl font-bold text-foreground">21. august 2024</div>
                <div className="text-sm text-muted-foreground">2024-08-21 · Produktionsdato</div>
                <Badge variant="success" className="text-xs">Bekræftet</Badge>
              </div>
              <div className="text-center">
                <span className="text-xs text-muted-foreground">3 timer siden</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                  <Settings className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <div className="text-lg font-semibold">Standardformat</div>
                  <div className="text-sm text-muted-foreground">Holdets dateformat</div>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-lg">
              <div className="text-center space-y-md">
                <div className="font-mono text-2xl font-bold bg-muted px-lg py-md rounded-control">DD.MM.YYYY</div>
                <div className="text-sm text-muted-foreground">Eksempel: 21.08.2024</div>
              </div>
              <Button 
                variant="secondary" 
                size="lg"
                className="w-full"
                data-testid="edit-format-button"
              >
                <Settings className="h-4 w-4 mr-2" />
                Redigér format
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}



