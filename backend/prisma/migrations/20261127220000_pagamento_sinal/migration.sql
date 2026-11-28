CREATE TYPE "StatusSinal" AS ENUM ('pendente', 'aprovado', 'falha');

CREATE TYPE "MetodoSinal" AS ENUM ('pix');

CREATE TABLE "PagamentoSinal" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "status" "StatusSinal" NOT NULL,
    "metodo" "MetodoSinal" NOT NULL DEFAULT 'pix',
    "transacaoId" TEXT NOT NULL,
    "copiaECola" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pagoEm" TIMESTAMP(3),

    CONSTRAINT "PagamentoSinal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PagamentoSinal_pedidoId_key" ON "PagamentoSinal"("pedidoId");

CREATE UNIQUE INDEX "PagamentoSinal_transacaoId_key" ON "PagamentoSinal"("transacaoId");

ALTER TABLE "PagamentoSinal" ADD CONSTRAINT "PagamentoSinal_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;
