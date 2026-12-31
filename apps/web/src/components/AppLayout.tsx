"use client";
import PrivatePage from "./PrivatePage";
import { privatePage } from "@/lib/private-pages";
import { useCopy } from "@/lib/use-copy";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sprout,
  Settings,
  Bell,
  User,
  Menu,
  X,
  CheckCheck,
  Globe,
  ChevronDown,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useSession } from "@/lib/use-session";
import { farmNavigation } from "@/lib/farm-navigation";
import { Language } from "@/lib/i18n";

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const copy = useCopy();
  const pathname = usePathname();
  const {
    language,
    setLanguage,
    notifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    dismissNotification,
  } = useApp();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const signedIn = useSession();
  const menuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (sidebarOpen) document.querySelector<HTMLElement>("#app-navigation [aria-current], #app-navigation nav summary, #app-navigation nav a")?.focus();
  }, [sidebarOpen]);
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  // If on auth routes, don't wrap with dashboard shell
  const isAuthRoute = pathname.startsWith("/auth");

  useEffect(() => {
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (menuRef.current?.getAttribute("aria-expanded") === "true") menuRef.current.focus();
        setSidebarOpen(false);
        setShowNotifications(false);
      }
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);

  // Click outside listener for notification popup
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotifications]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const reset = () => setSidebarOpen(false);
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);

  if (pathname === "/" || pathname === "/demo") return children;

  if (isAuthRoute) {
    return <main className="auth-shell min-h-screen bg-[#1B4332]">{children}</main>;
  }

  const categories = farmNavigation(language);
  const navItems = categories.flatMap(category => category.tools);
  const bottomNavItems = [
    {
      name: language === "om" ? "Qindaa’ina" : language === "am" ? "ቅንብሮች" : "Settings",
      href: "/profile",
      icon: Settings,
    },
  ];
  const destination = (href: string) =>
    !signedIn && privatePage(href) ? "/auth/login?next=" + href.slice(1) : href;

  return (
    <div className="workspace min-h-screen bg-[#f5f7f1] flex flex-col lg:flex-row font-sans text-[#1A1A2E]">
      
      <a className="skip-link" href="#workspace-main">{{en:"Skip to content",om:"Gara qabiyyeetti",am:"ወደ ይዘቱ"}[language]}</a>
      {/* Left Sidebar (Deep Forest Green #1B4332) */}
      {sidebarOpen && (
        <button aria-label={copy("Close navigation")} onClick={() => setSidebarOpen(false)} className="fixed inset-x-0 top-16 bottom-0 z-30 bg-black/35 lg:hidden" />
      )}
      <aside id="app-navigation"
        className={`${
          sidebarOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        } lg:visible lg:translate-x-0 fixed lg:sticky top-16 lg:top-0 left-0 h-[calc(100dvh-4rem)] lg:h-dvh w-64 max-w-full overflow-y-auto gap-4 bg-[#103e32] text-white p-4 flex flex-col justify-between z-40 transition-transform duration-200 ease-in-out flex-shrink-0`}
      >
        <div className="space-y-4">
          {/* Brand Logo & Name */}
          <Link href="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-3 px-2 group">
            <div className="h-10 w-10 rounded-full bg-[#2D6A4F] border border-emerald-400/30 flex items-center justify-center text-white shadow-md">
              <Sprout className="h-6 w-6" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-xl tracking-tight text-white group-hover:text-emerald-200 transition-colors">
                Gebere 360
              </span>
              <span className="text-[10px] text-emerald-100/80 font-medium">
                {copy(language === "om" ? "Hojii qonnaa" : language === "am" ? "የእርሻ ሥራ" : "Farm workspace")}
              </span>
            </div>
          </Link>

          <nav className="space-y-2" aria-label={copy("Farm tools")}>
            {categories.map(({ id, name, icon: Icon, href, tools }) => {
              const active = tools.some(tool => tool.href === pathname);
              const heading = <><Icon size={19} aria-hidden="true" /> {name}</>;
              const row = "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-white/10";
              return tools.length === 1 ? (
                <Link key={id} href={destination(href)} onClick={() => setSidebarOpen(false)}
                  className={row} aria-current={active ? "page" : undefined}>{heading}</Link>
              ) : (
                <details key={pathname + id} open={active}>
                  <summary className={row + " cursor-pointer justify-between list-none"}>
                    <span className="flex items-center gap-3">{heading}</span>
                    <ChevronDown size={15} aria-hidden="true" />
                  </summary>
                  {tools.map(tool => (
                    <Link key={tool.href} href={destination(tool.href)} onClick={() => setSidebarOpen(false)}
                      aria-current={pathname === tool.href ? "page" : undefined}
                      className="ml-7 flex min-h-11 items-center rounded-lg px-3 text-sm text-white/90 hover:bg-white/10 aria-[current=page]:bg-emerald-800 aria-[current=page]:font-bold">
                      {tool.name}
                    </Link>
                  ))}
                </details>
              );
            })}
          </nav>
        </div>

        {/* Bottom Settings & Help */}
        <div className="pt-3 border-t border-white/10 space-y-1">
          {bottomNavItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={!signedIn && privatePage(item.href) ? "/auth/login?next=" + item.href.slice(1) : item.href}
                  aria-current={isActive ? "page" : undefined}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm transition-all ${
                  isActive
                    ? "bg-[#2D6A4F] text-white font-semibold"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 text-emerald-300/70" />
                <span>{copy(item.name)}</span>
              </Link>
            );
          })}
          
        </div>
      </aside>

      {/* Main Content View with Top Bar */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        
        {/* Top Header Bar on Warm Cream Background */}
        <header className="workspace-bar relative flex items-center gap-3 border-b border-[#dfe6da] bg-white px-4 py-3 sm:px-8">
          <button type="button" ref={menuRef} className="lg:hidden" aria-label={copy("Navigation menu")} aria-expanded={sidebarOpen}
            aria-controls="app-navigation" onClick={() => {setSidebarOpen(!sidebarOpen); setShowNotifications(false);}}>
            {sidebarOpen ? <X/> : <Menu/>}
          </button>
          <Link href="/" className="lg:hidden font-bold tracking-tight whitespace-nowrap">Gebere 360</Link>
          <div className="hidden lg:flex gap-3 items-center">
          <Link href="/" className="text-sm font-semibold text-[#346947] hover:underline">
            {copy(language === "om" ? "Fuula duraa" : language === "am" ? "መነሻ" : "Home")}
          </Link>
          <span className="text-gray-300">/</span>
          <span className="truncate text-sm font-medium text-gray-600">
            {[...navItems, ...bottomNavItems].find(item => item.href === pathname)?.name ?? "Gebere 360"}
          </span>
          </div>
          {/* Right Header Controls: Language Switcher, Notifications, Profile */}
          <div className="ml-auto flex items-center gap-2">
            
            {/* Desktop Language Switcher (Afaan Oromoo / አማርኛ / English) */}
            <div className="language-control flex items-center bg-white border border-[#D8D2C4] rounded-xl px-2.5 py-1 text-xs shadow-sm">
              <Globe className="h-3.5 w-3.5 text-gray-500 mr-1.5" />
              <select
                value={language}
                aria-label={copy("Language selector")}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="bg-transparent font-bold text-[#1B4332] focus:outline-none cursor-pointer text-xs"
              >
                <option value="om">Afaan Oromoo</option>
                <option value="am">አማርኛ</option>
                <option value="en">English</option>
              </select>
            </div>

            {/* Notifications Bell with Dynamic Signal Indicator */}
            <div className="sm:relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {setShowNotifications(!showNotifications); setSidebarOpen(false);}}
                className="p-2 rounded-xl bg-white border border-[#D8D2C4] text-gray-600 hover:text-[#1B4332] shadow-sm relative transition-colors"
                aria-expanded={showNotifications}
                aria-label={copy("Notifications")} title={copy("Notifications")}
              >
                <Bell className="h-4 w-4" />
                
                {/* Dynamic Unread Signal - Renders ONLY when unreadNotificationsCount > 0 */}
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm ">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {/* Real Interactive Notification Dropdown */}
              {showNotifications && (
                <div className="absolute inset-x-4 top-full sm:inset-x-auto sm:right-0 sm:mt-2 sm:w-80 bg-white rounded-2xl shadow-2xl border border-[#D8D2C4] z-50 overflow-hidden animate-fade-in">
                  <div className="p-3.5 bg-[#FAF7F2] border-b border-[#E5DFD3] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-[#2D6A4F]" />
                      <span className="text-xs font-extrabold text-[#1A1A2E]">
                        {copy("Notifications")}
                      </span>
                      {unreadNotificationsCount > 0 && (
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {unreadNotificationsCount} {copy("unread")}
                        </span>
                      )}
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsAsRead}
                        className="text-[11px] font-semibold text-[#2D6A4F] hover:underline flex items-center gap-1"
                      >
                        <CheckCheck className="h-3 w-3" />
                        <span>{copy("Mark all as read")}</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-gray-400">
                        {copy("No notifications yet. You're all caught up!")}
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3.5 transition-colors flex items-start gap-3 ${
                            n.read ? "bg-white hover:bg-gray-50/50" : "bg-emerald-50/40 hover:bg-emerald-50/70"
                          }`}
                        >
                          <div
                            className={`h-7 w-7 rounded-xl flex items-center justify-center flex-shrink-0 text-xs ${
                              n.type === "diagnosis"
                                ? "bg-purple-100 text-purple-700"
                                : n.type === "farm"
                                ? "bg-emerald-100 text-emerald-700"
                                : n.type === "marketplace"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {n.type === "diagnosis" ? "🔬" : n.type === "farm" ? "🌱" : n.type === "marketplace" ? "🌾" : "ℹ️"}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-gray-900 truncate">
                                {copy(n.title)}
                              </span>
                              {!n.read && (
                                <span className="h-2 w-2 rounded-full bg-emerald-600 flex-shrink-0"></span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-600 mt-0.5 leading-snug">
                              {copy(n.message)}
                            </p>
                            <div className="flex items-center justify-between mt-1.5 pt-1 text-[10px] text-gray-400">
                              <span>{new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              <div className="flex items-center gap-2">
                                {n.link && (
                                  <Link
                                    href={n.link}
                                    onClick={() => {
                                      markNotificationAsRead(n.id);
                                      setShowNotifications(false);
                                    }}
                                    className="font-bold text-[#2D6A4F] hover:underline"
                                  >
                                    {copy("View →")}
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  onClick={() => dismissNotification(n.id)}
                                  className="text-gray-400 hover:text-red-500"
                                >
                                  {copy("Dismiss")}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link onClick={() => setSidebarOpen(false)} aria-label={copy(signedIn ? "Profile" : "Sign in")} href={signedIn ? "/profile" : "/auth/login"}
              className="flex shrink-0 items-center gap-2 rounded-full bg-[#17442f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#326647]">
              <User size={16} />
              <span className="hidden sm:inline">{copy(signedIn
                ? language === "om" ? "Eenyummaa" : language === "am" ? "መገለጫ" : "Profile"
                : language === "om" ? "Seeni" : language === "am" ? "ይግቡ" : "Sign in")}</span>
            </Link>
          </div>
        </header>

        {/* Page Content Body on Warm Cream Canvas */}
        <main inert={sidebarOpen} id="workspace-main" tabIndex={-1} className="min-w-0 flex-1 p-4 sm:p-7 xl:p-9">
          {privatePage(pathname) ? <PrivatePage key={pathname} path={pathname}>{children}</PrivatePage> : children}
        </main>

      </div>

    </div>
  );
}
