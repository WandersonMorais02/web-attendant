import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Armchair, RefreshCcw, X } from "lucide-react";
import toast from "react-hot-toast";

import { api } from "../../services/api";
import { socket } from "../../services/socket";

const statuses = {
  FREE: {
    label: "Livre",
    className: "bg-green-100 text-green-700 border-green-200",
  },
  OCCUPIED: {
    label: "Ocupada",
    className: "bg-red-100 text-red-700 border-red-200",
  },
  RESERVED: {
    label: "Reservada",
    className: "bg-yellow-100 text-yellow-700 border-yellow-200",
  },
  CLEANING: {
    label: "Limpando",
    className: "bg-blue-100 text-blue-700 border-blue-200",
  },
};

export function TablesPage() {
  const navigate = useNavigate();

  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTable, setSelectedTable] = useState(null);
  const [customerName, setCustomerName] = useState("");

  const [form, setForm] = useState({
    number: "",
    name: "",
    seats: "4",
  });

  async function loadTables() {
    try {
      setLoading(true);

      const response = await api.get("/tables", {
        params: {
          limit: 100,
          isActive: true,
        },
      });

      setTables(response.data.data);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao carregar mesas"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateTable(event) {
    event.preventDefault();

    if (!form.number) {
      toast.error("Informe o número da mesa");
      return;
    }

    try {
      await api.post("/tables", {
        number: Number(form.number),
        name: form.name || `Mesa ${form.number}`,
        seats: Number(form.seats || 4),
      });

      toast.success("Mesa criada com sucesso");

      setForm({
        number: "",
        name: "",
        seats: "4",
      });

      setShowCreateForm(false);
      loadTables();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao criar mesa"
      );
    }
  }

  function handleTableClick(table) {
    if (table.currentOrderId) {
      navigate(`/orders/${table.currentOrderId}`);
      return;
    }

    setSelectedTable(table);
  }

  async function handleStartOrder(event) {
    event.preventDefault();

    if (!selectedTable) return;

    try {
      let customerId = null;

      const customerResponse = await api.post("/customers", {
        name:
          customerName.trim() ||
          `Cliente Mesa ${selectedTable.number || selectedTable.name}`,
        type: "WALK_IN",
      });

      customerId = customerResponse.data.id;

      const response = await api.post("/orders", {
        source: "TABLE",
        tableId: selectedTable.id,
        customerId,
        notes: `Pedido da ${selectedTable.name}`,
      });

      setSelectedTable(null);
      setCustomerName("");

      navigate(`/orders/${response.data.id}`);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao abrir pedido"
      );
    }
  }

  function handleCloseStartOrder() {
    setSelectedTable(null);
    setCustomerName("");
  }

  function handleNumberChange(value) {
    setForm((current) => ({
      ...current,
      number: value,
      name:
        current.name === "" || current.name.startsWith("Mesa ")
          ? `Mesa ${value}`
          : current.name,
    }));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadTables();
  }, []);

  useEffect(() => {
    function handleTableUpdated() {
      loadTables();
    }

    function handleTablesRefresh() {
      loadTables();
    }

    socket.on("table:updated", handleTableUpdated);
    socket.on("tables:refresh", handleTablesRefresh);
    socket.on("order:confirmed", handleTablesRefresh);
    socket.on("order:canceled", handleTablesRefresh);
    socket.on("order:updated", handleTablesRefresh);

    return () => {
      socket.off("table:updated", handleTableUpdated);
      socket.off("tables:refresh", handleTablesRefresh);
      socket.off("order:confirmed", handleTablesRefresh);
      socket.off("order:canceled", handleTablesRefresh);
      socket.off("order:updated", handleTablesRefresh);
    };
  }, []);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Mesas
          </h1>

          <p className="text-sm text-slate-500">
            Toque em uma mesa para atender.
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => setShowCreateForm((value) => !value)}
            className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white active:scale-[0.98]"
          >
            + Mesa
          </button>

          <button
            onClick={loadTables}
            className="rounded-2xl border border-slate-200 bg-white p-3 text-slate-700 active:scale-[0.98]"
            aria-label="Atualizar mesas"
          >
            <RefreshCcw size={18} />
          </button>
        </div>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateTable}
          className="mb-4 rounded-3xl bg-white p-4 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">
              Nova mesa
            </h2>

            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-xl bg-slate-100 p-2 text-slate-600"
              aria-label="Fechar formulário"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                Número
              </span>

              <input
                type="number"
                value={form.number}
                onChange={(event) =>
                  handleNumberChange(event.target.value)
                }
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                placeholder="1"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                Lugares
              </span>

              <input
                type="number"
                value={form.seats}
                onChange={(event) =>
                  setForm({
                    ...form,
                    seats: event.target.value,
                  })
                }
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                placeholder="4"
              />
            </label>
          </div>

          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Nome
            </span>

            <input
              value={form.name}
              onChange={(event) =>
                setForm({
                  ...form,
                  name: event.target.value,
                })
              }
              className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
              placeholder="Mesa 01"
            />
          </label>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-2xl bg-slate-100 px-4 py-4 font-semibold text-slate-700"
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="rounded-2xl bg-slate-900 px-4 py-4 font-semibold text-white"
            >
              Criar mesa
            </button>
          </div>
        </form>
      )}

      {selectedTable && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 p-4">
          <form
            onSubmit={handleStartOrder}
            className="w-full rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Abrir {selectedTable.name}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Informe o nome do cliente se quiser. Esse campo é opcional.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseStartOrder}
                className="rounded-xl bg-slate-100 p-2 text-slate-600"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Nome do cliente
              </span>

              <input
                value={customerName}
                onChange={(event) =>
                  setCustomerName(event.target.value)
                }
                className="w-full rounded-2xl border border-slate-300 px-4 py-4 text-base outline-none focus:border-slate-900"
                placeholder="Ex: João"
                autoFocus
              />
            </label>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCloseStartOrder}
                className="rounded-2xl bg-slate-100 px-4 py-4 font-semibold text-slate-700"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="rounded-2xl bg-slate-900 px-4 py-4 font-semibold text-white"
              >
                Criar pedido
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white p-5 text-sm text-slate-500">
          Carregando mesas...
        </div>
      ) : tables.length === 0 ? (
        <div className="rounded-3xl bg-white p-5 text-sm text-slate-500">
          Nenhuma mesa cadastrada. Toque em “+ Mesa” para criar.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {tables.map((table) => (
            <button
              key={table.id}
              onClick={() => handleTableClick(table)}
              className="rounded-3xl border border-slate-200 bg-white p-4 text-left shadow-sm active:scale-[0.98]"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                  <Armchair size={24} />
                </div>

                <span
                  className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${
                    statuses[table.status]?.className ||
                    "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {statuses[table.status]?.label || table.status}
                </span>
              </div>

              <strong className="block text-lg text-slate-900">
                {table.name}
              </strong>

              <span className="text-sm text-slate-500">
                {table.seats} lugares
              </span>

              {table.currentOrderId && (
                <span className="mt-3 block rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
                  Pedido em andamento
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
