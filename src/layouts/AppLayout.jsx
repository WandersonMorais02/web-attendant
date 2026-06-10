import { Outlet, NavLink } from "react-router-dom";
import { Armchair, LogOut, ShoppingCart } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";

import { useEffect } from "react";
import { socket } from "../services/socket";

export function AppLayout() {
  const { user, logout } = useAuth();

  useEffect(() => {
  if (!user) return;

  socket.connect();
  socket.emit("join-tables");
  socket.emit("join-dashboard");

  return () => {
    socket.emit("leave-tables");
    socket.disconnect();
  };
}, [user]);

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <strong className="block text-base text-slate-900">
              Atendimento
            </strong>
            <span className="text-xs text-slate-500">
              {user?.name} · {user?.role}
            </span>
          </div>

          <button
            onClick={logout}
            className="rounded-xl border border-slate-200 p-3 text-slate-700"
            aria-label="Sair"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="px-4 py-4">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white px-4 py-2">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              [
                "flex flex-col items-center justify-center rounded-2xl px-3 py-2 text-xs font-medium",
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-500",
              ].join(" ")
            }
          >
            <Armchair size={22} />
            Mesas
          </NavLink>

          <NavLink
            to="/"
            className="flex flex-col items-center justify-center rounded-2xl px-3 py-2 text-xs font-medium text-slate-500"
          >
            <ShoppingCart size={22} />
            Pedidos
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
