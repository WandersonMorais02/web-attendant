import { createBrowserRouter, Navigate } from "react-router-dom";

import { useAuth } from "../contexts/AuthContext";

import { AuthLayout } from "../layouts/AuthLayout";
import { AppLayout } from "../layouts/AppLayout";

import { LoginPage } from "../pages/auth/LoginPage";
import { TablesPage } from "../pages/tables/TablesPage";
import { OrderPage } from "../pages/orders/OrderPage";
import { PaymentPage } from "../pages/payments/PaymentPage";

// eslint-disable-next-line react-refresh/only-export-components
function PrivateRoute({ children }) {
  const { authenticated } = useAuth();

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// eslint-disable-next-line react-refresh/only-export-components
function PublicRoute({ children }) {
  const { authenticated } = useAuth();

  if (authenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <PublicRoute>
        <AuthLayout />
      </PublicRoute>
    ),
    children: [
      {
        index: true,
        element: <LoginPage />,
      },
    ],
  },
  {
    path: "/",
    element: (
      <PrivateRoute>
        <AppLayout />
      </PrivateRoute>
    ),
    children: [
      {
        index: true,
        element: <TablesPage />,
      },
      {
        path: "orders/:orderId",
        element: <OrderPage />,
      },
      {
        path: "payments/:orderId",
        element: <PaymentPage />,
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
