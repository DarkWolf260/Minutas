import React from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';
import { useUser } from '@/components/providers/user-provider';

export const PlantillasHeader = () => {
  const { isAdmin } = useUser();

  if (!isAdmin) return null;

  return (
    <AppBarActionPortal>
      <Button variant="outline" size="sm" asChild className="h-9 px-3 gap-1.5 rounded-xl font-semibold">
        <Link to="/admin/templates">
          <Shield className="h-3.5 w-3.5 text-primary" />
          <span>Gestionar en Panel Admin</span>
        </Link>
      </Button>
    </AppBarActionPortal>
  );
};
