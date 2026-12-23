import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card } from '@/src/components/ui/card';
import { Button } from '@/src/components/ui/button';

export function NotFoundPage() {
  return (
    <Card className="mx-auto my-12 max-w-md px-6 py-14 text-center">
      <div className="font-mono text-3xl font-semibold text-muted-foreground">404</div>
      <h1 className="mt-2 text-lg font-semibold text-foreground">Page not found</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        The route you opened does not exist in IPO Desk.
      </p>
      <Link to="/" className="mt-6 inline-block">
        <Button variant="secondary" size="sm">
          <ArrowLeft className="h-4 w-4" />
          Back to Live GMP Board
        </Button>
      </Link>
    </Card>
  );
}
