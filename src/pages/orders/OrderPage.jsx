import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle,
  Plus,
  Send,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";

import { api } from "../../services/api";
import { socket } from "../../services/socket";

function getImageUrl(path) {
  if (!path) return null;

  return `${import.meta.env.VITE_SOCKET_URL}/${path}`;
}

const finishedStatuses = ["CANCELED", "CLOSED", "DELIVERED"];

export function OrderPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [loading, setLoading] = useState(false);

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

  async function loadProducts() {
    try {
      const response = await api.get("/products", {
        params: {
          limit: 100,
        },
      });

      const list = response.data.data || response.data || [];

      const visibleProducts = list.filter((product) => {
        return product.isActive !== false && product.isAvailable !== false;
      });

      setProducts(visibleProducts);
    } catch (error) {
      console.error(error);
      toast.error("Erro ao carregar produtos");
    }
  }

  async function loadCategories() {
    try {
      const response = await api.get("/categories", {
        params: {
          limit: 100,
          isActive: true,
        },
      });

      setCategories(response.data.data || response.data || []);
    } catch {
      toast.error("Erro ao carregar categorias");
    }
  }
    async function addItem(product) {
    try {
      await api.post(`/orders/${orderId}/items`, {
        productId: product.id || product._id,
        quantity: 1,
      });

      toast.success(
        order?.status === "DRAFT"
          ? "Item adicionado"
          : "Item adicionado e enviado para preparo"
      );

      loadOrder();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao adicionar item"
      );
    }
  }

  async function removeItem(itemId) {
    try {
      await api.delete(`/orders/${orderId}/items/${itemId}`);

      toast.success("Item removido");
      loadOrder();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao remover item"
      );
    }
  }

  async function confirmOrder() {
    try {
      setLoading(true);

      const response = await api.patch(`/orders/${orderId}/confirm`);

      setOrder(response.data);
      toast.success("Pedido enviado para preparo");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Erro ao confirmar pedido"
      );
    } finally {
      setLoading(false);
    }
  }

  function goToPayment() {
    navigate(`/payments/${orderId}`);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOrder();
    loadProducts();
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  useEffect(() => {
    if (!orderId) return;

    socket.emit("join-order", orderId);

    function handleOrderUpdated(payload) {
      if (payload?.id === orderId) {
        setOrder(payload);
      }
    }

    function handleItemStatusChanged(payload) {
      if (payload?.order?.id === orderId) {
        setOrder(payload.order);
      }
    }

    socket.on("order:updated", handleOrderUpdated);
    socket.on("order:confirmed", handleOrderUpdated);
    socket.on("order:item-status-changed", handleItemStatusChanged);

    return () => {
      socket.emit("leave-order", orderId);

      socket.off("order:updated", handleOrderUpdated);
      socket.off("order:confirmed", handleOrderUpdated);
      socket.off("order:item-status-changed", handleItemStatusChanged);
    };
  }, [orderId]);

  const filteredProducts = useMemo(() => {
    if (!selectedCategoryId) return products;

    return products.filter((product) => {
      const productCategoryId =
        product.category?.id ||
        product.category?._id ||
        product.categoryId?.id ||
        product.categoryId?._id ||
        product.categoryId;

      return String(productCategoryId) === String(selectedCategoryId);
    });
  }, [products, selectedCategoryId]);
    const canRemoveItems = order?.status === "DRAFT";

  const canConfirm =
    order?.status === "DRAFT" && order.items.length > 0;

  const canAddItems =
    order && !finishedStatuses.includes(order.status);

  const canPay =
    order &&
    order.status !== "DRAFT" &&
    order.status !== "CANCELED" &&
    order.status !== "CLOSED";

  if (!order) {
    return (
      <div className="rounded-3xl bg-white p-5 text-sm text-slate-500">
        Carregando pedido...
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => navigate("/")}
          className="rounded-2xl border border-slate-200 bg-white p-3"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Pedido {order.code}
          </h1>

          <p className="text-sm text-slate-500">
            {order.table?.name || "Mesa"}{" "}
            {order.customer?.name
              ? `· Cliente: ${order.customer.name}`
              : ""}
          </p>

          <p className="text-sm text-slate-500">
            Status: {order.status} · Total{" "}
            {Number(order.total).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-3xl bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <strong className="text-slate-900">
            <ShoppingCart size={18} className="mr-2 inline" />
            Itens do pedido
          </strong>

          <span className="text-sm text-slate-500">
            {order.items.length} itens
          </span>
        </div>

        {order.items.length === 0 ? (
          <p className="text-sm text-slate-500">
            Nenhum item adicionado.
          </p>
        ) : (
          <div className="space-y-2">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-2xl bg-slate-50 p-3"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {item.quantity}x {item.name}
                  </p>

                  <p className="text-xs text-slate-500">
                    {item.sector?.code} · {item.status}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <strong className="text-sm">
                    {Number(item.total).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </strong>

                  {canRemoveItems && (
                    <button
                      onClick={() => removeItem(item.id)}
                      className="rounded-xl bg-red-50 p-2 text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 grid gap-2">
          {order.status === "DRAFT" && (
            <button
              onClick={confirmOrder}
              disabled={loading || !canConfirm}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-4 font-semibold text-white disabled:opacity-50"
            >
              <Send size={18} />
              {loading ? "Enviando..." : "Enviar para preparo"}
            </button>
          )}

          {order.status !== "DRAFT" && canAddItems && (
            <div className="rounded-2xl bg-blue-50 p-3 text-sm text-blue-700">
              Pedido já enviado. Novos itens adicionados aqui serão enviados
              automaticamente para preparo.
            </div>
          )}

          {canPay && (
            <button
              onClick={goToPayment}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-green-600 px-4 py-4 font-semibold text-white"
            >
              <CheckCircle size={18} />
              Ir para pagamento
            </button>
          )}
        </div>
      </div>

            {canAddItems ? (
        <>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedCategoryId("")}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${
                !selectedCategoryId
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600"
              }`}
            >
              Todos
            </button>

            {categories.map((category) => {
              const categoryId = category.id || category._id;

              return (
                <button
                  key={categoryId}
                  onClick={() => setSelectedCategoryId(categoryId)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${
                    String(selectedCategoryId) === String(categoryId)
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600"
                  }`}
                >
                  {category.name}
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-3xl bg-white p-5 text-sm text-slate-500">
              Nenhum produto disponível nessa categoria.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredProducts.map((product) => (
                <button
                  key={product.id || product._id}
                  onClick={() => addItem(product)}
                  className="overflow-hidden rounded-3xl bg-white text-left shadow-sm active:scale-[0.98]"
                >
                  {product.image ? (
                    <img
                      src={getImageUrl(product.image)}
                      alt={product.name}
                      className="h-28 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-28 w-full items-center justify-center bg-slate-100 text-xs text-slate-400">
                      sem imagem
                    </div>
                  )}

                  <div className="p-3">
                    <p className="line-clamp-2 min-h-10 text-sm font-semibold text-slate-900">
                      {product.name}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {product.estimatedMinutes} min
                    </p>

                    <div className="mt-3 flex items-center justify-between">
                      <strong className="text-sm">
                        {Number(product.price).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </strong>

                      <span className="rounded-full bg-slate-900 p-2 text-white">
                        <Plus size={16} />
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl bg-white p-5 text-sm text-slate-500">
          Pedido finalizado. Não é possível adicionar novos itens.
        </div>
      )}
    </div>
  );
}
