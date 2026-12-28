// Lê os avisos de compra das plataformas e diz o que fazer: liberar, bloquear ou ignorar.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const igual = (a, b) => {
  const h = (x) => createHash('sha256').update(String(x)).digest();
  return !!a && !!b && timingSafeEqual(h(a), h(b));
};
const doProduto = (id, esperado) => !esperado || String(id) === esperado;

export function leHotmart(req) {
  const segredo = process.env.HOTMART_HOTTOK;
  if (!igual(req.get('x-hotmart-hottok') ?? req.body?.hottok, segredo)) return null;
  const { event, data } = req.body ?? {};
  if (!doProduto(data?.product?.id, process.env.HOTMART_PRODUCT_ID)) return { acao: 'ignorar' };
  const acao = ['PURCHASE_APPROVED', 'PURCHASE_COMPLETE'].includes(event) ? 'liberar'
    : ['PURCHASE_REFUNDED', 'PURCHASE_CHARGEBACK', 'SUBSCRIPTION_CANCELLATION'].includes(event) ? 'bloquear' : 'ignorar';
  const quem = data?.buyer ?? data?.subscriber;
  return { acao, email: quem?.email, nome: quem?.name };
}

export function leKiwify(req) {
  const segredo = process.env.KIWIFY_TOKEN;
  if (!segredo || !req.raw) return null;
  const hmac = (t) => createHmac('sha1', segredo).update(t).digest('hex');
  const a = String(req.query.signature ?? '');
  if (!igual(a, hmac(req.raw)) && !igual(a, hmac(JSON.stringify(req.body)))) return null;
  const b = req.body?.order ?? req.body ?? {};
  if (!doProduto(b.Product?.product_id, process.env.KIWIFY_PRODUCT_ID)) return { acao: 'ignorar' };
  const ev = b.webhook_event_type;
  const acao = ['order_approved', 'subscription_renewed'].includes(ev) ? 'liberar'
    : ['order_refunded', 'chargeback', 'subscription_canceled'].includes(ev) ? 'bloquear' : 'ignorar';
  return { acao, email: b.Customer?.email, nome: b.Customer?.full_name };
}
