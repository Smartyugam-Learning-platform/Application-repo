import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { SNUG, useMedia } from "../lib/hooks";
import { Brand } from "./Brand";

const BAR = "smartyugam-bar";
const remembered = () => {
  try {
    return localStorage.getItem(BAR) === "closed";
  } catch {
    return false;
  }
};

/** `also` lists other addresses that belong to the same menu item. */
export interface NavItem { to: string; label: string; icon: LucideIcon; phone?: boolean; also?: string[] }

/** `dock` is the last button of the phone's bottom bar. */
export function Shell({ items, home, footer, extra, dock, name, detail }: { items: NavItem[]; home: string; footer?: ReactNode; extra?: ReactNode; dock?: ReactNode; name: string; detail: ReactNode }) {
  const { pathname } = useLocation();
  const { signOut } = useAuth();
  const under = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const current = items.findIndex((item) => [item.to, ...(item.also ?? [])].some(under));
  const active = (index: number) => (index === current ? ("page" as const) : undefined);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    menu.current?.removeAttribute("open");
  }, [pathname]);
  const snug = useMedia(SNUG);
  const [slim, setSlim] = useState(() => snug || remembered());
  // A tablet, or a phone on its side, has little room, so the side bar folds.
  useEffect(() => setSlim(snug || remembered()), [snug]);
  const fold = () => {
    setSlim(!slim);
    try {
      localStorage.setItem(BAR, slim ? "open" : "closed");
    } catch {
      // The bar still folds. It just opens again on the next visit.
    }
  };
  const Fold = slim ? PanelLeftOpen : PanelLeftClose;
  const who = <div className="who"><span className="avatar" aria-hidden>{name.trim().charAt(0).toUpperCase()}</span><span><strong>{name}</strong>{detail}</span></div>;
  return (
    <div className={slim ? "app slim" : "app"}>
      <a className="skip" href="#main">Skip to content</a>
      <aside className="side">
        <nav className="nav" aria-label="Main">
          <div className="top">
            <Link to={home} className="brand" aria-label="Smartyugam.Ai home"><Brand size={29} draw /></Link>
            <button className="iconbtn" aria-label={slim ? "Open the side bar" : "Close the side bar"} title={slim ? "Open the side bar" : "Close the side bar"} aria-expanded={!slim} onClick={fold}><Fold size={20} aria-hidden /></button>
          </div>
          <ul>
            <li className="glide" aria-hidden style={{ transform: `translateY(${Math.max(0, current) * 50}px)`, opacity: current < 0 ? 0 : 1 }} />
            {items.map(({ to, label, icon: Icon }, index) => (
              <li key={to}><Link to={to} aria-current={active(index)} title={slim ? label : undefined}><Icon size={20} aria-hidden /><span>{label}</span></Link></li>
            ))}
          </ul>
          <div className="foot">
            {who}
            {footer}
            <button onClick={signOut} title={slim ? "Sign out" : undefined}><LogOut size={20} aria-hidden /><span>Sign out</span></button>
          </div>
        </nav>
      </aside>
      <header className="phonebar">
        <Link className="brand" to={home} aria-label="Smartyugam.Ai home"><Brand size={28} /></Link>
        <details ref={menu}>
          <summary className="iconbtn" aria-label="More"><Menu size={22} aria-hidden /></summary>
          <div className="menu">
            {who}
            {items.map(({ to, label, icon: Icon, phone }, index) => !phone && (
              <Link key={to} to={to} aria-current={active(index)}><Icon size={20} aria-hidden />{label}</Link>
            ))}
            {footer}
            <button onClick={signOut}><LogOut size={20} aria-hidden />Sign out</button>
          </div>
        </details>
      </header>
      <main className="main enter" key={pathname.split("/")[1] === "admin" ? pathname.split("/")[2] : pathname.split("/")[1]} id="main" tabIndex={-1}><Outlet /></main>
      <nav className="tabbar" aria-label="Main, phone">
        {items.map(({ to, label, icon: Icon, phone }, index) => phone && (
          <Link key={to} to={to} aria-current={active(index)}><Icon size={21} aria-hidden />{label}</Link>
        ))}
        {dock}
      </nav>
      {extra}
    </div>
  );
}
