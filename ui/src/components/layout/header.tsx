import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  PersonIcon,
  ExitIcon,
  GearIcon,
  DesktopIcon,
  LayersIcon,
} from "@radix-ui/react-icons";

interface NavItem {
  label: string;
  href: string;
  icon?: React.ReactNode;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  {
    label: "Sessions",
    href: "/",
    icon: <DesktopIcon className="h-4 w-4" />,
  },
  {
    label: "Projects",
    href: "/projects",
    icon: <LayersIcon className="h-4 w-4" />,
  },
];

const adminNavItems: NavItem[] = [
  {
    label: "Users",
    href: "/admin/users",
    icon: <PersonIcon className="h-4 w-4" />,
    adminOnly: true,
  },
];

export function Header() {
  const { user, logout, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return null;
  }

  const isAdmin = user?.role === "admin";
  const allNavItems = isAdmin ? [...navItems, ...adminNavItems] : navItems;

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 text-foreground">
      <div className="flex h-14 items-center px-4">
        <div className="flex items-center gap-2 mr-6">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="text-primary"
          >
            <path
              d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"
              fill="currentColor"
            />
          </svg>
          <span className="font-semibold text-lg text-foreground">Steel</span>
        </div>

        <nav className="flex items-center gap-1 flex-1">
          {allNavItems.map((item) => {
            const isActive =
              item.href === "/"
                ? location.pathname === "/" || location.pathname.startsWith("/sessions")
                : location.pathname.startsWith(item.href);

            return (
              <Link key={item.href} to={item.href}>
                <Button
                  variant={isActive ? "secondary" : "ghost"}
                  size="sm"
                  className={cn(
                    "gap-2",
                    isActive && "bg-secondary",
                  )}
                >
                  {item.icon}
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2">
                <PersonIcon className="h-4 w-4" />
                <span className="hidden sm:inline">{user?.username}</span>
                {isAdmin && (
                  <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                    Admin
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56">
              <div className="grid gap-1">
                <div className="px-2 py-1.5 text-sm font-medium">
                  {user?.username}
                  <p className="text-xs text-muted-foreground font-normal">
                    {user?.role === "admin" ? "Administrator" : "User"}
                  </p>
                </div>
                <div className="h-px bg-border my-1" />
                <Link to="/profile">
                  <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
                    <GearIcon className="h-4 w-4" />
                    Settings
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                  onClick={logout}
                >
                  <ExitIcon className="h-4 w-4" />
                  Sign out
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </header>
  );
}
