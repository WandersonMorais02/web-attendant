import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle, CreditCard } from "lucide-react";
import toast from "react-hot-toast";

import { api } from "../../services/api";

import { socket } from "../../services/socket";

  const paymentMethods = [
    {
      value: "CASH",
      label: "Dinheiro",
    },
    {
      value: "PIX",
      label: "Pix",
    },
    {
      value: "CREDIT_CARD",
      label: "Crédito",
    },
    {
      value: "DEBIT_CARD",
      label: "Débito",
    },
  ];

export function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [payments, setPayments] = useState([]);

  const [form, setForm] = useState({
    amount: "",
    method: "PIX",
    notes: "",
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
  if (!orderId) return;

  socket.emit("join-order", orderId);

  function handleOrderUpdated(payload) {
    if (payload?.id === orderId) {
      setOrder(payload);
      loadPayments();
    }
  }

  socket.on("order:updated", handleOrderUpdated);
  socket.on("order:canceled", handleOrderUpdated);

  return () => {
    socket.emit("leave-order", orderId);

    socket.off("order:updated", handleOrderUpdated);
    socket.off("order:canceled", handleOrderUpdated);
  };
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [orderId]);

  async function loadOrder() {
    try {
      const response = await api.get(`/orders/${orderId}`);
      setOrder(response.data);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao carregar pedido"
      );
    }
  }

  async function loadPayments() {
    try {
      const response = await api.get(`/payments/order/${orderId}`);
      setPayments(response.data);
    } catch {
      setPayments([]);
    }
  }

  async function loadData() {
    await Promise.all([loadOrder(), loadPayments()]);
  }

  const paidTotal = useMemo(() => {
    return payments
      .filter((payment) => payment.status === "PAID")
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
  }, [payments]);

  const remaining = useMemo(() => {
    if (!order) return 0;

    return Math.max(Number(order.total) - paidTotal, 0);
  }, [order, paidTotal]);

  function fillRemaining() {
    setForm({
      ...form,
      amount: String(remaining.toFixed(2)),
    });
  }

  async function handlePayment(event) {
    event.preventDefault();

    try {
      setLoading(true);

      await api.post("/payments", {
        orderId,
        amount: Number(form.amount),
        method: form.method,
        notes: form.notes || undefined,
      });

      toast.success("Pagamento registrado");

      setForm({
        amount: "",
        method: "PIX",
        notes: "",
      });

      await loadData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao registrar pagamento"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  useEffect(() => {
    if (order && payments.length >= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm((current) => ({
        ...current,
        amount: String(remaining.toFixed(2)),
      }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, remaining]);

  if (!order) {
    return (
      <div className="rounded-3xl bg-white p-5 text-sm text-slate-500">
        Carregando pagamento...
      </div>
    );
  }

  const isClosed = order.status === "CLOSED" || order.paymentStatus === "PAID";

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => navigate(`/orders/${orderId}`)}
          className="rounded-2xl border border-slate-200 bg-white p-3"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Pagamento
          </h1>
          <p className="text-sm text-slate-500">
            Pedido {order.code}
          </p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">Total</p>
          <strong className="mt-1 block text-xl">
            {Number(order.total).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </strong>
        </div>

        <div className="rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">Restante</p>
          <strong className="mt-1 block text-xl text-green-700">
            {remaining.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </strong>
        </div>
      </div>

      {isClosed ? (
        <div className="rounded-3xl bg-green-50 p-5 text-green-800">
          <div className="flex items-center gap-3">
            <CheckCircle size={24} />
            <div>
              <strong>Pedido pago e fechado</strong>
              <p className="text-sm">
                A mesa foi liberada automaticamente.
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate("/")}
            className="mt-5 w-full rounded-2xl bg-green-700 px-4 py-4 font-semibold text-white"
          >
            Voltar para mesas
          </button>
        </div>
      ) : (
        <form
          onSubmit={handlePayment}
          className="rounded-3xl bg-white p-4 shadow-sm"
        >
          <div className="mb-4 flex items-center gap-2">
            <CreditCard size={20} />
            <strong>Registrar pagamento</strong>
          </div>

          <label className="mb-4 block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Valor
            </span>

            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                value={form.amount}
                onChange={(event) =>
                  setForm({
                    ...form,
                    amount: event.target.value,
                  })
                }
                className="w-full rounded-2xl border border-slate-300 px-4 py-4 text-base outline-none focus:border-slate-900"
              />

              <button
                type="button"
                onClick={fillRemaining}
                className="shrink-0 rounded-2xl bg-slate-100 px-4 text-sm font-semibold text-slate-700"
              >
                Total
              </button>
            </div>
          </label>

          <label className="mb-4 block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Método
            </span>

            <div className="grid grid-cols-2 gap-2">
              {paymentMethods.map((method) => (
                <button
                  key={method.value}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      method: method.value,
                    })
                  }
                  className={
                    form.method === method.value
                      ? "rounded-2xl bg-slate-900 px-4 py-4 text-sm font-semibold text-white"
                      : "rounded-2xl bg-slate-100 px-4 py-4 text-sm font-semibold text-slate-700"
                  }
                >
                  {method.label}
                </button>
              ))}
            </div>
          </label>

          <label className="mb-4 block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Observação
            </span>

            <input
              value={form.notes}
              onChange={(event) =>
                setForm({
                  ...form,
                  notes: event.target.value,
                })
              }
              className="w-full rounded-2xl border border-slate-300 px-4 py-4 text-base outline-none focus:border-slate-900"
              placeholder="Opcional"
            />
          </label>

          <button
            type="submit"
            disabled={loading || Number(form.amount) <= 0}
            className="w-full rounded-2xl bg-slate-900 px-4 py-4 font-semibold text-white disabled:opacity-50"
          >
            {loading ? "Registrando..." : "Confirmar pagamento"}
          </button>
        </form>
      )}

      <div className="mt-4 rounded-3xl bg-white p-4 shadow-sm">
        <strong>Pagamentos registrados</strong>

        {payments.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Nenhum pagamento registrado.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between rounded-2xl bg-slate-50 p-3"
              >
                <div>
                  <p className="font-medium">{payment.method}</p>
                  <p className="text-xs text-slate-500">
                    {payment.paidAt
                      ? new Date(payment.paidAt).toLocaleString("pt-BR")
                      : "-"}
                  </p>
                </div>

                <strong>
                  {Number(payment.amount).toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
