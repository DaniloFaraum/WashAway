ALTER TABLE "Pedido" ALTER COLUMN "status" SET DEFAULT 'aguardando_pagamento';

ALTER TABLE "PagamentoSinal" ADD COLUMN "preferenceId" TEXT;
ALTER TABLE "PagamentoSinal" ADD COLUMN "paymentId" TEXT;
ALTER TABLE "PagamentoSinal" ADD COLUMN "checkoutUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PagamentoSinal" ADD COLUMN "estornadoEm" TIMESTAMP(3);
ALTER TABLE "PagamentoSinal" ALTER COLUMN "copiaECola" DROP NOT NULL;
ALTER TABLE "PagamentoSinal" ALTER COLUMN "metodo" SET DEFAULT 'checkout_pro';

CREATE UNIQUE INDEX "PagamentoSinal_preferenceId_key" ON "PagamentoSinal"("preferenceId");
CREATE UNIQUE INDEX "PagamentoSinal_paymentId_key" ON "PagamentoSinal"("paymentId");
