import React from 'react';
import { User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UserAccountMenu } from '@/components/layout/user-account-menu';

interface NavUserMenuProps {
  profile: any;
  analyst: any;
  displayName: string;
  displayDepartment: string;
  initials: string;
}

export const NavUserMenu = ({ profile, analyst, displayName, displayDepartment }: NavUserMenuProps) => {
  const [avatarError, setAvatarError] = React.useState(false);

  React.useEffect(() => {
    setAvatarError(false);
  }, [profile?.avatarUrl]);

  return (
    <UserAccountMenu
      variant="mobile"
      align="end"
      displayName={displayName}
      displayDepartment={displayDepartment}
      trigger={
        <button
          type="button"
          title={`Cuenta: ${displayName}`}
          aria-label="Menú de usuario"
          className="relative flex h-9 w-9 shrink-0 aspect-square items-center justify-center rounded-full border border-primary/25 bg-primary/10 hover:bg-primary/20 active:scale-95 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-xs group cursor-pointer overflow-hidden"
        >
          {profile?.avatarUrl && !avatarError && !analyst ? (
            <img
              src={profile.avatarUrl}
              alt={displayName}
              className="h-full w-full object-cover rounded-full"
              onError={() => setAvatarError(true)}
            />
          ) : (
            <div
              className={cn(
                'flex h-full w-full items-center justify-center rounded-full transition-colors',
                analyst
                  ? 'bg-primary text-primary-foreground'
                  : 'text-primary group-hover:text-primary/90'
              )}
            >
              <User className="h-3.5 w-3.5" strokeWidth={1.9} />
            </div>
          )}
          {analyst && (
            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-background animate-pulse" />
          )}
        </button>
      }
    />
  );
};
