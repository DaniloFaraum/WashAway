CREATE TABLE "FotoPedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT,
    "clienteId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caminho" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FotoPedido_pkey" PRIMARY KEY ("id")
);

INSERT INTO "FotoPedido" ("id", "pedidoId", "clienteId", "url", "ordem", "criadoEm")
SELECT
  'c' || substr(md5(p.id || t.url || t.ord::text), 1, 24),
  p.id,
  p."clienteId",
  t.url,
  (t.ord - 1)::integer,
  CURRENT_TIMESTAMP
FROM "Pedido" p
CROSS JOIN LATERAL unnest(p.fotos) WITH ORDINALITY AS t(url, ord)
WHERE cardinality(p.fotos) > 0;

ALTER TABLE "Pedido" DROP COLUMN "fotos";

CREATE INDEX "FotoPedido_pedidoId_idx" ON "FotoPedido"("pedidoId");
CREATE INDEX "FotoPedido_clienteId_idx" ON "FotoPedido"("clienteId");

ALTER TABLE "FotoPedido" ADD CONSTRAINT "FotoPedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FotoPedido" ADD CONSTRAINT "FotoPedido_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
